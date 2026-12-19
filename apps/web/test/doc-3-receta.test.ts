/**
 * doc-3: el diseño de siempre de recetas y órdenes con el motor, el papel de «Reglas y papel» y los Datos de vigencia.
 * Las piezas, la marca de agua y «ANULADA» los prueba la e2e 21 (necesitan el navegador).
 */
import { describe, expect, it } from 'vitest';
import { plantillaDocSchema, type PdfDoc } from '@ecovita/shared';
import { aBloques, aTipTap } from '../src/kit/documento/convertir';
import { PIEZAS_RECETA, alPapel, datosReceta, disenoReceta } from '../src/modulos/docmed/diseno/base';

const DOC = {
  id: 1, numero: 'RX-2026-0001', tipo: 'receta', estado: 'activa', fecha_emision: '2026-12-18', cuerpo: '', diagnostico: 'Ficticio', signos: null, qr: '0'.repeat(32),
  T: { clave: 'receta', label: 'Receta', titulo: 'Receta médica', simbolo: 'Rx', color: '#1e3a8a', ico: 'pill', prefijo: 'RX', texto: '' },
  medicamentos: [{ nombre_medicamento: 'Paracetamol', concentracion: '500 mg', dosis: '1 tableta', frecuencia: 'cada 8 horas', duracion: '3 días' }],
  vig: { dias: 30, vence: '2027-01-17', restantes: 30 },
  paciente: { nombre: 'Paciente Ficticio', edad: 30, sexo: 'F', cedula: '000-0000000-0', pasaporte: '', telefono: '', ars: '', poliza: '' },
  medico: { nombre: 'Médico Ficticio', sexo: 'M', especialidad: 'Medicina general', subespecialidad: '', exequatur: '000', cmd: '', firma: null, sello: null, sello_forma: 'circular' },
  centro: { nombre: 'Centro Ficticio', especialidad: '', direccion: 'Calle 1', telefono: '', whatsapp: '', email: '', rnc: '', logo: null, sello: null, sello_mm: 25 },
  cfg: { formato: 'media', marca_agua: true, marca_alpha: 0.07, firma: true, sello: true, logo: false, firma_w: 45, firma_h: 12, sello_mm: 22, sello_w: 30, sello_h: 18 },
} as unknown as PdfDoc;

describe('doc-3 · hoja de recetas y órdenes', () => {
  it('el diseño de siempre es válido, usa solo piezas de la receta y vuelve igual de TipTap', () => {
    const d = disenoReceta();
    expect(plantillaDocSchema.safeParse(d).success).toBe(true);
    for (const z of ['encabezado', 'cuerpo', 'pie'] as const) expect(aBloques(aTipTap(d[z]))).toEqual(d[z]);
    const usadas = [...JSON.stringify(d).matchAll(/"pieza":"(\w+)"/g)].map((m) => m[1]);
    expect(new Set(usadas)).toEqual(new Set(PIEZAS_RECETA));
  });
  it('el papel lo manda «Reglas y papel» (media carta vertical, con su margen de siempre)', () => {
    const p = alPapel(disenoReceta(), 'media').pagina;
    expect([p.papel, p.orientacion, p.margenes.sup]).toEqual(['media_carta', 'vertical', 9]);
    expect(alPapel(disenoReceta(), 'a5').pagina.papel).toBe('a5');
  });
  it('vigencia como Dato movible, y «Anulada» si se anuló', () => {
    expect(datosReceta(DOC)['documento.vigencia']).toBe('30 días · hasta el 17/01/2027');
    expect(datosReceta(DOC)['documento.vence']).toBe('17/01/2027');
    expect(datosReceta({ ...DOC, estado: 'anulada' })['documento.vigencia']).toBe('Anulada');
  });
});
