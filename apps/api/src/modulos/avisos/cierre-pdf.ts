import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { Cierre } from './cierre';
import { alertasCierre, rd, seccionesCierre, tituloCierre } from './cierre-html';

/**
 * El cierre del día en PDF (carta), adjunto al correo: lo mismo que el correo, para imprimir o archivar. Letra Helvetica
 * del propio PDF (sin descargar fuentes); lo que no entra en su juego de letras (emojis) se quita.
 */
const ANCHO = 612, ALTO = 792, M = 48;
const limpio = (t: string) => t.replace(/[^\x20-\x7E\xA0-\xFF–—•…“”‘’]/g, '').trim();

export async function pdfCierre(c: Cierre, clinica: string): Promise<Buffer> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Cierre ${c.desde}${c.desde !== c.hasta ? ` a ${c.hasta}` : ''}`);
  const f = await doc.embedFont(StandardFonts.Helvetica), fb = await doc.embedFont(StandardFonts.HelveticaBold);
  let pag: PDFPage = doc.addPage([ANCHO, ALTO]), y = ALTO - M;
  const gris = rgb(0.39, 0.45, 0.55), negro = rgb(0.06, 0.09, 0.16), linea = rgb(0.89, 0.91, 0.94);
  const espacio = (h: number) => { if (y - h < M) { pag = doc.addPage([ANCHO, ALTO]); y = ALTO - M; } };
  const texto = (t: string, x: number, tam: number, fuente: PDFFont = f, color = negro) => pag.drawText(limpio(t), { x, y, size: tam, font: fuente, color });
  const derecha = (t: string, tam: number, fuente: PDFFont = f) => texto(t, ANCHO - M - fuente.widthOfTextAtSize(limpio(t), tam), tam, fuente);
  const cortar = (t: string, ancho: number, tam: number) => {
    let s = limpio(t);
    while (s.length > 3 && f.widthOfTextAtSize(s, tam) > ancho) s = `${s.slice(0, -2)}…`.replace(/……$/, '…');
    return s;
  };

  texto(`${clinica} · ${c.desde !== c.hasta ? 'resumen de la semana' : 'cierre del día'}`, M, 10, f, gris); y -= 22;
  texto(tituloCierre(c), M, 16, fb); y -= 26;
  texto(`${rd(c.total)} en ${c.cobros} ${c.cobros === 1 ? 'cobro' : 'cobros'}`, M, 14, fb); y -= 24;
  if (!c.cobros) { texto('No hubo cobros.', M, 10); y -= 18; }
  const alertas = alertasCierre(c);
  if (alertas.length) {
    espacio(18 + alertas.length * 14);
    texto('Para revisar', M, 11, fb, rgb(0.86, 0.15, 0.15)); y -= 16;
    for (const a of alertas) { espacio(14); texto(`• ${cortar(a, ANCHO - 2 * M - 12, 10)}`, M + 6, 10); y -= 14; }
    y -= 6;
  }
  for (const s of seccionesCierre(c)) {
    espacio(34);
    texto(s.titulo, M, 11, fb); y -= 16;
    for (const [a, b] of s.filas) {
      espacio(16);
      texto(cortar(a, ANCHO - 2 * M - 140, 10), M, 10);
      derecha(b, 10);
      pag.drawLine({ start: { x: M, y: y - 4 }, end: { x: ANCHO - M, y: y - 4 }, thickness: 0.5, color: linea });
      y -= 16;
    }
    y -= 8;
  }
  espacio(20);
  texto('El cierre informa: los turnos de caja se cierran contando el efectivo. Detalle en Ecognia › En vivo.', M, 8, f, gris);
  return Buffer.from(await doc.save());
}
