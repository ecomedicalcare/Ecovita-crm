import { MAX_LOTE_PAPELERA, TIPOS_PAPELERA, puedeRestaurarTipoPapelera, restaurarPapeleraSchema, tipoPapelera } from '@ecovita/shared';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/pg', () => ({ sel: vi.fn(), uno: vi.fn(), ej: vi.fn() }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string) { super(m); } } }));
const { TIPOS_SQL } = await import('../src/modulos/papelera/tipos-sql');
const { PARTES, SIN_LLAVE, SUELTAS } = await import('../src/modulos/papelera/partes');
const { selectTipo, aFila, tiposVisibles } = await import('../src/modulos/papelera/comun');

const q = (permisos: string[], rol = 'recepcion', uid = 7) => ({ uid, claims: { sub: String(uid), rol, permisos } as never });

describe('Papelera general: SQL de cada tipo (pap-1)', () => {
  it('cada tipo del registro tiene su SQL y ningún SQL sobra', () => {
    expect(Object.keys(TIPOS_SQL).sort()).toEqual(TIPOS_PAPELERA.map((x) => x.clave).sort());
  });

  it('solo lee lo borrado y no archivado, con las mismas columnas en todos', () => {
    for (const x of TIPOS_PAPELERA) {
      const s = selectTipo(x);
      expect(s, x.clave).toContain('x.deleted_at IS NOT NULL AND x.archivado_en IS NULL');
      for (const c of ['AS tipo', 'AS pestana', 'AS titulo', 'AS paciente', 'AS clase', 'AS destruible_desde']) expect(s, `${x.clave} ${c}`).toContain(c);
    }
  });

  it('el tipo que es expediente por tipo (Historia) no puede quedar sin protección', () => {
    for (const k of ['historia', 'alergia', 'vacuna', 'antecedente_personal', 'antecedente_familiar', 'adenda']) expect(TIPOS_SQL[k]!.expediente?.si).toBe('true');
  });

  it('ve solo las pestañas que le tocan', () => {
    expect(tiposVisibles(q(['puede_ver_papelera_certificados']), 'todo').map((x) => x.clave)).toEqual(['certificado']);
    expect(tiposVisibles(q(['puede_ver_papelera_certificados']), 'pacs')).toEqual([]);
  });

  it('P3: la fila es «propia» solo para quien la borró y durante 24 h', () => {
    const base = { tipo: 'cita', pestana: 'agenda' as const, id: 1, titulo: 'Cita', subtitulo: null, codigo: null, paciente_id: null, paciente: null,
      borrado_por_id: 7, borrado_por: 'Ana', motivo: null, clase: 'ninguna' as const, clase_motivo: null, destruible_desde: null };
    const ahora = Date.parse('2027-01-10T12:00:00Z');
    const f = (horas: number, uid = 7) => aFila({ ...base, deleted_at: new Date(ahora - horas * 3_600_000), vence_en: new Date(ahora + 5 * 86_400_000) }, q([], 'x', uid), ahora);
    expect(f(2).propio).toBe(true);
    expect(f(25).propio).toBe(false);
    expect(f(2, 8).propio).toBe(false);
    expect(f(2).dias_restantes).toBe(5);
  });
});

describe('Papelera general: restaurar (pap-2)', () => {
  it('«Restaurar elementos» abre todos los tipos menos las cuentas de usuario', () => {
    const no = TIPOS_PAPELERA.filter((x) => !puedeRestaurarTipoPapelera(['puede_restaurar_citas'], 'recepcion', x)).map((x) => x.clave);
    expect(no).toEqual(['usuario']);
    expect(puedeRestaurarTipoPapelera([], 'superadmin', tipoPapelera('usuario')!)).toBe(true);
  });

  it('lo que cuelga de un paciente, una historia o una consulta no vuelve sin ella', () => {
    for (const x of TIPOS_PAPELERA) {
      const s = TIPOS_SQL[x.clave]!, desde = s.desde, ch = Object.keys(s.choques ?? {}).join(' ');
      if (desde.includes('p.id = x.paciente_id')) expect(ch, x.clave).toContain('restaura primero al paciente');
      if (desde.includes('h.id = x.historia_clinica_id')) expect(ch, x.clave).toContain('historia clínica está en la papelera');
    }
  });

  it('pide de 1 a 100 elementos de tipos que existen', () => {
    const e = (n: number, tipo = 'cita') => restaurarPapeleraSchema.safeParse({ elementos: Array.from({ length: n }, (_, i) => ({ tipo, id: i + 1 })) }).success;
    expect([e(0), e(1), e(MAX_LOTE_PAPELERA), e(MAX_LOTE_PAPELERA + 1), e(1, 'factura')]).toEqual([false, true, true, false, false]);
    expect(restaurarPapeleraSchema.safeParse({}).error?.issues[0]?.message).toBe('No se eligió nada para restaurar.');
  });
});

describe('Papelera general: borrar para siempre (pap-4)', () => {
  const FISCAL = /^(ventas|contabilidad|tesoreria|compras|nomina)\.|^finanzas\.(facturas|ars_reclamos|ars_lotes)|^sistema\.auditoria|cita_pagos|movimientos/;
  it('cada tipo dice qué es parte suya, y nada fiscal es parte ni se suelta', () => {
    expect(Object.keys(PARTES).sort()).toEqual(TIPOS_PAPELERA.map((x) => x.clave).sort());
    for (const t of [...Object.values(PARTES).flat(), ...SUELTAS]) expect(t).not.toMatch(FISCAL);
    expect(SIN_LLAVE.some((k) => k.hijo === 'ventas.documentos' && k.padre === 'clinico.pacientes')).toBe(true);
  });
  it('lo protegido tiene fecha para contar los 5 años; la evaluación anulada no se borra nunca', () => {
    for (const [k, s] of Object.entries(TIPOS_SQL)) if (s.expediente) expect(s.expediente.desde, k).toMatch(/_en|fecha/);
    expect(selectTipo(tipoPapelera('cita')!)).toContain("interval '5 years'");
    expect(TIPOS_SQL.evaluacion!.nunca?.si).toBe("x.estado = 'anulado'");
  });
});
