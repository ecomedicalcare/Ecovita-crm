import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ZodObject } from 'zod';
import { porAccion } from '../src/lib/esquema';
import { esquemasPacs } from '../src/modulos/pacs/esquemas';

/** N3-03 en PACS: cada acción de escritura tiene su esquema y ningún campo que usa un servicio se queda sin declarar. */
const DIR = path.join(__dirname, '../src/modulos/pacs');
const ESQUEMAS = esquemasPacs as unknown as Record<string, ZodObject>;

describe('pacs', () => {
  it('cada acción tiene su esquema y al revés', () => {
    const t = readFileSync(path.join(DIR, 'acciones.ts'), 'utf8').split('export const POST:')[1]!.split('\n};')[0]!;
    expect([...[...t.matchAll(/^ {2}(\w+): (?:async )?\(/gm)].map((m) => m[1]!), 'ia_chat_vivo'].sort()).toEqual(Object.keys(ESQUEMAS).sort());
  });
  it('todo campo que usa un servicio está declarado: uno olvidado llegaría vacío', () => {
    const declarados = new Set(Object.values(ESQUEMAS).flatMap((e) => Object.keys(e.shape)));
    const usados = readdirSync(DIR, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && f !== 'esquemas.ts').flatMap((f) =>
      readFileSync(path.join(DIR, f), 'utf8').split(/\n(?=(?:export )?(?:async )?(?:function|const) )/).filter((b) => /^[^\n]*\bi: Entrada\b/.test(b))
        .flatMap((b) => [...b.replace(/`[^`]*`/g, (m) => [...m.matchAll(/\$\{([^}]*)\}/g)].map((x) => x[1]).join(';')).matchAll(/(?<!\/)\bi\.(\w+)|'(\w+)' in i\b/g)].map((m) => m[1] ?? m[2]!)));
    expect(usados.length).toBeGreaterThan(80);
    expect([...new Set(usados)].filter((c) => !declarados.has(c))).toEqual([]);
  });
  it('lo que no viene no se inventa: la referencia del informe, la pareja de la plantilla y las imágenes elegidas', () => {
    const inf = porAccion(esquemasPacs, 'guardar_informe', { estudio_id: 4, hallazgos: '<p>x</p>', finalizar: true });
    expect('indicacion_clinica' in inf || 'medico_solicitante_texto' in inf).toBe(false);
    expect(porAccion(esquemasPacs, 'guardar_plantilla', { nombre: 'x' }).pareja_id).toBeUndefined();
    expect(porAccion(esquemasPacs, 'guardar_plantilla', { nombre: 'x', pareja_id: null }).pareja_id).toBe(0);
    expect(porAccion(esquemasPacs, 'enviar', { estudios: [1] }).archivos).toBeUndefined();
    expect(porAccion(esquemasPacs, 'enviar', { estudios: [1], archivos: [] }).archivos).toEqual([]);
  });
  it('lo que su servicio valida con un esquema compartido llega entero', () => {
    const d = { estudio_id: 3, texto: 'x', motivo: 'y', otro: 1 };
    expect(porAccion(esquemasPacs, 'adenda', d)).toEqual(d);
    expect(porAccion(esquemasPacs, 'mapa_guardar', { estudio_id: 3, datos: { hallazgos: [] }, base: 'a' })).toMatchObject({ datos: { hallazgos: [] } });
  });
});
