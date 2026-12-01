import { nextSnippetField, prevSnippetField } from '@codemirror/autocomplete';
import { java, javaLanguage } from '@codemirror/lang-java';
import { lintGutter, setDiagnostics, type Diagnostic } from '@codemirror/lint';
import { Prec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { createTheme } from '@uiw/codemirror-themes';
import CodeMirror, { type ReactCodeMirrorRef } from '@uiw/react-codemirror';
import { useCallback, useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import type { CompilerDiagnostic } from '../api/types';
import { javaCompletionSource } from '../lib/javaCompletion';
import { showTraceLine, traceLineField, traceLineTheme } from '../lib/traceLine';

/** Autocompletado estilo Eclipse: miembros tras ".", Ctrl+Espacio, plantillas e imports. */
const javaCompletion = javaLanguage.data.of({ autocomplete: javaCompletionSource });

const theme = createTheme({
  theme: 'dark',
  settings: {
    background: 'var(--editor-bg)',
    foreground: 'var(--text)',
    caret: 'var(--accent)',
    selection: 'var(--editor-selection)',
    selectionMatch: 'var(--editor-selection)',
    lineHighlight: 'var(--editor-line)',
    gutterBackground: 'var(--editor-gutter)',
    gutterForeground: 'var(--text-faint)',
    gutterBorder: 'transparent',
    fontFamily: 'var(--font-mono)',
  },
  styles: [
    { tag: [t.keyword, t.modifier, t.controlKeyword, t.definitionKeyword], color: 'var(--syn-keyword)' },
    { tag: [t.typeName, t.className, t.namespace], color: 'var(--syn-type)' },
    { tag: [t.string, t.special(t.string), t.character], color: 'var(--syn-string)' },
    { tag: [t.number, t.bool, t.null], color: 'var(--syn-number)' },
    { tag: [t.comment, t.lineComment, t.blockComment], color: 'var(--syn-comment)', fontStyle: 'italic' },
    { tag: [t.function(t.variableName), t.function(t.propertyName)], color: 'var(--syn-function)' },
    { tag: [t.operator, t.punctuation], color: 'var(--syn-operator)' },
    { tag: t.annotation, color: 'var(--violet)' },
  ],
});

const baseTheme = EditorView.theme({
  '&': { fontSize: '13.5px', height: '100%' },
  '.cm-scroller': { lineHeight: '1.65', fontFamily: 'var(--font-mono)' },
  '.cm-content': { padding: '12px 0' },
  '.cm-gutters': { paddingLeft: '6px' },
  '.cm-gutter-lint': { width: '14px' },
  '.cm-lint-marker': { width: '12px', height: '12px' },
  '.cm-activeLineGutter': { background: 'transparent', color: 'var(--text-muted)' },
  '.cm-tooltip': {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    boxShadow: 'var(--shadow)',
  },
  '.cm-diagnostic': { fontFamily: 'var(--font-sans)', fontSize: '13px', padding: '6px 10px' },
  '.cm-diagnostic-error': { borderLeft: '3px solid var(--danger)' },
  '.cm-lintRange-error': {
    backgroundImage: 'none',
    textDecoration: 'underline wavy var(--danger)',
    textUnderlineOffset: '3px',
  },
  '&.cm-focused': { outline: 'none' },
  // sin overflow: hidden, que recortaría el panel lateral de información
  '.cm-tooltip-autocomplete': { padding: '4px' },
  '.cm-tooltip-autocomplete > ul': { fontFamily: 'var(--font-mono)', fontSize: '13px', maxHeight: '16em' },
  '.cm-tooltip-autocomplete > ul > li': { padding: '3px 10px 3px 6px', borderRadius: '5px', lineHeight: '1.5' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': { background: 'var(--accent)', color: '#fff' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected] .cm-completionDetail': { color: 'rgba(255,255,255,.85)' },
  '.cm-completionDetail': { color: 'var(--text-faint)', fontStyle: 'normal', marginLeft: '0.6em' },
  '.cm-completionMatchedText': { textDecoration: 'none', fontWeight: '700' },
  '.cm-completionIcon': { opacity: '0.75', width: '1.4em' },
  '.cm-tooltip.cm-completionInfo': {
    fontFamily: 'var(--font-sans)',
    fontSize: '12.5px',
    padding: '8px 10px',
    maxWidth: '460px',
    lineHeight: '1.5',
  },
  '.cm-template-preview': {
    margin: '0',
    fontFamily: 'var(--font-mono)',
    fontSize: '12px',
    whiteSpace: 'pre',
  },
});

/**
 * Fuera del componente para que sea siempre el mismo objeto: @uiw/react-codemirror
 * reconfigura el editor cuando cambia, y eso borraría el estado de las plantillas.
 */
const BASIC_SETUP = {
  lineNumbers: true,
  highlightActiveLine: true,
  highlightActiveLineGutter: true,
  foldGutter: false,
  bracketMatching: true,
  closeBrackets: true,
  autocompletion: true,
  indentOnInput: true,
  tabSize: 4,
};

interface Props {
  value: string;
  onChange: (value: string) => void;
  diagnostics?: CompilerDiagnostic[];
  onRun?: () => void;
  onSubmit?: () => void;
  height?: string;
  ariaLabel?: string;
  editorRef?: MutableRefObject<ReactCodeMirrorRef | null>;
  /** Línea resaltada en el modo paso a paso. */
  traceLine?: number | null;
  /** La línea resaltada es donde saltó una excepción. */
  traceError?: boolean;
}

export function CodeEditor({
  value,
  onChange,
  diagnostics,
  onRun,
  onSubmit,
  height = '100%',
  ariaLabel,
  editorRef,
  traceLine = null,
  traceError = false,
}: Props) {
  const ref = useRef<ReactCodeMirrorRef | null>(null);
  const handlers = useRef({ onRun, onSubmit, onChange });
  handlers.current = { onRun, onSubmit, onChange };
  // onChange estable por el mismo motivo que BASIC_SETUP
  const handleChange = useCallback((v: string) => handlers.current.onChange(v), []);

  const extensions = useMemo(
    () => [
      java(),
      javaCompletion,
      lintGutter(),
      traceLineField,
      traceLineTheme,
      baseTheme,
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ 'aria-label': ariaLabel ?? 'Editor de código Java' }),
      Prec.highest(
        keymap.of([
          // Tab salta al siguiente hueco de una plantilla (si no hay ninguna activa, indenta)
          { key: 'Tab', run: nextSnippetField, shift: prevSnippetField },
          {
            key: 'Mod-Enter',
            run: () => {
              handlers.current.onRun?.();
              return true;
            },
          },
          {
            key: 'Shift-Mod-Enter',
            run: () => {
              handlers.current.onSubmit?.();
              return true;
            },
          },
        ]),
      ),
    ],
    [ariaLabel],
  );

  useEffect(() => {
    const view = ref.current?.view;
    if (!view) return;
    const doc = view.state.doc;
    const items: Diagnostic[] = (diagnostics ?? [])
      .filter((d) => d.line >= 1 && d.line <= doc.lines)
      .map((d) => {
        const line = doc.line(d.line);
        const from = Math.min(line.to, line.from + Math.max(0, d.column - 1));
        const to = Math.min(line.to, Math.max(from + 1, line.from + Math.max(0, d.endColumn - 1)));
        return {
          from,
          to: to > from ? to : Math.min(doc.length, from + 1),
          severity: d.severity === 'ERROR' ? 'error' : 'warning',
          message: d.hint ? `${d.message}\n\n💡 ${d.hint}` : d.message,
        };
      });
    view.dispatch(setDiagnostics(view.state, items));
  }, [diagnostics]);

  useEffect(() => {
    const view = ref.current?.view;
    if (view) showTraceLine(view, traceLine, traceError);
  }, [traceLine, traceError]);

  return (
    <CodeMirror
      ref={(r) => {
        ref.current = r;
        if (editorRef) editorRef.current = r;
      }}
      value={value}
      onChange={handleChange}
      height={height}
      theme={theme}
      extensions={extensions}
      basicSetup={BASIC_SETUP}
      indentWithTab
    />
  );
}
