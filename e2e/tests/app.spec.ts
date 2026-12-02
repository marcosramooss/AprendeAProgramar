import { expect, type Page, test } from '@playwright/test';

/** Sustituye el contenido del editor de CodeMirror como si el alumno lo pegara. */
async function writeCode(page: Page, code: string) {
  const editor = page.locator('.lesson-practice .cm-content, .pg-editor .cm-content').first();
  await editor.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.evaluate((text) => document.execCommand('insertText', false, text), code);
}

const program = (body: string) => `package PrimerosPasos;

public class Ejercicio1 {
public static void main(String[] args) {
${body}
}
}
`;

test('resolver un ejercicio: comparación de la salida, esquema y corrección', async ({ page }) => {
  await page.goto('/leccion/hola-mundo');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  // Una salida casi correcta: la comparación señala la línea y el motivo.
  await writeCode(page, program('System.out.println("¡hola, mundo!");'));
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByText('Todavía no')).toBeVisible();
  await expect(page.locator('.comparison-summary')).toContainText('mayúsculas');
  await expect(page.locator('.comparison-table')).toContainText('Distinta');

  // Ayuda por niveles: tras las pistas aparece el esquema de la solución.
  const otherHint = page.getByRole('button', { name: /pista/ });
  while (await otherHint.isVisible()) await otherHint.click();
  await page.getByRole('button', { name: 'Ver el esquema' }).click();
  await expect(page.locator('.solution.outline')).toContainText('public static void main');

  // La versión correcta supera todas las pruebas.
  await writeCode(page, program('System.out.println("¡Hola, mundo!");'));
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByText('¡Ejercicio superado!')).toBeVisible();

  // La página de progreso lo cuenta como resuelto.
  await page.goto('/progreso');
  await expect(page.getByRole('heading', { name: 'Tu progreso' })).toBeVisible();
  await expect(page.getByText(/1 ejercicios resueltos/)).toBeVisible();
});

test('modo examen: reloj, sin ayudas y nota al terminar', async ({ page }) => {
  await page.goto('/leccion/hola-mundo');
  await page.getByRole('button', { name: 'Modo examen' }).click();
  await page.getByRole('radio', { name: '30 min' }).click();
  await page.getByRole('button', { name: 'Empezar' }).click();

  await expect(page.locator('.exam-bar')).toContainText('Modo examen');
  await expect(page.getByLabel('Tiempo restante')).toContainText(/\d\d:\d\d/);
  await expect(page.getByText('Modo examen: sin pistas, esquema ni solución.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ver solución' })).toHaveCount(0);

  await writeCode(page, program('System.out.println("¡Hola, mundo!");'));
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.locator('.exam-bar')).toContainText('1/2 superados');

  await page.getByRole('button', { name: 'Terminar' }).click();
  await expect(page.locator('.exam-result')).toContainText('Nota: 5 / 10');

  await page.goto('/progreso');
  await expect(page.locator('.exam-table')).toContainText('1/2');
});

test('copia de seguridad: exportar el progreso descarga un JSON', async ({ page }) => {
  await page.goto('/progreso');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar progreso' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^aprendeaprogramar-progreso-.*\.json$/);
});

test('paso a paso: avanza línea a línea mostrando las variables', async ({ page }) => {
  await page.goto('/playground');
  await writeCode(
    page,
    `public class Main {
public static void main(String[] args) {
int[] v = {3, 1, 2};
int suma = 0;
for (int i = 0; i < v.length; i++) {
suma += v[i];
}
System.out.println("Suma: " + suma);
}
}
`,
  );
  // Espera a que el estado del editor recoja el código antes de pedir la traza.
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Paso a paso' }).click();
  await expect(page.locator('.step-count')).toContainText('Paso 1 de');
  await expect(page.locator('.cm-trace-line')).toHaveCount(1);

  await page.getByRole('button', { name: 'Último paso' }).click();
  await expect(page.locator('.var-row', { hasText: 'suma' })).toContainText('6');
  await expect(page.locator('.var-cells')).toContainText('3');
  await page.getByRole('button', { name: 'Paso anterior' }).click();
  await expect(page.locator('.step-output')).toBeVisible();
});

test('app instalable: se puede leer una lección sin conexión', async ({ page, context }) => {
  const manifest = await page.request.get('/manifest.webmanifest');
  expect(manifest.ok()).toBeTruthy();
  expect((await manifest.json()).short_name).toBe('AprendeAProgramar');

  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  // Segunda visita ya controlada por el service worker: guarda el temario completo.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await page.waitForFunction(async () => {
    const cache = await caches.open('aap-data-v1');
    return (await cache.keys()).length > 50;
  });

  await context.setOffline(true);
  await page.goto('/leccion/while-do-while');
  await expect(page.locator('.offline-banner')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await context.setOffline(false);
});

test('reto del día y estadísticas', async ({ page }) => {
  await page.goto('/');
  const reto = page.locator('.daily-card');
  await expect(reto).toContainText('Reto del día');
  await reto.getByRole('link', { name: 'Aceptar el reto' }).click();
  await expect(page).toHaveURL(/\/leccion\/.+\?ej=/);

  await page.goto('/progreso');
  await expect(page.getByRole('heading', { name: 'Estadísticas' })).toBeVisible();
  await expect(page.locator('.bar-col')).toHaveCount(8);
  await expect(page.locator('.module-bars li').first()).toBeVisible();
  await expect(page.locator('.heatmap-col')).toHaveCount(12);
});
