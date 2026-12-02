import {
  BookOpen,
  ChartNoAxesColumn,
  Code2,
  Flame,
  LayoutDashboard,
  Moon,
  NotebookText,
  Sparkles,
  Sun,
  TerminalSquare,
} from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { computeStreak } from '../lib/gamification';
import { useCourse } from '../api/queries';
import { STATIC } from '../lib/mode';
import { precacheCourse, useOnline } from '../lib/offline';
import { useProgress } from '../store/progress';
import { useTheme } from '../store/theme';
import { Toasts } from './Toasts';

export function Layout() {
  const xp = useProgress((s) => s.xp);
  const activity = useProgress((s) => s.activity);
  const { theme, toggle } = useTheme();
  const streak = computeStreak(activity);
  const { pathname } = useLocation();
  const online = useOnline();
  const { data: course } = useCourse();

  useEffect(() => {
    if (course) void precacheCourse(course);
  }, [course]);

  useEffect(() => {
    if (!pathname.startsWith('/leccion/') && !pathname.startsWith('/apuntes')) window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <a href="#main" className="sr-only">
        Saltar al contenido
      </a>
      <header className="topbar">
        <div className="container topbar-inner">
          <NavLink to="/" className="brand" aria-label="AprendeAProgramar, inicio">
            <span className="brand-mark">
              <Code2 size={17} strokeWidth={2.4} />
            </span>
            <span className="brand-name">
              Aprende<span>A</span>Programar
            </span>
          </NavLink>
          <nav className="nav" aria-label="Principal">
            <NavLink to="/" end>
              <LayoutDashboard size={16} />
              <span>Inicio</span>
            </NavLink>
            <NavLink to="/temario">
              <BookOpen size={16} />
              <span>Temario</span>
            </NavLink>
            <NavLink to="/apuntes">
              <NotebookText size={16} />
              <span>Apuntes</span>
            </NavLink>
            <NavLink to="/playground">
              <TerminalSquare size={16} />
              <span>Playground</span>
            </NavLink>
            <NavLink to="/progreso">
              <ChartNoAxesColumn size={16} />
              <span>Progreso</span>
            </NavLink>
          </nav>
          <div className="topbar-right">
            <span className="stat-pill streak" title="Racha de días seguidos">
              <Flame size={15} />
              {streak}
              <span className="label">{streak === 1 ? 'día' : 'días'}</span>
            </span>
            <span className="stat-pill xp" title="Experiencia acumulada">
              <Sparkles size={15} />
              {xp} XP
            </span>
            <button
              className="icon-btn"
              onClick={toggle}
              aria-label={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
              title={theme === 'dark' ? 'Tema claro' : 'Tema oscuro'}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </header>
      {!online && (
        <div className="offline-banner" role="status">
          Sin conexión: puedes leer la teoría y los apuntes que ya están guardados. Para ejecutar o corregir código
          necesitas conexión.
        </div>
      )}
      <main id="main">
        <Outlet />
      </main>
      {STATIC && (
        <footer className="static-credit">
          Versión sin servidor: tu código se compila y se ejecuta en tu navegador. Built with{' '}
          <a href="https://cheerpj.com" target="_blank" rel="noreferrer">
            CheerpJ
          </a>
          .
        </footer>
      )}
      <Toasts />
    </>
  );
}
