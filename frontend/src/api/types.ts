export type Difficulty = 'FACIL' | 'MEDIA' | 'DIFICIL';

export interface ExerciseSummary {
  id: string;
  title: string;
  difficulty: Difficulty;
  xp: number;
}

export interface LessonSummary {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  quizCount: number;
  exercises: ExerciseSummary[];
}

export interface ModuleSummary {
  id: string;
  title: string;
  description: string;
  icon: string;
  level: string;
  lessons: LessonSummary[];
}

export interface CourseOverview {
  title: string;
  totalLessons: number;
  totalExercises: number;
  totalMinutes: number;
  modules: ModuleSummary[];
}

export interface QuizQuestion {
  question: string;
  code?: string;
  options: string[];
  answer: number;
  explanation?: string;
}

export interface Example {
  name?: string;
  input: string;
  expected: string;
}

export interface ExerciseView {
  id: string;
  title: string;
  difficulty: Difficulty;
  xp: number;
  statement: string;
  starterCode?: string;
  hints: string[];
  examples: Example[];
  hiddenTests: number;
  /** Ficheros de datos que el programa puede leer con rutas relativas (p. ej. alumnos.txt). */
  files?: DataFile[];
}

export interface DataFile {
  name: string;
  content: string;
}

export interface LessonLink {
  id: string;
  title: string;
}

export interface LessonDetail {
  id: string;
  moduleId: string;
  moduleTitle: string;
  title: string;
  summary: string;
  minutes: number;
  content: string;
  quiz: QuizQuestion[];
  exercises: ExerciseView[];
  previous?: LessonLink;
  next?: LessonLink;
  position: number;
  total: number;
}

export type ExecutionStatus = 'OK' | 'COMPILE_ERROR' | 'RUNTIME_ERROR' | 'TIMEOUT';

export interface CompilerDiagnostic {
  severity: 'ERROR' | 'WARNING';
  line: number;
  column: number;
  endColumn: number;
  code?: string;
  message: string;
  hint?: string;
}

export interface ExecutionResult {
  status: ExecutionStatus;
  diagnostics: CompilerDiagnostic[];
  stdout: string;
  stderr: string;
  exitCode?: number;
  timeMs: number;
  truncated: boolean;
  hint?: string;
}

export interface TestResult {
  index: number;
  name: string;
  hidden: boolean;
  passed: boolean;
  status: ExecutionStatus;
  input?: string;
  expected?: string;
  actual?: string;
  stderr?: string;
  hint?: string;
  timeMs: number;
  comparison?: OutputComparison | null;
}

export type LineState = 'OK' | 'DIFF' | 'MISSING' | 'EXTRA';

export interface LineCheck {
  expected?: string | null;
  actual?: string | null;
  actualLine: number;
  state: LineState;
}

export interface OutputComparison {
  summary: string;
  lines: LineCheck[];
}

export interface SubmissionResult {
  exerciseId: string;
  passed: boolean;
  passedCount: number;
  total: number;
  xp: number;
  status: ExecutionStatus;
  diagnostics: CompilerDiagnostic[];
  results: TestResult[];
}

export interface Solution {
  exerciseId: string;
  code: string;
}

export interface NoteSection {
  id: string;
  title: string;
  markdown: string;
}

export interface LessonNotes {
  id: string;
  title: string;
  summary: string;
  keywords: string[];
  sections: NoteSection[];
  readMinutes: number;
  hasExercises: boolean;
}

export interface ModuleNotes {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  lessons: LessonNotes[];
}

export interface NotesOverview {
  modules: number;
  lessons: number;
  sections: number;
  items: ModuleNotes[];
}

export interface TraceVariable {
  name: string;
  type: string;
  value: string;
  /** Arrays y listas. */
  items?: string[] | null;
  /** Matrices. */
  rows?: string[][] | null;
  /** Atributos de objetos o pares clave → valor de mapas. */
  fields?: TraceVariable[] | null;
}

export interface TraceFrame {
  method: string;
  className: string;
  line: number;
  variables: TraceVariable[];
}

export interface TraceStep {
  line: number;
  frames: TraceFrame[];
  /** Salida mostrada hasta este paso. */
  stdout: string;
  exception?: string | null;
}

export interface TraceResult {
  status: ExecutionStatus;
  diagnostics: CompilerDiagnostic[];
  steps: TraceStep[];
  stdout: string;
  stderr: string;
  truncated: boolean;
  timeMs: number;
  hint?: string | null;
}
