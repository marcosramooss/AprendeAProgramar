import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Examen en curso: se guarda para que recargar la página no lo interrumpa. */
export interface ActiveExam {
  lessonId: string;
  startedAt: number;
  minutes: number;
  /** Ejercicios superados durante el examen. */
  passed: Record<string, true>;
}

interface ExamState {
  active: ActiveExam | null;
  start: (lessonId: string, minutes: number) => void;
  markPassed: (exerciseId: string) => void;
  finish: () => ActiveExam | null;
}

function safeStorage() {
  try {
    const probe = '__aap_exam__';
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
}

export const useExam = create<ExamState>()(
  persist(
    (set, get) => ({
      active: null,
      start: (lessonId, minutes) => set({ active: { lessonId, minutes, startedAt: Date.now(), passed: {} } }),
      markPassed: (exerciseId) =>
        set((s) => (s.active ? { active: { ...s.active, passed: { ...s.active.passed, [exerciseId]: true } } } : s)),
      finish: () => {
        const a = get().active;
        set({ active: null });
        return a;
      },
    }),
    { name: 'aap-exam-v1', storage: createJSONStorage(safeStorage) },
  ),
);

/** Milisegundos que quedan de examen (nunca negativo). */
export function remainingMs(exam: ActiveExam, now = Date.now()): number {
  return Math.max(0, exam.startedAt + exam.minutes * 60_000 - now);
}

/** Nota sobre 10 con un decimal. */
export function examScore(passed: number, total: number): number {
  return total === 0 ? 0 : Math.round((passed / total) * 100) / 10;
}

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
