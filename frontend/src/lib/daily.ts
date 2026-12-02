import type { CourseOverview, Difficulty } from '../api/types';

/** XP extra por superar el reto del día. */
export const DAILY_XP = 25;

export interface DailyCandidate {
  id: string;
  title: string;
  difficulty: Difficulty;
  xp: number;
  lessonId: string;
  lessonTitle: string;
  moduleTitle: string;
}

/** Hash FNV-1a: el mismo día da siempre el mismo reto, sin depender del azar. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * Elige el reto del día: un ejercicio que el alumno aún no ha resuelto (o cualquiera si ya los ha
 * resuelto todos), siempre el mismo para la misma fecha.
 */
export function pickDaily(course: CourseOverview, solved: Record<string, unknown>, day: string): DailyCandidate | null {
  const all: DailyCandidate[] = course.modules.flatMap((m) =>
    m.lessons.flatMap((l) =>
      l.exercises.map((e) => ({
        id: e.id,
        title: e.title,
        difficulty: e.difficulty,
        xp: e.xp,
        lessonId: l.id,
        lessonTitle: l.title,
        moduleTitle: m.title,
      })),
    ),
  );
  if (all.length === 0) return null;
  const pending = all.filter((e) => !solved[e.id]);
  const pool = pending.length > 0 ? pending : all;
  return pool[hash(day) % pool.length];
}

/** Datos de un ejercicio por su id (para mostrar el reto guardado). */
export function findExercise(course: CourseOverview, exerciseId: string): DailyCandidate | undefined {
  for (const m of course.modules) {
    for (const l of m.lessons) {
      const e = l.exercises.find((x) => x.id === exerciseId);
      if (e) {
        return {
          id: e.id,
          title: e.title,
          difficulty: e.difficulty,
          xp: e.xp,
          lessonId: l.id,
          lessonTitle: l.title,
          moduleTitle: m.title,
        };
      }
    }
  }
  return undefined;
}
