import { StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';

/** Línea que se va a ejecutar en el modo paso a paso (null para quitar el resaltado). */
export const setTraceLine = StateEffect.define<{ line: number | null; error: boolean }>();

const current = Decoration.line({ class: 'cm-trace-line' });
const failed = Decoration.line({ class: 'cm-trace-line cm-trace-error' });

export const traceLineField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    let next = deco.map(tr.changes);
    for (const e of tr.effects) {
      if (!e.is(setTraceLine)) continue;
      const { line, error } = e.value;
      if (line === null || line < 1 || line > tr.state.doc.lines) {
        next = Decoration.none;
      } else {
        next = Decoration.set([(error ? failed : current).range(tr.state.doc.line(line).from)]);
      }
    }
    return next;
  },
  provide: (f) => EditorView.decorations.from(f),
});

export const traceLineTheme = EditorView.baseTheme({
  '.cm-trace-line': {
    backgroundColor: 'color-mix(in srgb, var(--accent) 22%, transparent)',
    boxShadow: 'inset 3px 0 0 var(--accent)',
  },
  '.cm-trace-error': {
    backgroundColor: 'color-mix(in srgb, var(--danger) 22%, transparent)',
    boxShadow: 'inset 3px 0 0 var(--danger)',
  },
});

/** Resalta la línea y la desplaza a la vista si hace falta. */
export function showTraceLine(view: EditorView, line: number | null, error = false) {
  const effects: StateEffect<unknown>[] = [setTraceLine.of({ line, error })];
  if (line !== null && line >= 1 && line <= view.state.doc.lines) {
    effects.push(EditorView.scrollIntoView(view.state.doc.line(line).from, { y: 'nearest' }));
  }
  view.dispatch({ effects });
}
