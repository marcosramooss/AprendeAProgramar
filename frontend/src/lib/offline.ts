import { useEffect, useState } from 'react';
import type { CourseOverview } from '../api/types';
import { BASE, STATIC } from './mode';

/** Registra el service worker (solo en la web compilada): app instalable y lectura sin conexión. */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${BASE}sw.js`, { scope: BASE }).catch(() => {
      // sin service worker la web funciona igual, solo que no sin conexión
    });
  });
}

let precached = false;

/**
 * Pide al service worker que guarde todo el temario (lecciones y apuntes) y los ficheros de la
 * web ya cargados, para poder leerlo después sin conexión. Se hace una vez por visita.
 */
export async function precacheCourse(course: CourseOverview) {
  if (precached || !('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  precached = true;
  try {
    const reg = await navigator.serviceWorker.ready;
    const api = (path: string) => (STATIC ? `${BASE}api/${path}.json` : `/api/${path}`);
    const lessons = course.modules.flatMap((m) => m.lessons.map((l) => api(`lessons/${encodeURIComponent(l.id)}`)));
    const assets = performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .filter((u) => u.includes(`${BASE}assets/`));
    reg.active?.postMessage({ type: 'precache', urls: [api('course'), api('notes'), ...lessons, ...assets] });
  } catch {
    precached = false;
  }
}

/** Si el navegador tiene conexión, actualizado en vivo. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}
