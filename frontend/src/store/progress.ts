import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DAILY_XP } from '../lib/daily';
import { dayKey, LESSON_XP, QUIZ_XP } from '../lib/gamification';

export interface QuizAnswer {
  choice: number;
  correct: boolean;
  firstTry: boolean;
}

export interface FailureInfo {
  at: string;
  reason: string;
}

export interface ExamResult {
  lessonId: string;
  lessonTitle: string;
  at: string;
  minutes: number;
  passed: number;
  total: number;
  score: number;
}

/** Reto del día: el ejercicio elegido para una fecha y si ya se superó. */
export interface DailyChallenge {
  date: string;
  exerciseId: string;
  done: boolean;
}

export interface SolvedInfo {
  at: string;
  attempts: number;
  xp: number;
}

interface ProgressState {
  xp: number;
  completedLessons: Record<string, string>;
  solved: Record<string, SolvedInfo>;
  attempts: Record<string, number>;
  viewedSolutions: Record<string, true>;
  code: Record<string, string>;
  quiz: Record<string, Record<number, QuizAnswer>>;
  activity: string[];
  lastLessonId?: string;
  /** Último fallo de cada ejercicio sin resolver, para el repaso de errores. */
  failures: Record<string, FailureInfo>;
  exams: ExamResult[];
  daily: DailyChallenge | null;
  /** Retos del día superados en total. */
  dailyCount: number;

  touch: () => void;
  setLastLesson: (lessonId: string) => void;
  saveCode: (key: string, code: string) => void;
  resetCode: (key: string) => void;
  answerQuiz: (lessonId: string, index: number, choice: number, correct: boolean) => number;
  registerAttempt: (exerciseId: string) => void;
  registerFailure: (exerciseId: string, reason: string) => void;
  saveExam: (result: ExamResult) => void;
  setDaily: (date: string, exerciseId: string) => void;
  /** Si el ejercicio es el reto de hoy y aún no se había superado, suma el extra y lo devuelve. */
  completeDaily: (exerciseId: string) => number;
  importData: (data: unknown) => void;
  markSolved: (exerciseId: string, xp: number) => number;
  markSolutionViewed: (exerciseId: string) => void;
  completeLesson: (lessonId: string) => number;
  resetAll: () => void;
}

const initial = {
  xp: 0,
  completedLessons: {},
  solved: {},
  attempts: {},
  viewedSolutions: {},
  code: {},
  quiz: {},
  activity: [] as string[],
  lastLessonId: undefined,
  failures: {},
  exams: [] as ExamResult[],
  daily: null as DailyChallenge | null,
  dailyCount: 0,
};

/** Campos que se guardan al exportar el progreso. */
export const PROGRESS_KEYS = Object.keys(initial) as (keyof typeof initial)[];
export const EXPORT_FORMAT = 'aprendeaprogramar-progreso';

/** Comprueba y limpia un progreso importado; lanza un Error con un mensaje legible si no es válido. */
export function parseImport(data: unknown): Partial<typeof initial> {
  if (!data || typeof data !== 'object') throw new Error('El archivo no contiene un progreso válido.');
  const obj = data as Record<string, unknown>;
  const body = (obj.format === EXPORT_FORMAT ? obj.progress : obj) as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object' || typeof body.xp !== 'number' || typeof body.solved !== 'object') {
    throw new Error('El archivo no es una copia de progreso de AprendeAProgramar.');
  }
  const out: Record<string, unknown> = {};
  for (const k of PROGRESS_KEYS) {
    const v = body[k];
    if (v === undefined) continue;
    const expected = initial[k];
    const ok = Array.isArray(expected)
      ? Array.isArray(v)
      : expected === undefined
        ? typeof v === 'string'
        : typeof v === typeof expected && !Array.isArray(v);
    if (ok) out[k] = v;
  }
  return out as Partial<typeof initial>;
}

function withActivity(activity: string[]): string[] {
  const today = dayKey();
  if (activity.includes(today)) return activity;
  return [...activity, today].slice(-400);
}

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => ({
      ...initial,

      touch: () => set((s) => ({ activity: withActivity(s.activity) })),

      setLastLesson: (lessonId) => set({ lastLessonId: lessonId }),

      saveCode: (key, code) => set((s) => ({ code: { ...s.code, [key]: code } })),

      resetCode: (key) =>
        set((s) => {
          const next = { ...s.code };
          delete next[key];
          return { code: next };
        }),

      answerQuiz: (lessonId, index, choice, correct) => {
        const lessonQuiz = get().quiz[lessonId] ?? {};
        const previous = lessonQuiz[index];
        if (previous?.correct) return 0;
        const firstTry = !previous && correct;
        const gained = firstTry ? QUIZ_XP : 0;
        set((s) => ({
          xp: s.xp + gained,
          activity: withActivity(s.activity),
          quiz: {
            ...s.quiz,
            [lessonId]: {
              ...lessonQuiz,
              [index]: { choice, correct, firstTry: previous ? previous.firstTry : firstTry },
            },
          },
        }));
        return gained;
      },

      registerAttempt: (exerciseId) =>
        set((s) => ({
          attempts: { ...s.attempts, [exerciseId]: (s.attempts[exerciseId] ?? 0) + 1 },
          activity: withActivity(s.activity),
        })),

      registerFailure: (exerciseId, reason) =>
        set((s) => ({ failures: { ...s.failures, [exerciseId]: { at: new Date().toISOString(), reason } } })),

      setDaily: (date, exerciseId) => set({ daily: { date, exerciseId, done: false } }),

      completeDaily: (exerciseId) => {
        const s = get();
        const d = s.daily;
        if (!d || d.done || d.exerciseId !== exerciseId || d.date !== dayKey()) return 0;
        set({ xp: s.xp + DAILY_XP, daily: { ...d, done: true }, dailyCount: s.dailyCount + 1 });
        return DAILY_XP;
      },

      saveExam: (result) => set((s) => ({ exams: [...s.exams, result].slice(-50) })),

      importData: (data) => set({ ...initial, ...parseImport(data) }),

      markSolved: (exerciseId, xp) => {
        const s = get();
        if (s.solved[exerciseId]) return 0;
        const gained = s.viewedSolutions[exerciseId] ? 0 : xp;
        set({
          xp: s.xp + gained,
          solved: {
            ...s.solved,
            [exerciseId]: { at: new Date().toISOString(), attempts: s.attempts[exerciseId] ?? 1, xp: gained },
          },
          activity: withActivity(s.activity),
        });
        return gained;
      },

      markSolutionViewed: (exerciseId) =>
        set((s) => ({ viewedSolutions: { ...s.viewedSolutions, [exerciseId]: true } })),

      completeLesson: (lessonId) => {
        const s = get();
        if (s.completedLessons[lessonId]) return 0;
        set({
          xp: s.xp + LESSON_XP,
          completedLessons: { ...s.completedLessons, [lessonId]: new Date().toISOString() },
          activity: withActivity(s.activity),
        });
        return LESSON_XP;
      },

      resetAll: () => set({ ...initial }),
    }),
    {
      name: 'aap-progress-v1',
      version: 1,
      storage: createJSONStorage(() => {
        try {
          const probe = '__aap__';
          localStorage.setItem(probe, probe);
          localStorage.removeItem(probe);
          return localStorage;
        } catch {
          const memory = new Map<string, string>();
          return {
            getItem: (k: string) => memory.get(k) ?? null,
            setItem: (k: string, v: string) => void memory.set(k, v),
            removeItem: (k: string) => void memory.delete(k),
          };
        }
      }),
    },
  ),
);
