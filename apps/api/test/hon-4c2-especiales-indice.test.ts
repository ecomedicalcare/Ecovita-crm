/** hon-4c2 (BTN-hon4c2-001): el ON CONFLICT de la regalía y la bonificación debe nombrar el mismo predicado que el índice
 * único parcial de la última migración que lo define; si no, PostgreSQL responde 42P10 y calcular da 500. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const raiz = join(__dirname, '..', '..', '..');
const migraciones = readdirSync(join(raiz, 'sql/pg')).filter((f) => /^\d{3}-.*\.sql$/.test(f)).sort();
const ultimoPredicado = migraciones.flatMap((f) => [...readFileSync(join(raiz, 'sql/pg', f), 'utf8')
  .matchAll(/periodos_especial_uq ON nomina\.periodos \(tipo, anio\) WHERE ([^;]+);/g)].map((m) => m[1]!.trim())).at(-1);

describe('hon-4c2: índice de las corridas especiales', () => {
  it('el ON CONFLICT de especiales-escribir usa el predicado del índice vigente', () => {
    const src = readFileSync(join(raiz, 'apps/api/src/modulos/nomina/especiales-escribir.ts'), 'utf8');
    const usado = /ON CONFLICT \(tipo, anio\) WHERE ([^`]+?) DO NOTHING/.exec(src)?.[1]?.trim();
    expect(ultimoPredicado).toBeTruthy();
    expect(usado).toBe(ultimoPredicado);
  });
});
