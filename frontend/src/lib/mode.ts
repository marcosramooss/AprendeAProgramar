/**
 * Versión sin servidor (GitHub Pages): el temario se lee de ficheros JSON y el código
 * se compila y ejecuta en el navegador con CheerpJ. Se activa al compilar con
 * VITE_STATIC=true.
 */
export const STATIC = import.meta.env.VITE_STATIC === 'true';

/** Ruta base donde se publica la web (por ejemplo "/AprendeAProgramar/" en GitHub Pages). */
export const BASE = import.meta.env.BASE_URL;
