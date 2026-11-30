import { java } from '@codemirror/lang-java';
import { lintGutter, setDiagnostics, type Diagnostic } from '@codemirror/lint';
import { Prec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { createTheme } from '@uiw/codemirror-themes';
import CodeMirror, { type ReactCodeMirrorRef } from '@uiw/react-codemirror';
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import type { CompilerDiagnostic } from '../api/types';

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
});

interface Props {
  value: string;
  onChange: (value: string) => void;
  diagnostics?: CompilerDiagnostic[];
  onRun?: () => void;
  onSubmit?: () => void;
  height?: string;
  ariaLabel?: string;
  editorRef?: MutableRefObject<ReactCodeMirrorRef | null>;
}

export function CodeEditor({ value, onChange, diagnostics, onRun, onSubmit, height = '100%', ariaLabel, editorRef }: Props) {
  const ref = useRef<ReactCodeMirrorRef | null>(null);
  const handlers = useRef({ onRun, onSubmit });
  handlers.current = { onRun, onSubmit };

  const extensions = useMemo(
    () => [
      java(),
      lintGutter(),
      baseTheme,
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ 'aria-label': ariaLabel ?? 'Editor de código Java' }),
      Prec.highest(
        keymap.of([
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

  return (
    <CodeMirror
      ref={(r) => {
        ref.current = r;
        if (editorRef) editorRef.current = r;
      }}
      value={value}
      onChange={onChange}
      height={height}
      theme={theme}
      extensions={extensions}
      basicSetup={{
        lineNumbers: true,
        highlightActiveLine: true,
        highlightActiveLineGutter: true,
        foldGutter: false,
        bracketMatching: true,
        closeBrackets: true,
        autocompletion: true,
        indentOnInput: true,
        tabSize: 4,
      }}
      indentWithTab
    />
  );
}
