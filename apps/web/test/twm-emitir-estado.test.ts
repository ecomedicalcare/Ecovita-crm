/** twm-docmed-emitir · lo que se revisa antes de guardar en las ventanas de Receta y Certificado. Datos FICTICIOS. */
import { describe, expect, it, vi } from 'vitest';
import type { OpcionesCert } from '@ecovita/shared';

vi.mock('@/lib/api', () => ({ api: vi.fn(), ErrorApi: class extends Error {} }));
const c = await import('../src/modulos/certificados/modal/estado');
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
    expect(c.erroresCert(f({ svIncluir: true, ta_s: '500', fc: '20' }), false, op.plantillas)).toEqual({ ta_s: 'Debe estar entre 50 y 300.' });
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
