export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase();
}

/** Texto plano aproximado a partir de Markdown, para buscar y mostrar fragmentos. */
export function plain(markdown: string): string {
  return markdown
    .replace(/```[a-z]*\n?/g, ' ')
    .replace(/[*_`>#|]/g, ' ')
    .replace(/-{3,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function snippet(text: string, query: string, radius = 70): string | null {
  const n = normalize(text);
  const q = normalize(query.trim());
  const i = n.indexOf(q);
  if (i < 0) return null;
  const start = Math.max(0, i - radius);
  const end = Math.min(text.length, i + q.length + radius);
  return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
}
