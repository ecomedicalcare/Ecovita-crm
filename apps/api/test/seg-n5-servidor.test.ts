import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Auditoría de seguridad (1-ene-2027, Nivel 5): IIS y middleware.ts tienen que decir lo mismo. */
const iis = readFileSync('tools/iisnode-web.config', 'utf8');
const middleware = readFileSync('apps/api/src/middleware.ts', 'utf8');

describe('web.config de producción', () => {
  it('deja pasar el archivo más grande que admite Ecognia, para que el aviso lo dé Ecognia', () => {
    const tope = Number(/maxAllowedContentLength="(\d+)"/.exec(iis)![1]);
    const collage = Number(/MAX_COLLAGE = (\d+) \* 1024 \* 1024/.exec(middleware)![1]) * 1048576;
    expect(tope).toBeGreaterThan(collage);
    expect(tope).toBeLessThan(collage + 2 * 1048576);
  });
  it('solo admite los métodos que usa Ecognia', () => {
    expect(iis).toContain('<verbs allowUnlisted="false">');
    const verbos = [...iis.matchAll(/<add verb="([A-Z]+)" allowed="true"/g)].map((m) => m[1]).sort();
    expect(verbos).toEqual(['DELETE', 'GET', 'HEAD', 'OPTIONS', 'PATCH', 'POST', 'PUT']);
  });
  it('oculta la carpeta de archivos clínicos y lo interno', () => {
    for (const s of ['node_modules', 'iisnode', '.next', 'archivos-privados']) expect(iis).toContain(`<add segment="${s}" />`);
  });
});
