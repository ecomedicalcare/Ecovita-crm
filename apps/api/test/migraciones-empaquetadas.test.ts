import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { MIGRACIONES } from '../src/modulos/basedatos/sql.generado';

// Producción aplica lo empaquetado en sql.generado.ts, no la carpeta: una migración sin empaquetar no crea sus tablas al publicar
it('sql.generado.ts trae todas las migraciones de sql/pg (si falla: node tools/sql-pg.mjs)', () => {
  const dir = new URL('../../../sql/pg/', import.meta.url);
  const deCarpeta = readdirSync(dir).filter((f) => /^\d{3}-[a-z0-9-]+\.sql$/.test(f)).sort()
    .map((f) => `${f.replace(/\.sql$/, '')} ${createHash('sha256').update(readFileSync(new URL(f, dir), 'utf8')).digest('hex').slice(0, 16)}`);
  expect(MIGRACIONES.map((m) => `${m.nombre} ${m.sha}`)).toEqual(deCarpeta);
});
