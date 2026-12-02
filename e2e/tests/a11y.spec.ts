import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/** Páginas principales: deben cumplir WCAG 2.1 nivel AA en tema claro y oscuro. */
const PAGES = [
  ['inicio', '/'],
  ['temario', '/temario'],
  ['lección', '/leccion/while-do-while'],
  ['apuntes', '/apuntes'],
  ['playground', '/playground'],
  ['progreso', '/progreso'],
];

for (const theme of ['light', 'dark'] as const) {
  for (const [name, url] of PAGES) {
    test(`accesibilidad (${theme}): ${name}`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('aap-theme', t), theme);
      await page.goto(url);
      await expect(page.locator('main')).toBeVisible();
      await page.waitForLoadState('networkidle');
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const report = results.violations.map(
        (v) => `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join('\n  ')}`,
      );
      expect(report, report.join('\n')).toEqual([]);
    });
  }
}
