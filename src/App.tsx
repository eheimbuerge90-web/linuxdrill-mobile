import { useState, useSyncExternalStore } from 'react';
import { questions, categories, type Question } from './data/questions';

const STORAGE_KEY = 'linux-drill:v2';
const ALL_KEY = 'ALL';

type Best = {
  score: number;
  total: number;
  accuracy: number;
  bestStreak: number;
  completedAt: number;
};

type Resume = {
  questionIds: string[];
  currentIndex: number;
  score: number;
  totalAnswered: number;
  streak: number;
  bestStreak: number;
  wrongIds: string[];
};

type CategoryProgress = { best?: Best; resume?: Resume };
type Store = Record<string, CategoryProgress>;

const shuffleArray = <T,>(items: T[]) => [...items].sort(() => Math.random() - 0.5);

const prepareCategoryQuestions = (categoryQuestions: Question[]) => {
  const total = categoryQuestions.length;
  const easyCount = Math.ceil(total / 3);
  const mediumCount = Math.ceil((total - easyCount) / 2);
  const easy = shuffleArray(categoryQuestions.slice(0, easyCount));
  const medium = shuffleArray(categoryQuestions.slice(easyCount, easyCount + mediumCount));
  const hard = shuffleArray(categoryQuestions.slice(easyCount + mediumCount));
  return [...easy, ...medium, ...hard];
};

const buildShuffledCategoryQuestions = () =>
  categories.flatMap((category) => {
    const grouped = questions.filter((q) => q.category === category.id);
    return prepareCategoryQuestions(grouped);
  });

const questionsForCategory = (categoryId: string) => {
  if (categoryId === ALL_KEY) return buildShuffledCategoryQuestions();
  return prepareCategoryQuestions(questions.filter((q) => q.category === categoryId));
};

const questionsById = new Map(questions.map((q) => [q.id, q]));
const hydrateQuestions = (ids: string[]) =>
  ids.map((id) => questionsById.get(id)).filter((q): q is Question => Boolean(q));

const normalizeAnswer = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .replace(/^sudo\s+/, '')
    // Quote style is not what is being tested; the web bank normalises this too
    // and the two graders must agree or the same answer passes on one and fails
    // on the other.
    .replace(/"/g, "'")
    .replace(/\s+/g, ' ');

const isAnswerCorrect = (typed: string, question: Question) => {
  const normalized = normalizeAnswer(typed);
  if (normalized === normalizeAnswer(question.answer)) return true;
  return (question.altAnswers ?? []).some((alt) => normalized === normalizeAnswer(alt));
};

const EMPTY_STORE: Store = {};
let cachedStore: Store | null = null;
const storeListeners = new Set<() => void>();

const readClientStore = (): Store => {
  if (cachedStore) return cachedStore;
  if (typeof window === 'undefined') {
    cachedStore = EMPTY_STORE;
    return cachedStore;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    cachedStore = raw ? (JSON.parse(raw) as Store) : {};
  } catch {
    cachedStore = {};
  }
  return cachedStore;
};

const subscribeStore = (cb: () => void) => {
  storeListeners.add(cb);
  return () => {
    storeListeners.delete(cb);
  };
};

const getServerStoreSnapshot = () => EMPTY_STORE;

const writeStore = (mutator: (draft: Store) => void) => {
  const current = readClientStore();
  const next: Store = JSON.parse(JSON.stringify(current));
  mutator(next);
  cachedStore = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* quota or disabled — ignore */
    }
  }
  storeListeners.forEach((fn) => fn());
};

