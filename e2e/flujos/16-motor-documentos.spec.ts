/**
 * doc-1 · Motor de documentos por bloques (docs/propuesta-doc1.md): en «Plantillas › Editor nuevo · prueba» (solo el
 * superadmin) lo que se escribe aparece en la vista previa, y el PDF sale igual a la vista previa, en carta y en media
 * carta: mismo tamaño de papel y la misma imagen (se comparan las dos reducidas a gris). Datos ficticios.
 */
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { entrar } from './api';

const MM_PT = 72 / 25.4;

/** La primera imagen JPEG que jsPDF puso en el PDF (la hoja dibujada) y el tamaño de la página en puntos. */
function leerPdf(ruta: string) {
  const b = readFileSync(ruta);
  const caja = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(b.toString('latin1'));
  const ini = b.indexOf(Buffer.from([0xff, 0xd8, 0xff]));
  const fin = b.indexOf(Buffer.from('endstream'), ini);
  return { ancho: Number(caja?.[1]), alto: Number(caja?.[2]), jpeg: b.subarray(ini, fin).toString('base64') };
}

/**
 * Parecido (−1 a 1) entre dos imágenes: correlación de la tinta por filas y por columnas, reducidas a 216 px de ancho (1 px por mm en carta) en
 * gris. Mide que cada línea y cada bloque estén en el mismo sitio; una hoja en blanco o con otro orden da un valor bajo.
 * De la primera se toma solo `r` (fracciones x, y, ancho, alto: la hoja sin el margen gris de la vista previa).
 */
async function parecido(page: Page, a: string, b: string, r: readonly [number, number, number, number], invertir = false) {
  return page.evaluate(async ([x, y, r, invertir]) => {
    const tinta = async (src: string, [rx, ry, rw, rh]: readonly number[], volteo: boolean) => {
      const im = new Image(); im.src = src; await im.decode();
      const sw = im.width * rw!, sh = im.height * rh!;
      const w = 216, h = Math.round((sh * w) / sw);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d')!;
      if (volteo) { g.translate(0, h); g.scale(1, -1); }
      g.drawImage(im, im.width * rx!, im.height * ry!, sw, sh, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data;
      const filas = new Array<number>(h).fill(0), cols = new Array<number>(w).fill(0);
      for (let i = 0; i < w * h; i++) { const t = 255 - (d[i * 4]! + d[i * 4 + 1]! + d[i * 4 + 2]!) / 3; filas[Math.floor(i / w)]! += t; cols[i % w]! += t; }
      return { filas, cols };
    };
    const corr = (p: number[], q: number[]) => {
      const n = Math.min(p.length, q.length), mp = p.slice(0, n).reduce((s, v) => s + v, 0) / n, mq = q.slice(0, n).reduce((s, v) => s + v, 0) / n;
      let num = 0, dp = 0, dq = 0;
      for (let i = 0; i < n; i++) { num += (p[i]! - mp) * (q[i]! - mq); dp += (p[i]! - mp) ** 2; dq += (q[i]! - mq) ** 2; }
      return dp && dq ? num / Math.sqrt(dp * dq) : 0;
    };
    const [p, q] = [await tinta(x, r, false), await tinta(y, [0, 0, 1, 1], invertir)];
    return { filas: corr(p.filas, q.filas), cols: corr(p.cols, q.cols) };
  }, [a, b, r, invertir] as const);
}

test('doc-1: el editor nuevo dibuja en vivo y el PDF es igual a la vista previa (carta y media carta)', async ({ page }, info) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await entrar(page);
  await page.goto('/plantillas?pestana=editor');
  await expect(page.getByRole('tab', { name: /Editor nuevo/ })).toHaveAttribute('aria-selected', 'true');
  const previa = page.locator('iframe[title="Vista previa del certificado"]');
  await expect(previa).toBeVisible({ timeout: 20_000 });

  // Lo que se escribe aparece en la vista previa
  await page.getByRole('button', { name: 'Volver al ejemplo' }).click();
  const confirmar = page.getByRole('button', { name: 'Volver al ejemplo' }).last();
  if (await confirmar.isVisible()) await confirmar.click();
  // Al final del último párrafo del cuerpo (no sobre un bloque, que quedaría seleccionado)
  await page.locator('.ProseMirror:visible p').last().click();
  await page.keyboard.press('End');
  await page.keyboard.type(' Prueba e2e del motor.');
  await expect.poll(async () => (await previa.getAttribute('srcdoc')) ?? '').toContain('Prueba e2e del motor.');

  for (const [papel, mm] of [['Carta', [216, 279]], ['Media carta', [216, 140]]] as const) {
    await page.getByRole('radio', { name: papel, exact: true }).click();
    await expect.poll(async () => (await previa.getAttribute('srcdoc')) ?? '').toContain(`width:${mm[0]}mm;height:${mm[1]}mm`);
    await page.waitForTimeout(400);
    // La vista previa deja 6 mm de margen gris alrededor de la hoja
    const vista = (await previa.screenshot()).toString('base64');
    const recorte: [number, number, number, number] = [6 / (mm[0] + 12), 6 / (mm[1] + 12), mm[0] / (mm[0] + 12), mm[1] / (mm[1] + 12)];
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Descargar PDF' }).click()]);
    const ruta = info.outputPath(`doc1-${mm[1]}.pdf`);
    await dl.saveAs(ruta);
    const pdf = leerPdf(ruta);
    expect(Math.abs(pdf.ancho - mm[0] * MM_PT)).toBeLessThan(1);
    expect(Math.abs(pdf.alto - mm[1] * MM_PT)).toBeLessThan(1);
    const [png, jpg] = [`data:image/png;base64,${vista}`, `data:image/jpeg;base64,${pdf.jpeg}`];
    const igual = await parecido(page, png, jpg, recorte);
    expect(igual.filas, `${papel}: las líneas de la vista previa y del PDF no coinciden`).toBeGreaterThan(0.85);
    expect(igual.cols, `${papel}: las columnas de la vista previa y del PDF no coinciden`).toBeGreaterThan(0.85);
    // Control: la misma hoja puesta al revés ya no se parece (la comparación sí detecta un documento distinto)
    expect((await parecido(page, png, jpg, recorte, true)).filas).toBeLessThan(0.3);
  }
});
