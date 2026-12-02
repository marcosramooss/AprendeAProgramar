import { expect, type Page, test } from '@playwright/test';

async function writeCode(page: Page, code: string) {
  const editor = page.locator('.cm-content').first();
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

test('sin servidor: el temario carga y los ejercicios se corrigen en el navegador', async ({ page }) => {
  await page.goto('#/leccion/hola-mundo');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('Built with')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Paso a paso' })).toHaveCount(0);

  await writeCode(page, program('System.out.println("¡hola, mundo!");'));
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByText('Todavía no')).toBeVisible();
  await expect(page.locator('.comparison-summary')).toContainText('mayúsculas');

  await writeCode(page, program('System.out.println("¡Hola, mundo!");'));
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByText('¡Ejercicio superado!')).toBeVisible();
});

test('sin servidor: el playground lee la entrada y avisa de los bucles infinitos', async ({ page }) => {
  await page.goto('#/playground');
  await writeCode(
    page,
    `import java.util.Scanner;
public class Main {
public static void main(String[] args) {
Scanner sc = new Scanner(System.in);
int n = sc.nextInt();
System.out.println("Doble: " + (n * 2));
}
}
`,
  );
  await page.getByPlaceholder('Datos para readLine()').fill('21');
  await page.getByRole('button', { name: 'Ejecutar' }).click();
  await expect(page.locator('.terminal')).toContainText('Doble: 42');

  await writeCode(page, 'public class Main {\npublic static void main(String[] args) {\nwhile (true) { }\n}\n}\n');
  await page.getByRole('button', { name: 'Ejecutar' }).click();
  await expect(page.getByText('Tiempo excedido')).toBeVisible();
});

test('sin servidor: instalable y con las lecciones disponibles sin conexión', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(async () => {
    const cache = await caches.open('aap-data-v1');
    return (await cache.keys()).length > 50;
  });
  await context.setOffline(true);
  await page.goto('#/leccion/while-do-while');
  await page.reload();
  await expect(page.locator('.offline-banner')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await context.setOffline(false);
});

test('sin servidor: si la red bloquea CheerpJ, lo explica en vez de un error genérico', async ({ page }) => {
  await page.route('https://cjrtnc.leaningtech.com/**', (route) => route.abort('failed'));
  await page.goto('#/playground');
  await page.getByRole('button', { name: 'Ejecutar' }).click();
  await expect(page.locator('.callout.error')).toContainText('tu red está bloqueando el servidor de CheerpJ');
});
