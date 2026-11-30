import { useToasts } from '../store/toasts';
import type { CourseOverview, ExecutionResult, LessonDetail, NotesOverview, Solution, SubmissionResult } from './types';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Si una petición tarda tanto, probablemente el servidor gratuito estaba dormido y está arrancando. */
const SLOW_MS = 6000;
/** Render duerme el servicio gratuito tras ~15 min sin uso: solo entonces tiene sentido el aviso. */
const IDLE_MS = 10 * 60_000;
let lastResponseAt = 0;
let slowNoticeAt = 0;

function notifySlowServer(startedAt: number) {
  const idle = lastResponseAt === 0 || startedAt - lastResponseAt > IDLE_MS;
  if (!idle || slowNoticeAt > lastResponseAt) return;
  slowNoticeAt = Date.now();
  useToasts.getState().push({
    kind: 'info',
    title: 'El servidor se está despertando…',
    description: 'La versión online duerme si nadie la usa. La primera respuesta puede tardar hasta un minuto.',
    duration: 15000,
  });
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  const startedAt = Date.now();
  const slowTimer = window.setTimeout(() => notifySlowServer(startedAt), SLOW_MS);
  try {
    response = await fetch(path, {
      ...init,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...init?.headers },
    });
  } catch {
    throw new ApiError('No se puede conectar con el servidor. Comprueba tu conexión.', 0);
  } finally {
    window.clearTimeout(slowTimer);
  }
  lastResponseAt = Date.now();
  if (!response.ok) {
    let detail = `Error ${response.status}`;
    try {
      const body = await response.json();
      if (body?.detail) detail = body.detail;
    } catch {
      /* respuesta sin cuerpo JSON */
    }
    throw new ApiError(detail, response.status);
  }
  return response.json() as Promise<T>;
}

export const api = {
  course: () => request<CourseOverview>('/api/course'),
  notes: () => request<NotesOverview>('/api/notes'),
  lesson: (id: string) => request<LessonDetail>(`/api/lessons/${encodeURIComponent(id)}`),
  /** Si se indica el ejercicio, el programa se ejecuta con sus ficheros de datos. */
  run: (code: string, stdin: string, exerciseId?: string) =>
    request<ExecutionResult>('/api/run', { method: 'POST', body: JSON.stringify({ code, stdin, exerciseId }) }),
  submit: (exerciseId: string, code: string) =>
    request<SubmissionResult>(`/api/exercises/${encodeURIComponent(exerciseId)}/submit`, {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  solution: (exerciseId: string) => request<Solution>(`/api/exercises/${encodeURIComponent(exerciseId)}/solution`),
  outline: (exerciseId: string) => request<Solution>(`/api/exercises/${encodeURIComponent(exerciseId)}/outline`),
};
