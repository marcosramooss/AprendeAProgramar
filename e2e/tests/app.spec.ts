import { expect, type Page, test } from '@playwright/test';

/** Sustituye el contenido del editor de CodeMirror como si el alumno lo pegara. */
async function writeCode(page: Page, code: string) {
  const editor = page.locator('.lesson-practice .cm-content');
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
  await expect(page.getByRole('heading', { name: 'Repaso y copia de seguridad' })).toBeVisible();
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