const PenguinAvatar = () => (
  <svg
    viewBox="0 0 200 200"
    role="img"
    aria-label="Linux Drill penguin mascot"
    className="w-48 h-48 mx-auto mb-6"
    style={{ filter: 'drop-shadow(0 0 22px rgba(92,214,251,0.35))' }}
  >
    <defs>
      <radialGradient id="bgGlow" cx="50%" cy="45%" r="55%">
        <stop offset="0%" stopColor="#1e3a8a" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="body" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#1f2937" />
        <stop offset="100%" stopColor="#0b1220" />
      </linearGradient>
      <linearGradient id="belly" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#f8fafc" />
        <stop offset="100%" stopColor="#cbd5e1" />
      </linearGradient>
      <linearGradient id="beak" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#fbbf24" />
        <stop offset="100%" stopColor="#f97316" />
      </linearGradient>
    </defs>

    <circle cx="100" cy="100" r="96" fill="url(#bgGlow)" />
    <circle cx="100" cy="100" r="92" fill="none" stroke="var(--ld-accent)" strokeWidth="3" opacity="0.9" />

    <ellipse cx="100" cy="120" rx="58" ry="68" fill="url(#body)" />
    <ellipse cx="100" cy="135" rx="36" ry="48" fill="url(#belly)" />

    <ellipse cx="100" cy="70" rx="42" ry="40" fill="url(#body)" />

    <circle cx="86" cy="68" r="9" fill="#f8fafc" />
    <circle cx="114" cy="68" r="9" fill="#f8fafc" />
    <circle cx="88" cy="70" r="4" fill="#0b1220" />
    <circle cx="116" cy="70" r="4" fill="#0b1220" />
    <circle cx="89" cy="69" r="1.4" fill="var(--ld-accent)" />
    <circle cx="117" cy="69" r="1.4" fill="var(--ld-accent)" />

    <path d="M92 84 Q100 92 108 84 Q100 96 92 84 Z" fill="url(#beak)" stroke="#b45309" strokeWidth="0.8" />

    <path d="M48 110 Q38 140 56 168 Q62 150 60 130 Z" fill="url(#body)" />
    <path d="M152 110 Q162 140 144 168 Q138 150 140 130 Z" fill="url(#body)" />

    <ellipse cx="86" cy="184" rx="14" ry="5" fill="url(#beak)" />
    <ellipse cx="114" cy="184" rx="14" ry="5" fill="url(#beak)" />

    <circle cx="100" cy="100" r="92" fill="none" stroke="var(--ld-accent)" strokeWidth="1" opacity="0.35" />
  </svg>
);

