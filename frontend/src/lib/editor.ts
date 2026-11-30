import type { ReactCodeMirrorRef } from '@uiw/react-codemirror';

export function jumpToLine(ref: ReactCodeMirrorRef | null, line: number) {
  const view = ref?.view;
  if (!view) return;
  const pos = view.state.doc.line(Math.min(Math.max(1, line), view.state.doc.lines)).from;
  view.dispatch({ selection: { anchor: pos }, scrollIntoView: true });
  view.focus();
}
