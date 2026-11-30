import type { CourseOverview, ExecutionResult, LessonDetail, NotesOverview, Solution, SubmissionResult } from './types';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...init?.headers },
    });
  } catch {
    throw new ApiError('No se puede conectar con el servidor. Comprueba tu conexión.', 0);
  }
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
};
