/**
 * doc-1 y doc-2 · Motor de documentos por bloques (docs/propuesta-doc2.md). En Certificados › Plantillas, el diseño del
 * certificado se dibuja en vivo y el PDF sale igual a la vista previa, en carta y en media carta (mismo papel, mismas
 * hojas y la misma imagen, comparadas reducidas a gris); en media carta el certificado no cabe y pasa solo a dos hojas.
 * Luego se emite un certificado ficticio con el diseño nuevo: guarda su diseño y sale con él. Datos ficticios.
 */
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { entrar, sesion } from './api';

const MM_PT = 72 / 25.4;

/** La primera imagen JPEG que jsPDF puso en el PDF (la hoja dibujada) y el tamaño de la página en puntos. */
function leerPdf(ruta: string) {
  const b = readFileSync(ruta), paginas = (b.toString('latin1').match(/\/Type \/Page\b(?!s)/g) ?? []).length;
  const caja = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(b.toString('latin1'));
  const ini = b.indexOf(Buffer.from([0xff, 0xd8, 0xff]));
  const fin = b.indexOf(Buffer.from('endstream'), ini);
  return { ancho: Number(caja?.[1]), alto: Number(caja?.[2]), paginas, jpeg: b.subarray(ini, fin).toString('base64') };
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

test('doc-2: el diseño del certificado se ve en vivo y el PDF es igual a la vista previa (carta y media carta, varias hojas)', async ({ page }, info) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await entrar(page);
  await page.goto('/plantillas?pestana=certificados');
  const previa = page.locator('iframe[title="Vista previa del certificado"]');
  await expect(previa).toHaveAttribute('data-listo', '1', { timeout: 30_000 });

  // Arranca del diseño de siempre y lo que se escribe aparece en la vista previa (reemplaza la pieza del título)
  await page.getByRole('button', { name: 'Diseño de siempre' }).click();
  await page.getByRole('button', { name: 'Volver al diseño de siempre' }).click();
  // Al cerrarse la confirmación el foco vuelve a su botón: se espera antes de tocar el editor
  await expect(page.getByRole('button', { name: 'Diseño de siempre' })).toBeFocused();
  await page.locator('.ProseMirror:visible [data-pieza="titulo"]').click();
  await expect(page.locator('.ProseMirror:visible').first()).toBeFocused();
  await page.keyboard.type('Prueba e2e del motor.');
  await expect.poll(async () => (await previa.getAttribute('srcdoc')) ?? '').toContain('Prueba e2e del motor.');
  await expect.poll(async () => (await previa.getAttribute('srcdoc')) ?? '').toContain('doc-sis--signos');
  expect(await previa.getAttribute('srcdoc'), 'el diseño de siempre va sin la tabla de datos del paciente').not.toContain('doc-sis--paciente');
  // doc-2b: el color de las franjas (membrete, títulos de sección, banda) se cambia y vuelve al original
  await page.getByRole('tab', { name: 'Pie' }).click();
  const franjas = page.getByRole('tabpanel', { name: 'Pie' }).getByRole('button', { name: 'Franjas' });
  await franjas.click(); await page.getByRole('menuitem', { name: 'Verde' }).click();
  await expect.poll(async () => (await previa.getAttribute('srcdoc')) ?? '').toContain('--fr-linea:#16a34a');
  await franjas.click(); await page.getByRole('menuitem', { name: 'Original' }).click();
  await expect.poll(async () => (await previa.getAttribute('srcdoc')) ?? '').not.toContain('--fr-linea:#');
  // La zona decide si se repite: la firma pasa del pie al final del cuerpo (solo la última hoja) con un toque
  await expect(page.getByRole('tabpanel', { name: 'Pie' }).getByText('Se repite abajo en cada hoja.')).toBeVisible();
  await page.getByRole('tabpanel', { name: 'Pie' }).locator('[data-pieza="firmas"]').click();
  await page.getByRole('button', { name: 'Pasar al final del cuerpo (solo la última hoja)' }).click();
  await expect.poll(async () => /<main class="doc-cuerpo">[^]*doc-sis--firmas[^]*<\/main>/.test((await previa.getAttribute('srcdoc')) ?? '')).toBe(true);
  await page.getByRole('tab', { name: 'Cuerpo' }).click();
  await expect(page.getByRole('tabpanel', { name: 'Cuerpo' }).locator('[data-pieza="firmas"]')).toBeVisible();
  // De vuelta al diseño de siempre: al cambiar de papel pasa al de media carta (firmas, sello y pie en cada hoja)
  await page.getByRole('button', { name: 'Diseño de siempre' }).click();
  await page.getByRole('button', { name: 'Volver al diseño de siempre' }).click();

  for (const [papel, mm] of [['Carta', [216, 279]], ['Media carta', [216, 140]]] as const) {
    await page.getByRole('radio', { name: papel, exact: true }).click();
    await expect.poll(async () => (await previa.getAttribute('srcdoc')) ?? '').toContain(`width:${mm[0]}mm;height:${mm[1]}mm`);
    await expect(previa).toHaveAttribute('data-listo', '1');
    await page.waitForTimeout(1200); // la paginación medida y las imágenes incrustadas
    const hojas = Number(await previa.getAttribute('data-hojas'));
    if (papel === 'Media carta') expect(hojas, 'en media carta el certificado pasa solo a otra hoja').toBeGreaterThan(1);
    // La vista previa deja 6 mm de margen gris alrededor de cada hoja: se compara la primera
    const vista = (await previa.screenshot()).toString('base64'), totalAlto = (mm[1] + 6) * hojas + 6;
    const recorte: [number, number, number, number] = [6 / (mm[0] + 12), 6 / totalAlto, mm[0] / (mm[0] + 12), mm[1] / totalAlto];
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Descargar PDF' }).click()]);
    const ruta = info.outputPath(`doc2-${mm[1]}.pdf`);
    await dl.saveAs(ruta);
    const pdf = leerPdf(ruta);
    expect(Math.abs(pdf.ancho - mm[0] * MM_PT)).toBeLessThan(1);
    expect(Math.abs(pdf.alto - mm[1] * MM_PT)).toBeLessThan(1);
    expect(pdf.paginas, `${papel}: el PDF tiene las mismas hojas que la vista previa`).toBe(hojas);
    const [png, jpg] = [`data:image/png;base64,${vista}`, `data:image/jpeg;base64,${pdf.jpeg}`];
    const igual = await parecido(page, png, jpg, recorte);
    expect(igual.filas, `${papel}: las líneas de la vista previa y del PDF no coinciden`).toBeGreaterThan(0.85);
    expect(igual.cols, `${papel}: las columnas de la vista previa y del PDF no coinciden`).toBeGreaterThan(0.85);
    // Control: la misma hoja puesta al revés ya no se parece (la comparación sí detecta un documento distinto)
    expect((await parecido(page, png, jpg, recorte, true)).filas).toBeLessThan(0.3);
  }
});

