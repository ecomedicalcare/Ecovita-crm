/** twm-docmed-emitir · lo que se revisa antes de guardar en las ventanas de Receta y Certificado. Datos FICTICIOS. */
import { describe, expect, it, vi } from 'vitest';
import type { OpcionesCert } from '@ecovita/shared';

vi.mock('@/lib/api', () => ({ api: vi.fn(), ErrorApi: class extends Error {} }));
const c = await import('../src/modulos/certificados/modal/estado');
const rep = await import('../src/modulos/certificados/modal/reposo');
const r = await import('../src/modulos/docmed/emitir/estado');
const op = { vigDefecto: 90, medicoPropio: { id: 9001 }, plantillas: {} } as unknown as OpcionesCert;
const pac = { id: 1, sexo: 'F' } as never;
const f = (x: Partial<ReturnType<typeof c.nuevo>> = {}) => ({ ...c.nuevo(op), pac, ...x });

describe('certificado: lo que falta o no vale', () => {
  it('pide paciente y médico, y al editar no revisa el paciente', () => {
    expect(c.erroresCert(f(), false, op.plantillas)).toEqual({});
    expect(Object.keys(c.erroresCert(f({ pac: null, med: null }), false, op.plantillas))).toEqual(['pac', 'med']);
    expect(Object.keys(c.erroresCert(f({ pac: null }), true, op.plantillas))).toEqual([]);
  });
  it('el co-firmante existe y es otro médico', () => {
    expect(c.erroresCert(f({ cofirma: true }), false, op.plantillas).cofirmante).toMatch(/Elige/);
    expect(c.erroresCert(f({ cofirma: true, cofirmante: 9001 }), false, op.plantillas).cofirmante).toMatch(/otro médico/);
    expect(c.erroresCert(f({ cofirma: true, cofirmante: 9002 }), false, op.plantillas)).toEqual({});
  });
  it('los signos solo cuentan si van en el PDF, y vacío vale', () => {
    expect(c.erroresCert(f({ ta_s: '500' }), false, op.plantillas)).toEqual({});
    expect(c.erroresCert(f({ svIncluir: true, ta_s: '500', fc: '20' }), false, op.plantillas)).toEqual({ ta_s: 'Debe estar entre 40 y 300.' });
    expect(c.erroresCert(f({ antroIncluir: true, talla: '1.65', peso: '' }), false, op.plantillas)).toEqual({ talla: 'Debe estar entre 30 y 250.' });
  });
  it('la vigencia propia va de 1 a 3650 días', () => {
    for (const v of ['', '0', '3651']) expect(c.vigenciaMala(f({ vig: 'custom', vigCustom: v }))).toBe(true);
    for (const v of ['1', '3650']) expect(c.vigenciaMala(f({ vig: 'custom', vigCustom: v }))).toBe(false);
    expect(c.vigenciaMala(f({ vig: '60', vigCustom: '' }))).toBe(false);
  });
  it('«No apto» no sale con el texto que dice «apto»', () => {
    const v = f({ tipo: 'viaje', aptoViaje: false });
    const generico = { ...v, cuerpo: c.plantillaDe(v, op.plantillas) };
    expect(c.erroresCert(generico, false, op.plantillas).cuerpo).toMatch(/No apto/);
    expect(c.erroresCert({ ...generico, aptoViaje: true }, false, op.plantillas)).toEqual({});
    expect(c.erroresCert({ ...generico, cuerpo: 'No puede volar por ahora.' }, false, op.plantillas)).toEqual({});
  });
  it('«No apto» tampoco se salta agregando algo, y sí deja negarlo', () => {
    const con = (cuerpo: string) => c.erroresCert(f({ tipo: 'viaje', aptoViaje: false, cuerpo }), false, op.plantillas).cuerpo;
    expect(con('Se encuentra apto para viajar en buenas condiciones. Buen viaje.')).toMatch(/No apto/);
    expect(con('No está apto para viajar en avión por ahora.')).toBeUndefined();
    expect(con('')).toBe('Escribe por qué no puede viajar.');
  });
  it('el reposo no sale con corchetes ni con más de 365 días, y al quitarlo no se envía', () => {
    const v = f({ tipo: 'laboral', incap: true, diasRep: '400', fi: '2026-12-30', dx: 'Ficticio', cuerpo: 'Reposo por [DIAGNÓSTICO] desde [FECHA_INICIO].' });
    const e = c.erroresCert(v, false, op.plantillas);
    expect(e.cuerpo).toBe('Falta completar en el texto: [DIAGNÓSTICO], [FECHA_INICIO].');
    expect(e.diasRep).toBeTruthy();
    expect(c.cuerpoPeticion({ ...v, incap: false }, 'x')).toMatchObject({ diagnostico: '', fecha_inicio: '', reposo_dias: '' });
  });
  it('los datos del reposo pasan solos al texto y lo escrito a mano se respeta', () => {
    const bd = op.plantillas;
    let v = c.conPlantilla(f({ tipo: 'laboral', incap: true }), bd);
    expect(v.cuerpo).toContain('desde el día [FECHA_INICIO] hasta el día [FECHA_FIN], por diagnóstico de [DIAGNÓSTICO].');
    // Letra por letra, como al teclear
    for (const dx of ['d', 'de', 'des', 'Lumbalgia.']) v = rep.cambiar(v, { dx });
    v = rep.cambiar(v, { fi: '2026-12-30', diasRep: '3', ff: '2027-01-01' });
    expect(v.cuerpo).toContain('desde el día 30/12/2026 hasta el día 01/01/2027, por diagnóstico de Lumbalgia.\n');
    expect(c.erroresCert(v, false, bd)).toEqual({});
    expect(c.esGenerico(v, bd)).toBe(true);
    // Un solo día: las dos fechas son iguales y cada una cambia en su lugar
    v = rep.cambiar(v, { diasRep: '1', ff: '2026-12-30' });
    expect(rep.cambiar(v, { ff: '2026-12-31' }).cuerpo).toContain('desde el día 30/12/2026 hasta el día 31/12/2026');
    // Escribe alrededor: el dato se sigue llenando. Corrige el dato: queda como lo escribió
    v = rep.cambiar(v, { cuerpo: `Nota a mano. ${v.cuerpo}` });
    expect(rep.cambiar(v, { dx: 'Ciática' }).cuerpo).toMatch(/^Nota a mano\. .*diagnóstico de Ciática\./s);
    v = rep.cambiar(v, { cuerpo: v.cuerpo.replace('Lumbalgia', 'Lumbalgia aguda') });
    expect(rep.cambiar(v, { dx: 'Ciática' }).cuerpo).toContain('Ciática aguda');
    expect(c.esGenerico(v, bd)).toBe(false);
    // Lo corregido a mano que ya no coincide con el campo se avisa antes de firmar
    expect(rep.diferencias(v)).toEqual([]);
    const aMano = rep.cambiar(rep.cambiar(v, { cuerpo: v.cuerpo.replace('Lumbalgia', 'Dolor') }), { dx: 'Ciática' });
    expect(rep.diferencias(aMano)).toEqual(['El texto no dice «Ciática».']);
    // Vacío otra vez: vuelve la marca y no deja emitir
    expect(c.erroresCert(rep.cambiar(v, { fi: '', ff: '' }), false, bd).cuerpo).toBe('Falta completar en el texto: [FECHA_INICIO], [FECHA_FIN].');
  });
  it('en inglés la fecha va mes/día/año, y al editar uno guardado se encuentran sus datos', () => {
    const datos = { tipo: 'laboral' as const, incap: true, dx: 'Low back pain', fi: '2026-12-30', ff: '2027-01-01' };
    const en = c.conPlantilla(f({ ...datos, idioma: 'en' }), op.plantillas);
    expect(en.cuerpo).toContain('from 12/30/2026 to 01/01/2027, due to a diagnosis of Low back pain.');
    const guardado = rep.ubicar({ ...en, tramos: [] });
    expect(rep.cambiar(guardado, { dx: 'Sciatica', fi: '2026-12-31' }).cuerpo).toContain('from 12/31/2026 to 01/01/2027, due to a diagnosis of Sciatica.');
  });
  it('los signos apagados no se envían', () => {
    expect(c.cuerpoPeticion(f({ ta_s: '500' }), 'x').sv_ta_sistolica).toBe('');
    expect(c.cuerpoPeticion(f({ ta_s: '120', svIncluir: true }), 'x').sv_ta_sistolica).toBe('120');
  });
  it('las plantillas salen bien escritas en los dos géneros', () => {
    for (const sexo of ['M', 'F']) {
      const t = (tipo: 'escolar' | 'laboral') => c.plantillaDe(f({ tipo, pac: { id: 1, sexo } as never }), op.plantillas);
      expect(t('escolar')).toContain('en condiciones de');
      expect(t('laboral')).toContain(sexo === 'F' ? 'imposibilitada de' : 'imposibilitado de');
    }
  });
  it('los días de reposo incluyen el primero', () => {
    expect(c.fechaFin('2026-12-30', '3')).toBe('2027-01-01');
  });
});

describe('receta y órdenes: fichas de la plantilla', () => {
  it('una ficha agrega su línea y la vuelve a quitar', () => {
    const [glicemia] = r.lineasPlantilla('Notas\n- Glicemia\n- Orina');
    const con = r.alternarLinea('- Orina', glicemia!);
    expect(r.lineasTexto(con)).toEqual(['orina', 'glicemia']);
    expect(r.lineasTexto(r.alternarLinea(con, glicemia!))).toEqual(['orina']);
  });
});
