import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { dayKey, LESSON_XP, QUIZ_XP } from '../lib/gamification';

export interface QuizAnswer {
  choice: number;
  correct: boolean;
  firstTry: boolean;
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

  touch: () => void;
  setLastLesson: (lessonId: string) => void;
  saveCode: (key: string, code: string) => void;
  resetCode: (key: string) => void;
  answerQuiz: (lessonId: string, index: number, choice: number, correct: boolean) => number;
  registerAttempt: (exerciseId: string) => void;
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
};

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
            [lessonId]: { ...lessonQuiz, [index]: { choice, correct, firstTry: previous ? previous.firstTry : firstTry } },
          },
        }));
        return gained;
      },

      registerAttempt: (exerciseId) =>
        set((s) => ({
          attempts: { ...s.attempts, [exerciseId]: (s.attempts[exerciseId] ?? 0) + 1 },
          activity: withActivity(s.activity),
        })),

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