test('doc-2: un certificado emitido con «Usar el diseño nuevo» guarda su diseño y sale con él en varias hojas', async ({ page, request }) => {
  const s = await sesion(request);
  const sis = (pieza: string) => ({ tipo: 'sistema', pieza });
  const diseno = {
    pagina: { papel: 'media_carta', orientacion: 'horizontal', margenes: { sup: 8, inf: 8, izq: 12, der: 12 }, altoEncabezado: 0, altoPie: 0, letra: 'sistema', tamano: 10,
      interlineado: 1.7, colorTexto: '#1e293b', colorTitulos: '#1e3a8a', marco: 'ninguno' },
    encabezado: [], cuerpo: [...['membrete', 'titulo', 'texto', 'legal', 'paciente', 'signos'].map(sis), { tipo: 'columnas', anchos: [74, 26], columnas: [[sis('firmas')], [sis('qr')]] }],
    pie: [sis('banda')],
  };
  const g = await s.enviar('documentos/guardar', { tipo: 'certificado', idioma: 'es', nombre: 'Certificado e2e', contenido: diseno });
  await s.enviar('documentos/publicar', { id: g.plantilla.id });
  await s.enviar('certificados/diseno', { activo: true });
  try {
    const largo = Array.from({ length: 14 }, (_, k) => `Línea ${k + 1} de un texto largo y ficticio para la prueba e2e.`).join('\n');
    const c = await s.enviar('certificados/crear', { paciente_id: 1, tipo_certificado: 'buena_salud', idioma_certificado: 'es', medico_ref_id: 9001, texto_personalizado: largo });
    const d = await s.leer(`certificados/pdf?id=${c.cert_id}`);
    expect(d.diseno?.pagina?.papel, 'el certificado guardó el diseño con el que salió').toBe('media_carta');
    await entrar(page);
    await page.goto(`/certificados/${c.cert_id}?pdf=1`);
    await expect(page.locator('.doc-cuerpo').first()).toBeVisible({ timeout: 30_000 });
    expect(await page.locator('.hoja').count(), 'el texto largo sigue en otra hoja').toBeGreaterThan(1);
    await expect(page.locator('body')).toContainText('Línea 14 de un texto largo');
    await expect(page.locator('.hoja').last().locator('.doc-pie')).toContainText(/Certificado/i);
    await expect(page.locator('.hoja').last().locator('.doc-sis--firmas')).toBeVisible();
  } finally {
    await s.enviar('certificados/diseno', { activo: false });
  }
});