export default function App() {
  const store = useSyncExternalStore(subscribeStore, readClientStore, getServerStoreSnapshot);

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [currentQuestions, setCurrentQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswer, setUserAnswer] = useState('');
  const [score, setScore] = useState(0);
  const [totalAnswered, setTotalAnswered] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [wrongQueue, setWrongQueue] = useState<Question[]>([]);
  const [showExplanation, setShowExplanation] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);

  const writeResume = (categoryId: string, snapshot: {
    list: Question[];
    index: number;
    score: number;
    totalAnswered: number;
    streak: number;
    bestStreak: number;
    wrong: Question[];
  }) => {
    writeStore((draft) => {
      const entry = draft[categoryId] ?? {};
      entry.resume = {
        questionIds: snapshot.list.map((q) => q.id),
        currentIndex: snapshot.index,
        score: snapshot.score,
        totalAnswered: snapshot.totalAnswered,
        streak: snapshot.streak,
        bestStreak: snapshot.bestStreak,
        wrongIds: snapshot.wrong.map((q) => q.id),
      };
      draft[categoryId] = entry;
    });
  };

  const recordBest = (categoryId: string, finalScore: number, finalTotal: number, finalBestStreak: number) => {
    if (finalTotal === 0) return;
    const accuracy = Math.round((finalScore / finalTotal) * 100);
    writeStore((draft) => {
      const entry = draft[categoryId] ?? {};
      const prev = entry.best;
      const isBetter =
        !prev ||
        accuracy > prev.accuracy ||
        (accuracy === prev.accuracy && finalScore > prev.score) ||
        (accuracy === prev.accuracy && finalScore === prev.score && finalBestStreak > prev.bestStreak);
      if (isBetter) {
        entry.best = {
          score: finalScore,
          total: finalTotal,
          accuracy,
          bestStreak: finalBestStreak,
          completedAt: Date.now(),
        };
      }
      delete entry.resume;
      draft[categoryId] = entry;
    });
  };

  const resetCategory = (categoryId: string, label: string) => {
    if (typeof window !== 'undefined' && !window.confirm(`Reset progress for "${label}"? This clears best stats and any saved run.`)) {
      return;
    }
    writeStore((draft) => {
      delete draft[categoryId];
    });
  };

  const enterCategory = (categoryId: string) => {
    const saved = store[categoryId]?.resume;
    if (saved) {
      const list = hydrateQuestions(saved.questionIds);
      if (list.length === saved.questionIds.length && list.length > 0) {
        setCurrentQuestions(list);
        setCurrentQuestionIndex(Math.min(saved.currentIndex, list.length - 1));
        setScore(saved.score);
        setTotalAnswered(saved.totalAnswered);
        setStreak(saved.streak);
        setBestStreak(saved.bestStreak);
        setWrongQueue(hydrateQuestions(saved.wrongIds));
        setSelectedCategory(categoryId);
        setUserAnswer('');
        setShowExplanation(false);
        return;
      }
    }
    const list = questionsForCategory(categoryId);
    setCurrentQuestions(list);
    setCurrentQuestionIndex(0);
    setScore(0);
    setTotalAnswered(0);
    setStreak(0);
    setBestStreak(0);
    setWrongQueue([]);
    setSelectedCategory(categoryId);
    setUserAnswer('');
    setShowExplanation(false);
  };

  const checkAnswer = () => {
    const question = currentQuestions[currentQuestionIndex];
    if (!question || !selectedCategory) return;

    const correct = isAnswerCorrect(userAnswer, question);
    setIsCorrect(correct);
    setShowExplanation(true);

    const nextScore = correct ? score + 1 : score;
    const nextStreak = correct ? streak + 1 : 0;
    const nextBestStreak = Math.max(bestStreak, nextStreak);
    const nextTotalAnswered = totalAnswered + 1;
    const nextWrong = correct ? wrongQueue : [...wrongQueue, question];

    setScore(nextScore);
    setStreak(nextStreak);
    setBestStreak(nextBestStreak);
    setTotalAnswered(nextTotalAnswered);
    if (!correct) setWrongQueue(nextWrong);

    writeResume(selectedCategory, {
      list: currentQuestions,
      index: currentQuestionIndex,
      score: nextScore,
      totalAnswered: nextTotalAnswered,
      streak: nextStreak,
      bestStreak: nextBestStreak,
      wrong: nextWrong,
    });
  };

  const nextQuestion = () => {
    if (!selectedCategory) return;
    if (currentQuestionIndex < currentQuestions.length - 1) {
      const newIndex = currentQuestionIndex + 1;
      setCurrentQuestionIndex(newIndex);
      setUserAnswer('');
      setShowExplanation(false);
      writeResume(selectedCategory, {
        list: currentQuestions,
        index: newIndex,
        score,
        totalAnswered,
        streak,
        bestStreak,
        wrong: wrongQueue,
      });
    } else {
      recordBest(selectedCategory, score, totalAnswered, bestStreak);
      setSelectedCategory(null);
    }
  };

  const retryWrongQuestions = () => {
    if (wrongQueue.length === 0 || !selectedCategory) return;
    const retryList = [...wrongQueue];
    setCurrentQuestions(retryList);
    setCurrentQuestionIndex(0);
    setWrongQueue([]);
    setUserAnswer('');
    setShowExplanation(false);
    writeResume(selectedCategory, {
      list: retryList,
      index: 0,
      score,
      totalAnswered,
      streak,
      bestStreak,
      wrong: [],
    });
  };

  const exitQuiz = () => {
    setSelectedCategory(null);
  };

  const accuracy = totalAnswered > 0 ? Math.round((score / totalAnswered) * 100) : 0;

  if (!selectedCategory) {
    const dailyProgress = store['DAILY TIPS'];
    const allProgress = store[ALL_KEY];
    // Daily Tips has its own featured card above, so it stays out of the grid.
    // Insertion order of the categories array defines the section order.
    const groupedCategories = Array.from(
      categories
        .filter((category) => category.id !== 'DAILY TIPS')
        .reduce((acc, category) => {
          const list = acc.get(category.group) ?? [];
          list.push(category);
          acc.set(category.group, list);
          return acc;
        }, new Map<string, typeof categories>())
    );

    return (
      <div className="min-h-screen ld-safe px-4 py-6">
        <div className="max-w-2xl mx-auto ld-enter">
          <header className="text-center mb-8">
            <PenguinAvatar />
            <h1 className="ld-title text-4xl mb-2">
              linux<span className="ld-caret">·</span>drill
            </h1>
            <p className="ld-subtitle text-sm">
              Terminal fluency through deliberate practice.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
              <span className="ld-chip">{questions.length} questions</span>
              <span className="ld-chip">{categories.length} categories</span>
            </div>
          </header>

          <section className="mb-6">
            <div className="ld-card p-4">
              <div className="ld-eyebrow mb-1">Start here</div>
              <h2 className="font-semibold mb-1">Daily Linux Tips</h2>
              <p className="ld-body text-sm mb-4">
                Habits and shortcuts worth knowing cold.
              </p>
              <button
                onClick={() => enterCategory('DAILY TIPS')}
                className="ld-btn ld-btn-primary w-full"
              >
                {dailyProgress?.resume ? 'Resume' : 'Start'} daily drill
              </button>
              <CategoryMeta
                progress={dailyProgress}
                onReset={() => resetCategory('DAILY TIPS', 'Daily Linux Tips')}
              />
            </div>
          </section>

          {/* Sectioned rather than one flat grid — 26 categories on a phone is
              a very long scroll of near-identical tiles without these headings. */}
          {groupedCategories.map(([group, cats]) => (
            <section key={group} className="mb-6">
              <div className="flex items-baseline gap-3 mb-3">
                <div className="ld-eyebrow">{group}</div>
                <div className="flex-1 h-px" style={{ background: 'var(--ld-border)' }} />
                <div className="ld-eyebrow">{cats.reduce((n, c) => n + c.count, 0)}</div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {cats.map((category) => {
                  const progress = store[category.id];
                  const pct = progress?.best
                    ? Math.round((progress.best.score / Math.max(progress.best.total, 1)) * 100)
                    : null;
                  return (
                    <div key={category.id} className="ld-tile p-4">
                      <button
                        onClick={() => enterCategory(category.id)}
                        className="text-left w-full"
                      >
                        <h3 className="font-semibold mb-1">{category.name}</h3>
                        <p className="ld-body text-sm mb-3">{category.count} questions</p>
                        {pct !== null && (
                          <div className="mb-3">
                            <div className="ld-progress">
                              <div className="ld-progress-fill" style={{ width: `${pct}%` }} />
                            </div>
                            <div className="ld-eyebrow mt-1.5">best {pct}%</div>
                          </div>
                        )}
                        <span
                          className="ld-mono text-sm font-semibold"
                          style={{ color: 'var(--ld-accent)' }}
                        >
                          {progress?.resume ? 'resume →' : 'start →'}
                        </span>
                      </button>
                      <CategoryMeta
                        progress={progress}
                        onReset={() => resetCategory(category.id, category.name)}
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          ))}

          <section className="ld-card p-4">
            <div className="ld-eyebrow mb-1">Full gauntlet</div>
            <h2 className="font-semibold mb-1">All categories, shuffled</h2>
            <p className="ld-body text-sm mb-4">
              Every question, mixed and ramped from easy to hard.
            </p>
            <button
              onClick={() => enterCategory(ALL_KEY)}
              className="ld-btn ld-btn-secondary w-full"
            >
              {allProgress?.resume ? 'Resume' : 'Start'} full run
            </button>
            <CategoryMeta
              progress={allProgress}
              onReset={() => resetCategory(ALL_KEY, 'All Categories')}
            />
          </section>
        </div>
      </div>
    );
  }

  const currentQuestion = currentQuestions[currentQuestionIndex];

  if (!currentQuestion) {
    return (
      <div className="min-h-screen ld-safe px-4 py-6 flex items-center justify-center">
        <div className="ld-card p-6 text-center max-w-sm w-full ld-enter">
          <div className="ld-eyebrow mb-2">Run complete</div>
          <h2 className="ld-title text-2xl mb-6">{selectedCategory}</h2>

          <div className="grid grid-cols-3 gap-2 mb-6">
            <div className="ld-stat">
              <div className="ld-stat-label">Score</div>
              <div className="ld-stat-value">{score}/{totalAnswered}</div>
            </div>
            <div className="ld-stat">
              <div className="ld-stat-label">Accuracy</div>
              <div className={`ld-stat-value ${accuracy >= 80 ? 'is-success' : accuracy >= 50 ? 'is-warn' : ''}`}>
                {accuracy}%
              </div>
            </div>
            <div className="ld-stat">
              <div className="ld-stat-label">Streak</div>
              <div className="ld-stat-value is-accent">{bestStreak}</div>
            </div>
          </div>

          <div className="space-y-3">
            {wrongQueue.length > 0 && (
              <button onClick={retryWrongQuestions} className="ld-btn ld-btn-primary w-full">
                Retry {wrongQueue.length} missed
              </button>
            )}
            <button onClick={exitQuiz} className="ld-btn ld-btn-ghost w-full">
              Back to categories
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen ld-safe px-4 py-5">
      <div className="max-w-2xl mx-auto">
        <div className="ld-card p-4 mb-4">
          <div className="flex justify-between items-start gap-3 mb-4">
            <div className="min-w-0">
              <div className="ld-eyebrow mb-0.5">{selectedCategory}</div>
              <h1 className="ld-title text-lg">
                linux<span className="ld-caret">·</span>drill
              </h1>
            </div>
            <button onClick={exitQuiz} className="ld-btn ld-btn-ghost shrink-0">
              Exit
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <StatTile label="Score" value={`${score}/${totalAnswered}`} />
            <StatTile
              label="Acc"
              value={`${accuracy}%`}
              tone={accuracy >= 80 ? 'is-success' : accuracy >= 50 ? 'is-warn' : ''}
            />
            <StatTile label="Streak" value={`${streak}`} tone="is-accent" />
            <StatTile label="Missed" value={`${wrongQueue.length}`} />
          </div>

          <div className="mt-4">
            <div className="ld-progress">
              <div
                className="ld-progress-fill"
                style={{ width: `${((currentQuestionIndex + 1) / currentQuestions.length) * 100}%` }}
              />
            </div>
            <div className="ld-eyebrow mt-2">
              Question {currentQuestionIndex + 1} / {currentQuestions.length}
            </div>
          </div>
        </div>

        <div className="ld-card p-4 sm:p-5 mb-4">
          <h2 className="font-semibold mb-5 leading-snug">{currentQuestion.question}</h2>

          {!showExplanation ? (
            <div className="space-y-3">
              <input
                type="text"
                value={userAnswer}
                onChange={(e) => setUserAnswer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') checkAnswer();
                }}
                placeholder="type the command…"
                className="ld-input"
                autoFocus
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
              <button
                onClick={checkAnswer}
                disabled={!userAnswer.trim()}
                className="ld-btn ld-btn-primary w-full"
              >
                Check answer
              </button>
            </div>
          ) : (
            <div className="space-y-5 ld-enter">
              <div className={`ld-verdict ${isCorrect ? 'ld-verdict-correct' : 'ld-verdict-wrong'}`}>
                <div className="ld-verdict-title mb-3">
                  {isCorrect ? 'Correct' : 'Not quite'}
                </div>
                <div className="text-sm mb-1.5">
                  <span className="ld-eyebrow">Answer</span>{' '}
                  <code className="ld-cmd ml-1">{currentQuestion.answer}</code>
                </div>
                {!isCorrect && (
                  <div className="text-sm">
                    <span className="ld-eyebrow">You typed</span>{' '}
                    <code className="ld-cmd ml-1">{userAnswer || '(blank)'}</code>
                  </div>
                )}
              </div>

              <div>
                <div className="ld-section-label">What it does</div>
                <p className="ld-body text-sm mb-4">{currentQuestion.explanation}</p>

                <div className="ld-section-label">When to reach for it</div>
                <p className="ld-body text-sm mb-4">{currentQuestion.usage}</p>

                {currentQuestion.outputExample && (
                  <>
                    <div className="ld-section-label">Example output</div>
                    <div className="ld-code mb-4 max-h-40">{currentQuestion.outputExample}</div>
                  </>
                )}

                {currentQuestion.examples?.length > 0 && (
                  <>
                    <div className="ld-section-label">Variations</div>
                    <ul className="space-y-1.5 mb-4">
                      {currentQuestion.examples.map((example, index) => (
                        <li key={index} className="ld-mono text-sm ld-body">
                          <span style={{ color: 'var(--ld-text-dim)' }}>$ </span>
                          {example}
                        </li>
                      ))}
                    </ul>
                  </>
                )}

                {currentQuestion.memoryTip && (
                  <div className="ld-card-quiet p-3">
                    <div className="ld-section-label">Remember it</div>
                    <p className="ld-body text-sm">{currentQuestion.memoryTip}</p>
                  </div>
                )}
              </div>

              <button onClick={nextQuestion} className="ld-btn ld-btn-primary w-full">
                {currentQuestionIndex < currentQuestions.length - 1 ? 'Continue' : 'Finish'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const StatTile = ({ label, value, tone = '' }: { label: string; value: string; tone?: string }) => (
  <div className="ld-stat">
    <div className="ld-stat-label">{label}</div>
    <div className={`ld-stat-value ${tone}`}>{value}</div>
  </div>
);

const CategoryMeta = ({
  progress,
  onReset,
}: {
  progress: CategoryProgress | undefined;
  onReset: () => void;
}) => {
  const best = progress?.best;
  const resume = progress?.resume;
  if (!best && !resume) return null;

  return (
    <div
      className="mt-4 pt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5"
      style={{ borderTop: '1px solid var(--ld-border)' }}
    >
      {best && (
        <span className="ld-eyebrow">
          best {best.score}/{best.total} · streak {best.bestStreak}
        </span>
      )}
      {resume && (
        <span className="ld-chip">
          saved {resume.currentIndex + 1}/{resume.questionIds.length}
        </span>
      )}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onReset();
        }}
        className="ld-btn-link ml-auto"
        title="Reset this category's progress"
      >
        reset
      </button>
    </div>
  );
};
