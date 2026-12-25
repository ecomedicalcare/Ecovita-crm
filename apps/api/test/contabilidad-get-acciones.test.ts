/** Contabilidad: las lecturas del Mayor y de los Catálogos quedaron dentro de un comentario y respondían 404 (25-dic-2026). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ruta = readFileSync(join(__dirname, '../src/app/api/contabilidad/[accion]/route.ts'), 'utf8');
// Solo el código: se quitan los comentarios de línea para que una acción comentada no cuente
const get = ruta.slice(ruta.indexOf('export const GET'), ruta.indexOf('export const POST'));
const codigo = get.split('\n').map((l) => l.replace(/\s\/\/.*$/, '')).join('\n');

describe('GET /api/contabilidad/[accion]', () => {
  it.each(['mayor', 'catalogo', 'asiento', 'asientos', 'cuentas', 'periodos'])('atiende «%s»', (accion) => {
    expect(codigo).toMatch(new RegExp(`\\b${accion}: (async )?\\(\\) =>`));
  });
});
