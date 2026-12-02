import clsx from 'clsx';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Code2,
  FileText,
  FolderClosed,
  FolderOpen,
  ListTree,
  PanelLeftOpen,
  Printer,
  Search,
  X,
} from 'lucide-react';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useNotes } from '../api/queries';
import type { LessonNotes, ModuleNotes, NotesOverview } from '../api/types';
import { Markdown } from '../components/Markdown';
import { ModuleIcon } from '../components/ModuleIcon';
import { normalize, plain, snippet } from '../lib/search';
import { useProgress } from '../store/progress';

interface Located {
  lesson: LessonNotes;
  module: ModuleNotes;
  moduleIndex: number;
  prev?: LessonNotes;
  next?: LessonNotes;
}

function locate(notes: NotesOverview, lessonId?: string): Located | null {
  const flat = notes.items.flatMap((m, mi) => m.lessons.map((l) => ({ lesson: l, module: m, moduleIndex: mi })));
  const i = flat.findIndex((x) => x.lesson.id === lessonId);
  if (i < 0) return null;
  return { ...flat[i], prev: flat[i - 1]?.lesson, next: flat[i + 1]?.lesson };
}

export function NotesPage() {
  const { lessonId } = useParams();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const { data: notes, isLoading, error } = useNotes();
  const completed = useProgress((s) => s.completedLessons);
  const [query, setQuery] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const searchRef = useRef<HTMLInputElement>(null);

  const current = notes ? locate(notes, lessonId) : null;

  useEffect(() => {
    if (current) setOpen((o) => ({ ...o, [current.module.id]: true }));
    setDrawer(false);
    if (hash) {
      window.setTimeout(() => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: 'start' }), 60);
    } else {
      window.scrollTo(0, 0);
    }
  }, [current?.lesson.id, hash]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(target.tagName) && !target.isContentEditable) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'Escape') setQuery('');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const results = useMemo(() => (notes && query.trim().length >= 2 ? search(notes, query) : null), [notes, query]);

  if (isLoading) {
    return (
      <div className="notes">
        <aside className="notes-sidebar">
          <div className="skeleton" style={{ height: '60vh', margin: 16 }} />
        </aside>
        <div className="notes-main">
          <div className="skeleton" style={{ height: '70vh', margin: 32 }} />
        </div>
      </div>
    );
  }
  if (error || !notes) {
    return (
      <div className="error-state">
        <h2>No se han podido cargar los apuntes</h2>
        <p>{error instanceof Error ? error.message : ''}</p>
      </div>
    );
  }
  if (lessonId && !current) {
    return (
      <div className="error-state">
        <span className="eyebrow">FileNotFoundException</span>
        <h2>No existe ese archivo de apuntes</h2>
        <Link to="/apuntes" className="btn">
          Volver a los apuntes
        </Link>
      </div>
    );
  }

  const fileName = current ? `${current.lesson.id}.md` : 'README.md';

  return (
    <div className={clsx('notes', drawer && 'drawer-open')}>
      {/* Fondo para cerrar con el ratón o el dedo; con teclado se cierra con el botón del explorador. */}
      <div className="notes-backdrop" role="presentation" onClick={() => setDrawer(false)} />
      <aside className="notes-sidebar" aria-label="Explorador de apuntes">
        <div className="explorer-head">
          <span>Explorador</span>
          <button className="icon-btn ghost mobile-only-flex" onClick={() => setDrawer(false)} aria-label="Cerrar explorador">
            <X size={16} />
          </button>
        </div>
        <label className="notes-search">
          <Search size={15} />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar en los apuntes"
            aria-label="Buscar en los apuntes"
          />
          {query ? (
            <button className="search-clear" onClick={() => setQuery('')} aria-label="Borrar búsqueda">
              <X size={14} />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </label>
        <nav className="tree">
          <Link to="/apuntes" className={clsx('tree-file root', !current && 'active')}>
            <FileText size={15} /> README.md
          </Link>
          <div className="tree-root-label">apuntes/</div>
          {notes.items.map((m) => {
            const isOpen = open[m.id] ?? false;
            return (
              <div key={m.id} className="tree-folder">
                <button className="tree-dir" onClick={() => setOpen({ ...open, [m.id]: !isOpen })} aria-expanded={isOpen}>
                  <ChevronRight size={14} className={clsx('chev', isOpen && 'open')} />
                  {isOpen ? <FolderOpen size={15} /> : <FolderClosed size={15} />}
                  <span>{m.slug}</span>
                </button>
                {isOpen && (
                  <div className="tree-children">
                    {m.lessons.map((l) => (
                      <Link key={l.id} to={`/apuntes/${l.id}`} className={clsx('tree-file', l.id === current?.lesson.id && 'active')}>
                        <FileText size={14} />
                        <span>{l.id}.md</span>
                        {completed[l.id] && <span className="tree-dot" title="Lección completada" />}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </aside>

      <div className="notes-main">
        <div className="notes-tabbar">
          <button className="icon-btn ghost mobile-only-flex" onClick={() => setDrawer(true)} aria-label="Abrir explorador">
            <PanelLeftOpen size={16} />
          </button>
          <div className="notes-tab active">
            <FileText size={14} />
            <span>{results ? `búsqueda: "${query}"` : fileName}</span>
          </div>
          <div className="notes-tab-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => window.print()} title="Imprimir o guardar como PDF">
              <Printer size={14} /> <span className="hide-sm">Imprimir</span>
            </button>
          </div>
        </div>

        <div className="notes-scroll">
          {results ? (
            <SearchResults query={query} results={results} onOpen={(to) => (setQuery(''), navigate(to))} />
          ) : current ? (
            <NoteDocument located={current} completed={!!completed[current.lesson.id]} />
          ) : (
            <NotesReadme notes={notes} />
          )}
        </div>

        <footer className="statusbar" aria-hidden="true">
          <span className="sb-item accent">
            <Code2 size={12} /> apuntes
          </span>
          <span className="sb-item">{current ? `${current.module.slug}/${fileName}` : fileName}</span>
          <span className="sb-spacer" />
          <span className="sb-item">{current ? `${current.lesson.sections.length} secciones` : `${notes.lessons} archivos`}</span>
          <span className="sb-item">Markdown</span>
          <span className="sb-item">UTF-8</span>
          <span className="sb-item">Java 21</span>
        </footer>
      </div>

      {current && !results && <Toc lesson={current.lesson} />}
    </div>
  );
}

function NoteDocument({ located, completed }: { located: Located; completed: boolean }) {
  const { lesson, module, moduleIndex, prev, next } = located;
  return (
    <article className="note-doc">
      <nav className="note-path" aria-label="Ruta">
        <Link to="/apuntes">apuntes</Link>
        <span>/</span>
        <span>{module.slug}</span>
        <span>/</span>
        <strong>{lesson.id}.md</strong>
      </nav>

      <header className="note-head">
        <span className="note-module">
          <ModuleIcon name={module.icon} size={15} />
          Módulo {String(moduleIndex + 1).padStart(2, '0')} · {module.title}
        </span>
        <h1>{lesson.title}</h1>
        <p className="note-summary">{lesson.summary}</p>
        <div className="note-meta">
          <span>~{lesson.readMinutes} min de lectura</span>
          <span>{lesson.sections.length} secciones</span>
          {completed && <span className="ok">✓ lección completada</span>}
        </div>
        {lesson.keywords.length > 0 && (
          <div className="note-tags" aria-label="Conceptos clave">
            {lesson.keywords.map((k) => (
              <code key={k} className="tag">
                {k}
              </code>
            ))}
          </div>
        )}
      </header>

      {lesson.sections.map((s, i) => (
        <section key={s.id} id={s.id} className="note-section">
          <h2>
            <span className="sec-num">{String(i + 1).padStart(2, '0')}</span>
            {s.title}
          </h2>
          <Markdown className="note-body">{s.markdown}</Markdown>
        </section>
      ))}

      <div className="note-cta">
        <Link to={`/leccion/${lesson.id}`} className="btn">
          <BookOpen size={16} /> Lección completa
        </Link>
        {lesson.hasExercises && (
          <Link to={`/leccion/${lesson.id}`} className="btn btn-primary">
            <Code2 size={16} /> Practicar ejercicios
          </Link>
        )}
      </div>

      <nav className="note-pager" aria-label="Apuntes anterior y siguiente">
        {prev ? (
          <Link to={`/apuntes/${prev.id}`} className="pager-link">
            <ArrowLeft size={16} />
            <span>
              <small>anterior</small>
              <strong>{prev.title}</strong>
            </span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link to={`/apuntes/${next.id}`} className="pager-link next">
            <span>
              <small>siguiente</small>
              <strong>{next.title}</strong>
            </span>
            <ArrowRight size={16} />
          </Link>
        )}
      </nav>
    </article>
  );
}

function Toc({ lesson }: { lesson: LessonNotes }) {
  const [active, setActive] = useState(lesson.sections[0]?.id);

  useEffect(() => {
    const els = lesson.sections.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: '-90px 0px -65% 0px' },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [lesson]);

  return (
    <aside className="notes-toc" aria-label="En este archivo">
      <div className="toc-head">
        <ListTree size={14} /> En este archivo
      </div>
      <ul>
        {lesson.sections.map((s, i) => (
          <li key={s.id}>
            <a href={`#${s.id}`} className={clsx(active === s.id && 'active')}>
              <span className="toc-num">{String(i + 1).padStart(2, '0')}</span>
              {s.title}
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}

function NotesReadme({ notes }: { notes: NotesOverview }) {
  return (
    <article className="note-doc">
      <nav className="note-path">
        <strong>README.md</strong>
      </nav>
      <header className="note-head">
        <span className="note-module">
          <Code2 size={15} /> Apuntes generados automáticamente
        </span>
        <h1>Apuntes de Java</h1>
        <p className="note-summary">
          Cada lección del temario resumida en lo esencial: la idea clave, la sintaxis, las tablas de referencia y los avisos
          importantes. Ideales para repasar antes de un examen.
        </p>
        <div className="note-meta">
          <span>{notes.modules} módulos</span>
          <span>{notes.lessons} archivos</span>
          <span>{notes.sections} secciones</span>
        </div>
      </header>

      <div className="readme-hint">
        <code>$</code> Pulsa <kbd>/</kbd> para buscar cualquier concepto: <code>finally</code>, <code>recursividad</code>,{' '}
        <code>equals</code>…
      </div>

      <div className="readme-grid">
        {notes.items.map((m, i) => (
          <section key={m.id} className="readme-module">
            <div className="readme-module-head">
              <span className="module-icon">
                <ModuleIcon name={m.icon} size={18} />
              </span>
              <div>
                <code className="readme-slug">{String(i + 1).padStart(2, '0')}/</code>
                <h2>{m.title}</h2>
              </div>
            </div>
            <ul>
              {m.lessons.map((l) => (
                <li key={l.id}>
                  <Link to={`/apuntes/${l.id}`}>
                    <FileText size={14} />
                    <span>{l.title}</span>
                    <small>{l.sections.length} secc.</small>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </article>
  );
}

interface Hit {
  module: ModuleNotes;
  lesson: LessonNotes;
  sectionId?: string;
  sectionTitle?: string;
  text: string;
}

function search(notes: NotesOverview, query: string): Hit[] {
  const q = normalize(query.trim());
  const hits: Hit[] = [];
  for (const m of notes.items) {
    for (const l of m.lessons) {
      if (normalize(l.title).includes(q) || l.keywords.some((k) => normalize(k).includes(q))) {
        hits.push({ module: m, lesson: l, text: l.summary });
      }
      for (const s of l.sections) {
        const body = plain(s.markdown);
        const titleMatch = normalize(s.title).includes(q);
        const snip = snippet(body, query);
        if (titleMatch || snip) {
          hits.push({ module: m, lesson: l, sectionId: s.id, sectionTitle: s.title, text: snip ?? body.slice(0, 140) });
        }
      }
    }
  }
  return hits.slice(0, 60);
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = normalize(query.trim());
  const n = normalize(text);
  const parts: React.ReactNode[] = [];
  let i = 0;
  let idx = n.indexOf(q, i);
  while (q && idx >= 0) {
    parts.push(text.slice(i, idx));
    parts.push(<mark key={idx}>{text.slice(idx, idx + q.length)}</mark>);
    i = idx + q.length;
    idx = n.indexOf(q, i);
  }
  parts.push(text.slice(i));
  return <>{parts.map((p, k) => <Fragment key={k}>{p}</Fragment>)}</>;
}

function SearchResults({ query, results, onOpen }: { query: string; results: Hit[]; onOpen: (to: string) => void }) {
  return (
    <div className="note-doc">
      <div className="search-summary">
        <code>grep -ri "{query}" apuntes/</code>
        <span className="muted">
          {results.length === 0 ? 'sin coincidencias' : `${results.length} ${results.length === 1 ? 'coincidencia' : 'coincidencias'}`}
        </span>
      </div>
      {results.length === 0 && <p className="muted">Prueba con otra palabra: un método, una palabra reservada o un concepto.</p>}
      <ul className="search-results">
        {results.map((h, i) => (
          <li key={i}>
            <button onClick={() => onOpen(`/apuntes/${h.lesson.id}${h.sectionId ? `#${h.sectionId}` : ''}`)}>
              <span className="sr-path">
                {h.module.slug}/{h.lesson.id}.md
                {h.sectionTitle && (
                  <>
                    {' '}
                    <span className="sr-hash">#</span>
                    <Highlight text={h.sectionTitle} query={query} />
                  </>
                )}
              </span>
              <span className="sr-text">
                <Highlight text={h.text} query={query} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
