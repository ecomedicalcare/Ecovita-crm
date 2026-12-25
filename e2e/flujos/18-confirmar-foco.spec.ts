import { expect, test } from '@playwright/test';
import { entrar } from './api';

test('confirmar no le quita el foco a un campo elegido mientras se cierra', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await entrar(page);
  await page.goto('/plantillas?pestana=certificados');
  await expect(page.locator('iframe[title="Vista previa del certificado"]')).toHaveAttribute('data-listo', '1', { timeout: 30_000 });
  await page.getByRole('button', { name: 'Diseño de siempre' }).click();
  await page.getByRole('button', { name: 'Volver al diseño de siempre' }).click();
  // En cuanto la ventana se va y el foco vuelve al botón, el usuario pasa al editor (lo que hizo la prueba en el CI)
  await page.evaluate(() => new Promise<void>((ok) => {
    const ver = () => {
      if ((document.activeElement as HTMLElement | null)?.textContent?.includes('Diseño de siempre')) {
        [...document.querySelectorAll<HTMLElement>('.ProseMirror')].find((x) => x.offsetParent)?.focus(); ok();
      } else requestAnimationFrame(ver);
    };
    ver();
  }));
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => document.activeElement?.classList.contains('ProseMirror'))).toBe(true);
});
