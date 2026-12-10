import { describe, expect, it } from 'vitest';
import { buscarPaciente } from '../src/modulos/pacientes/buscar';

// arq-3 (D1, D5): la búsqueda única de pacientes usa las expresiones de los índices de sql/pg/004 y 098
describe('buscarPaciente', () => {
  it('sin palabras no filtra', () => {
    expect(buscarPaciente('   ')).toBeNull();
  });
  it('cada palabra es una condición con sus parámetros escapados', () => {
    const b = buscarPaciente('Pérez 50%_');
    expect(b?.sql.match(/sistema\.sin_tildes\(p\.nombre/g)).toHaveLength(2);
    expect(b?.r).toMatchObject({ bp0: '%Pérez%', bp1: '%50\\%\\_%' });
    expect(b?.sql).toContain("sistema.sin_tildes(p.nombre || ' ' || p.apellido) LIKE sistema.sin_tildes(:bp0)");
  });
  it('la cédula se busca sin guiones y el expediente aparte', () => {
    const b = buscarPaciente('001-1234567-8', 'x');
    expect(b?.r.bpc0).toBe('%00112345678%');
    expect(b?.sql).toContain("replace(x.cedula, '-', '') ILIKE :bpc0");
    expect(b?.sql).toContain('x.id = ANY(ARRAY(SELECT hx.paciente_id');
  });
  it('un guion solo no busca por cédula', () => {
    expect(buscarPaciente('-')?.sql).not.toContain('cedula');
  });
  it('a lo sumo 6 palabras', () => {
    expect(Object.keys(buscarPaciente('a b c d e f g h')?.r ?? {}).filter((k) => k.startsWith('bp') && !k.startsWith('bpc'))).toHaveLength(6);
  });
});
