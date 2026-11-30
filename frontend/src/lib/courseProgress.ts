import type { CourseOverview, LessonSummary, ModuleSummary } from '../api/types';

type Completed = Record<string, string>;
type Solved = Record<string, unknown>;

export function moduleProgress(module: ModuleSummary, completed: Completed) {
  const done = module.lessons.filter((l) => completed[l.id]).length;
  return { done, total: module.lessons.length, ratio: module.lessons.length ? done / module.lessons.length : 0 };
}

export function courseProgress(course: CourseOverview, completed: Completed, solved: Solved) {
  const lessons = course.modules.flatMap((m) => m.lessons);
  const exercises = lessons.flatMap((l) => l.exercises);
  const lessonsDone = lessons.filter((l) => completed[l.id]).length;
  const exercisesDone = exercises.filter((e) => solved[e.id]).length;
  return {
    lessonsDone,
    lessonsTotal: lessons.length,
    exercisesDone,
    exercisesTotal: exercises.length,
    ratio: lessons.length ? lessonsDone / lessons.length : 0,
  };
}

/** Primera lección sin completar (o la última visitada si sigue pendiente). */
export function nextLesson(
  course: CourseOverview,
  completed: Completed,
  lastLessonId?: string,
): { lesson: LessonSummary; module: ModuleSummary } | null {
  const all = course.modules.flatMap((m) => m.lessons.map((lesson) => ({ lesson, module: m })));
  if (lastLessonId) {
    const last = all.find((x) => x.lesson.id === lastLessonId);
    if (last && !completed[last.lesson.id]) return last;
  }
  return all.find((x) => !completed[x.lesson.id]) ?? null;
}
