export const QUIZ_XP = 5;
export const LESSON_XP = 15;

/** XP total necesaria para alcanzar un nivel: 0, 100, 250, 450, 700... */
export function xpForLevel(level: number): number {
  return 25 * (level - 1) * (level + 2);
}

export function levelInfo(xp: number) {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  const current = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, current, next, progress: (xp - current) / (next - current) };
}

export const LEVEL_TITLES = [
  'Aprendiz',
  'Aprendiz',
  'Programador junior',
  'Programador junior',
  'Desarrollador',
  'Desarrollador',
  'Desarrollador sénior',
  'Arquitecto',
  'Arquitecto',
  'Maestro Java',
];

export function levelTitle(level: number): string {
  return LEVEL_TITLES[Math.min(level, LEVEL_TITLES.length) - 1];
}

export function dayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Días consecutivos con actividad terminando hoy (o ayer, si hoy aún no hay actividad). */
export function computeStreak(activity: string[], today: Date = new Date()): number {
  const days = new Set(activity);
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!days.has(dayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!days.has(dayKey(cursor))) return 0;
  }
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
