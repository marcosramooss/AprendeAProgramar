import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CourseOverview } from '../api/types';
import { useExam } from '../store/exam';
import { useProgress } from '../store/progress';
import { useToasts, toastXp } from '../store/toasts';
import { courseProgress, moduleProgress, nextLesson } from './courseProgress';
import { DAILY_XP, pickDaily } from './daily';
import { dayKey } from './gamification';
import { normalize, plain, snippet } from './search';
import { activityGrid, moduleStats, summary, weeklySolved } from './stats';

const course = {
  modules: [
    {
      id: 'm1',
      lessons: [
        { id: 'a', exercises: [{ id: 'a1' }, { id: 'a2' }] },
        { id: 'b', exercises: [{ id: 'b1' }] },
      ],
    },
    { id: 'm2', lessons: [{ id: 'c', exercises: [] }] },
  ],
} as unknown as CourseOverview;

describe('progreso del curso', () => {
  it('cuenta lecciones y ejercicios hechos', () => {
    const p = courseProgress(course, { a: 'x' }, { a1: true, b1: true });
    expect(p).toMatchObject({ lessonsDone: 1, lessonsTotal: 3, exercisesDone: 2, exercisesTotal: 3 });
    expect(p.ratio).toBeCloseTo(1 / 3);
    expect(moduleProgress(course.modules[0], { a: 'x', b: 'y' }).ratio).toBe(1);
  });

  it('sugiere la última lección visitada si está pendiente y si no la primera sin hacer', () => {
    expect(nextLesson(course, {}, 'b')?.lesson.id).toBe('b');
    expect(nextLesson(course, { b: 'x' }, 'b')?.lesson.id).toBe('a');
    expect(nextLesson(course, { a: '1', b: '2', c: '3' })).toBeNull();
  });
});

describe('búsqueda en los apuntes', () => {
  it('ignora tildes y mayúsculas', () => {
    expect(normalize('Árbol ÁRBOL')).toBe('arbol arbol');
  });

  it('quita el formato Markdown', () => {
    expect(plain('# Título\n```java\nint x;\n```\n**negrita**')).toBe('Título int x; negrita');
  });

  it('devuelve un fragmento alrededor de lo buscado', () => {
    expect(snippet('El bucle while repite mientras se cumple', 'WHILE', 6)).toBe('…bucle while repit…');
    expect(snippet('nada', 'for')).toBeNull();
  });
});

describe('progreso del alumno', () => {
  beforeEach(() => useProgress.getState().resetAll());

  it('da XP solo la primera vez y no si se vio la solución', () => {
    const s = useProgress.getState();
    s.registerAttempt('e1');
    s.registerAttempt('e1');
    expect(s.markSolved('e1', 20)).toBe(20);
    expect(useProgress.getState().solved.e1.attempts).toBe(2);
    expect(useProgress.getState().markSolved('e1', 20)).toBe(0);
    useProgress.getState().markSolutionViewed('e2');
    expect(useProgress.getState().markSolved('e2', 20)).toBe(0);
    expect(useProgress.getState().xp).toBe(20);
  });

  it('el test solo puntúa si se acierta a la primera', () => {
    const s = useProgress.getState();
    expect(s.answerQuiz('l1', 0, 2, false)).toBe(0);
    expect(useProgress.getState().answerQuiz('l1', 0, 1, true)).toBe(0);
    expect(useProgress.getState().answerQuiz('l1', 1, 1, true)).toBeGreaterThan(0);
  });

  it('completa lecciones una sola vez, guarda el código y los fallos', () => {
    const s = useProgress.getState();
    expect(s.completeLesson('l1')).toBeGreaterThan(0);
    expect(useProgress.getState().completeLesson('l1')).toBe(0);
    s.saveCode('ex:1', 'class A {}');
    expect(useProgress.getState().code['ex:1']).toBe('class A {}');
    useProgress.getState().resetCode('ex:1');
    expect(useProgress.getState().code['ex:1']).toBeUndefined();
    useProgress.getState().registerFailure('e9', 'No compila');
    expect(useProgress.getState().failures.e9.reason).toBe('No compila');
    useProgress.getState().setLastLesson('l1');
    expect(useProgress.getState().lastLessonId).toBe('l1');
  });

  it('importa una copia y sustituye el progreso', () => {
    useProgress.getState().importData({ xp: 50, solved: { z: { at: '', attempts: 1, xp: 50 } } });
    expect(useProgress.getState().xp).toBe(50);
    expect(useProgress.getState().solved).toHaveProperty('z');
  });
});

