/** nom-9 · frenos de cierre (FIN-1, FIN-3, FIN-4) y mes completo para declarar. Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ resp: [] as unknown[], sql: [] as string[] }));
vi.mock('@/lib/pg', () => ({ uno: vi.fn(async (q: string) => { db.sql.push(q); return db.resp.shift() ?? null; }) }));

const { frenoCierre } = await import('../src/modulos/nomina/quincenas-cierre');
const c = {} as never;
const quincena = { id: 7, quincena: '2026-12-16', tipo: 'quincena' as const, anio: null };
const regalia = { id: 3, quincena: '2026-12-01', tipo: 'regalia' as const, anio: 2026 };

describe('nom-9: frenos de cierre', () => {
  beforeEach(() => { db.resp = []; db.sql = []; });
  it('FIN-1: con la TSS o el IR-3 del mes presentados no se aprueba ni se reabre', async () => {
    db.resp = [{ tipo: 'tss_am' }];
    expect(await frenoCierre(c, quincena, false)).toMatch(/La TSS de ese mes ya se presentó/);
    db.resp = [{ tipo: 'ir3' }];
    expect(await frenoCierre(c, quincena, true)).toMatch(/El IR-3/);
  });
  it('aprobar sin el mes declarado no mira las liquidaciones', async () => {
    expect(await frenoCierre(c, quincena, false)).toBeNull();
    expect(db.sql).toHaveLength(1);
  });
  it('FIN-3: la regalía no se reabre si alguien ya se liquidó contándola', async () => {
    db.resp = [null, { nombre: 'Luis Ficticio' }];
    expect(await frenoCierre(c, regalia, true)).toMatch(/Luis Ficticio.*quedaría sin regalía/);
  });
  it('FIN-4: la quincena no se reabre si una liquidación cerró el mes con ella', async () => {
    db.resp = [null, { nombre: 'Ana Ficticia' }];
    expect(await frenoCierre(c, quincena, true)).toMatch(/Ana Ficticia.*cerrando el mes/);
  });
  it('la bonificación no tiene freno de liquidación', async () => {
    expect(await frenoCierre(c, { ...regalia, tipo: 'bonificacion' }, true)).toBeNull();
    expect(db.sql).toHaveLength(1);
  });
});

describe('nom-9 FIN-1: el mes se declara completo', async () => {
  vi.doMock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn() }));
  const { motivoMes } = await import('../src/modulos/nomina/declaraciones-datos');
  it('con una sola quincena no se declara', () => {
    expect(motivoMes({ n: 1, sin: 0 })).toMatch(/Falta la 2.ª quincena/);
    expect(motivoMes({ n: 2, sin: 1 })).toMatch(/Aprueba/);
    expect(motivoMes({ n: 2, sin: 0 })).toBeNull();
  });
});
