/**
 * doc-4b: el diseño de siempre de los documentos médico-legales con el motor de bloques. Repartir el texto (listas y
 * tablas) en hojas necesita el navegador: lo prueba la e2e 23.
 */
import { describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/api', () => ({ api: vi.fn() }));
vi.mock('@/lib/archivos', () => ({ urlArchivo: (r: string) => r || null }));
vi.mock('@/lib/logoDoc', () => ({ membreteLogo: () => '' }));
import { PIEZAS_SISTEMA, plantillaDocSchema, type PdfDl } from '@ecovita/shared';
import { aBloques, aTipTap } from '../src/kit/documento/convertir';
import { PIEZAS_LEGAL, disenoLegal } from '../src/modulos/medicolegal/pdf/diseno';
import { PIEZAS_DL, hojaDl, piezasDl } from '../src/modulos/medicolegal/pdf/hoja';

const DOC = {
  id: 1, codigo: 'DL-PRUEBA', huella: 'H', hash: 'a'.repeat(64), verificar_url: 'https://ejemplo.invalid/v', estado: 'firmado', tipo_doc: 'Prueba', descripcion: '',
  fecha: '2026-01-15 10:30:00', snapshot: '<p>Texto ficticio.</p>', procedimiento: '', ip: '127.0.0.1', modo_firma: 'pad', lectura_seg: 10,
  paciente: { nombre: 'Paciente Ficticio', cedula: '000-0000000-0', edad: 30, sexo: 'F', fnac: '1996-01-01' }, firmado_como: 'Paciente Ficticio', firma_pac: '',
  firmante: { tipo: 'paciente', nombre: '', cedula: '', parentesco: '' }, testigo: null, puntos_ok: [], medico: null, revocado: null, anulado_motivo: '',
  clinica: { nombre: 'Clínica Ficticia', comercial: '', eslogan: '', direccion: '', telefono: '', whatsapp: '', rnc: '', email: '', web: '', logo: '',
    director: { nombre: '', cargo: '', cmd: '', firma: null }, sello: { mostrar: false, mm: 40, ruta: null } },
  cfg: { color: '#0891b2', papel: 'Letter', qr: false, huella: true, ip: true, lectura: true, testigo: 'opcional', pie: '' },
} satisfies PdfDl;

describe('doc-4b · hoja de los documentos médico-legales', () => {
  it('el diseño de siempre es válido y vuelve igual de TipTap', () => {
    const d = disenoLegal();
    expect(plantillaDocSchema.safeParse(d).success).toBe(true);
    for (const z of ['encabezado', 'cuerpo', 'pie'] as const) expect(aBloques(aTipTap(d[z]))).toEqual(d[z]);
  });
  it('usa todas sus piezas en el orden de la hoja de siempre, y solo piezas conocidas', () => {
    const d = disenoLegal();
    expect(d.cuerpo).toEqual(PIEZAS_DL.map((pieza) => ({ tipo: 'sistema', pieza })));
    expect(d.pie).toEqual([{ tipo: 'sistema', pieza: 'pie' }]);
    expect(d.encabezado).toEqual([]);
    for (const p of PIEZAS_LEGAL) expect(PIEZAS_SISTEMA[p]).toBeTruthy();
  });
  it('la hoja de siempre es la suma de sus piezas, en orden', () => {
    const { partes } = piezasDl(DOC), h = hojaDl(DOC);
    let desde = 0;
    for (const k of PIEZAS_DL) { const i = h.indexOf(partes[k], desde); expect(i, k).toBeGreaterThanOrEqual(desde); desde = i + partes[k].length; }
  });
  it('anulado y revocado llevan su marca de agua', () => {
    expect(piezasDl({ ...DOC, estado: 'anulado' }).marca).toBe('ANULADO');
    expect(piezasDl({ ...DOC, estado: 'revocado' }).marca).toBe('REVOCADO');
    expect(piezasDl(DOC).marca).toBe('');
  });
});