describe('examen en curso', () => {
  it('registra los ejercicios superados y se cierra al terminar', () => {
    useExam.getState().start('l1', 30);
    useExam.getState().markPassed('e1');
    const done = useExam.getState().finish();
    expect(done?.passed).toEqual({ e1: true });
    expect(useExam.getState().active).toBeNull();
    useExam.getState().markPassed('e2');
    expect(useExam.getState().active).toBeNull();
  });
});

describe('avisos', () => {
  it('muestra los XP ganados y los quita solos', () => {
    vi.useFakeTimers();
    toastXp(0, 'nada');
    expect(useToasts.getState().toasts).toHaveLength(0);
    toastXp(15, 'Ejercicio superado');
    expect(useToasts.getState().toasts[0].title).toBe('+15 XP');
    vi.advanceTimersByTime(4000);
    expect(useToasts.getState().toasts).toHaveLength(0);
    vi.useRealTimers();
  });
});

describe('reto del día', () => {
  const curso = {
    modules: [
      {
        title: 'M',
        lessons: [
          {
            id: 'l',
            title: 'L',
            exercises: ['e1', 'e2', 'e3', 'e4'].map((id) => ({ id, title: id, difficulty: 'FACIL', xp: 20 })),
          },
        ],
      },
    ],
  } as unknown as CourseOverview;

  it('el mismo día da el mismo reto y elige entre los no resueltos', () => {
    const a = pickDaily(curso, {}, '2026-12-03');
    expect(pickDaily(curso, {}, '2026-12-03')?.id).toBe(a?.id);
    const solved = { e1: true, e2: true, e3: true };
    expect(pickDaily(curso, solved, '2026-12-03')?.id).toBe('e4');
    expect(pickDaily(curso, { e1: 1, e2: 1, e3: 1, e4: 1 }, 'x')).not.toBeNull();
  });

  it('da el extra una sola vez y solo por el reto de hoy', () => {
    useProgress.getState().resetAll();
    useProgress.getState().setDaily(dayKey(), 'e2');
    expect(useProgress.getState().completeDaily('e1')).toBe(0);
    expect(useProgress.getState().completeDaily('e2')).toBe(DAILY_XP);
    expect(useProgress.getState().completeDaily('e2')).toBe(0);
    expect(useProgress.getState().dailyCount).toBe(1);
    useProgress.getState().setDaily('2000-01-01', 'e3');
    expect(useProgress.getState().completeDaily('e3')).toBe(0);
  });
});

describe('estadísticas', () => {
  const hoy = new Date(2026, 11, 3); // jueves 3/12/2026

  it('agrupa los ejercicios resueltos por semana', () => {
    const solved = {
      a: { at: new Date(2026, 11, 1).toISOString(), attempts: 1 }, // esta semana
      b: { at: new Date(2026, 11, 2).toISOString(), attempts: 3 }, // esta semana
      c: { at: new Date(2026, 10, 25).toISOString(), attempts: 1 }, // semana anterior
      d: { at: new Date(2025, 0, 1).toISOString(), attempts: 1 }, // fuera del rango
    };
    const bars = weeklySolved(solved, 4, hoy);
    expect(bars).toHaveLength(4);
    expect(bars.map((b) => b.count)).toEqual([0, 0, 1, 2]);
    expect(bars[3].start).toBe('2026-11-30');
  });

  it('calcula el resumen y el progreso por módulo', () => {
    const s = summary(
      { a: { at: '', attempts: 1 }, b: { at: '', attempts: 3 } },
      { l: { 0: { correct: true, firstTry: true }, 1: { correct: true, firstTry: false } } },
      ['2026-12-01', '2026-12-01', '2026-12-02'],
    );
    expect(s).toEqual({ solved: 2, firstTryRate: 0.5, avgAttempts: 2, quizAccuracy: 0.5, activeDays: 2 });
    expect(summary({}, {}, []).firstTryRate).toBeNull();
    expect(moduleStats(course, { a1: true })).toEqual([{ id: 'm1', title: undefined, done: 1, total: 3 }]);
  });

  it('marca los días con actividad en la cuadrícula', () => {
    const grid = activityGrid(['2026-12-02'], 2, hoy);
    expect(grid).toHaveLength(2);
    expect(grid[1][2]).toEqual({ day: '2026-12-02', active: true, future: false });
    expect(grid[1][6].future).toBe(true);
  });
});
