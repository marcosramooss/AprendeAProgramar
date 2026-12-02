import { describe, expect, it } from 'vitest';
import type { CourseOverview } from '../api/types';
import { reviewItems } from '../pages/ProgressPage';
import { examScore, formatClock, remainingMs } from '../store/exam';
import { EXPORT_FORMAT, parseImport } from '../store/progress';

describe('parseImport', () => {
  it('acepta una copia exportada y descarta campos desconocidos o con tipo erróneo', () => {
    const data = parseImport({
      format: EXPORT_FORMAT,
      progress: { xp: 120, solved: { a: { at: 'x', attempts: 2, xp: 10 } }, activity: 'mal', hackeo: true },
    });
    expect(data.xp).toBe(120);
    expect(data.solved).toHaveProperty('a');
    expect(data).not.toHaveProperty('activity');
    expect(data).not.toHaveProperty('hackeo');
  });

  it('rechaza archivos que no son un progreso', () => {
    expect(() => parseImport(null)).toThrow(/progreso válido/);
    expect(() => parseImport({ hola: 1 })).toThrow(/AprendeAProgramar/);
  });
});

describe('examen', () => {
  it('calcula la nota sobre 10 con un decimal', () => {
    expect(examScore(2, 3)).toBe(6.7);
    expect(examScore(0, 0)).toBe(0);
    expect(examScore(4, 4)).toBe(10);
  });

  it('cuenta el tiempo restante sin bajar de cero', () => {
    const exam = { lessonId: 'l', startedAt: 0, minutes: 1, passed: {} };
    expect(remainingMs(exam, 30_000)).toBe(30_000);
    expect(remainingMs(exam, 120_000)).toBe(0);
    expect(formatClock(65_000)).toBe('01:05');
    expect(formatClock(3_725_000)).toBe('1:02:05');
  });
});

describe('repaso de errores', () => {
  const course = {
    modules: [
      {
        lessons: [
          {
            id: 'l1',
            title: 'Lección 1',
            exercises: [
              { id: 'facil', title: 'Fácil' },
              { id: 'pendiente', title: 'Pendiente' },
              { id: 'costoso', title: 'Costoso' },
              { id: 'nuevo', title: 'Nuevo' },
            ],
          },
        ],
      },
    ],
  } as unknown as CourseOverview;

  it('muestra primero lo pendiente y omite lo resuelto sin esfuerzo', () => {
    const items = reviewItems(course, {
      attempts: { facil: 1, pendiente: 2, costoso: 5 },
      solved: {
        facil: { at: '', attempts: 1, xp: 10 },
        costoso: { at: '', attempts: 5, xp: 10 },
      },
      viewedSolutions: {},
      failures: { pendiente: { at: '', reason: 'No compila' } },
    });
    expect(items.map((i) => i.id)).toEqual(['pendiente', 'costoso']);
    expect(items[0].reason).toBe('No compila');
  });
});
