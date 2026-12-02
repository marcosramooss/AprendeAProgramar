import type { CourseOverview } from '../api/types';
import { dayKey } from './gamification';

interface SolvedLike {
  at: string;
  attempts: number;
}

interface QuizLike {
  correct: boolean;
  firstTry: boolean;
}

export interface WeekBar {
  /** Lunes de la semana, AAAA-MM-DD. */
  start: string;
  label: string;
  count: number;
}

function mondayOf(d: Date): Date {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = (m.getDay() + 6) % 7; // lunes = 0
  m.setDate(m.getDate() - day);
  return m;
}

/** Ejercicios resueltos en cada una de las últimas `weeks` semanas (la última es la actual). */
export function weeklySolved(solved: Record<string, SolvedLike>, weeks: number, today = new Date()): WeekBar[] {
  const thisMonday = mondayOf(today);
  const bars: WeekBar[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = new Date(thisMonday);
    start.setDate(start.getDate() - 7 * i);
    bars.push({
      start: dayKey(start),
      label: `${start.getDate()}/${start.getMonth() + 1}`,
      count: 0,
    });
  }
  const first = new Date(thisMonday);
  first.setDate(first.getDate() - 7 * (weeks - 1));
  for (const s of Object.values(solved)) {
    const at = new Date(s.at);
    if (Number.isNaN(at.getTime()) || at < first) continue;
    const idx = Math.floor((mondayOf(at).getTime() - first.getTime()) / (7 * 86_400_000) + 0.5);
    if (idx >= 0 && idx < bars.length) bars[idx].count++;
  }
  return bars;
}

export interface ModuleStat {
  id: string;
  title: string;
  done: number;
  total: number;
}

/** Ejercicios resueltos de cada módulo (solo módulos con ejercicios). */
export function moduleStats(course: CourseOverview, solved: Record<string, unknown>): ModuleStat[] {
  return course.modules
    .map((m) => {
      const ids = m.lessons.flatMap((l) => l.exercises.map((e) => e.id));
      return { id: m.id, title: m.title, done: ids.filter((id) => solved[id]).length, total: ids.length };
    })
    .filter((m) => m.total > 0);
}

export interface Summary {
  solved: number;
  firstTryRate: number | null;
  avgAttempts: number | null;
  quizAccuracy: number | null;
  activeDays: number;
}

/** Cifras generales: a la primera, intentos medios y aciertos del test a la primera. */
export function summary(
  solved: Record<string, SolvedLike>,
  quiz: Record<string, Record<number, QuizLike>>,
  activity: string[],
): Summary {
  const list = Object.values(solved);
  const answers = Object.values(quiz).flatMap((q) => Object.values(q));
  return {
    solved: list.length,
    firstTryRate: list.length ? list.filter((s) => s.attempts <= 1).length / list.length : null,
    avgAttempts: list.length ? list.reduce((a, s) => a + Math.max(1, s.attempts), 0) / list.length : null,
    quizAccuracy: answers.length ? answers.filter((a) => a.firstTry).length / answers.length : null,
    activeDays: new Set(activity).size,
  };
}

/** Días con actividad en las últimas `weeks` semanas, organizados por semana (columnas de lunes a domingo). */
export function activityGrid(activity: string[], weeks: number, today = new Date()): { day: string; active: boolean; future: boolean }[][] {
  const days = new Set(activity);
  const todayKey = dayKey(today);
  const start = mondayOf(today);
  start.setDate(start.getDate() - 7 * (weeks - 1));
  const grid: { day: string; active: boolean; future: boolean }[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start);
      date.setDate(start.getDate() + w * 7 + d);
      const key = dayKey(date);
      col.push({ day: key, active: days.has(key), future: key > todayKey });
    }
    grid.push(col);
  }
  return grid;
}
