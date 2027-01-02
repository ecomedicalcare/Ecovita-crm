import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ZodObject } from 'zod';
import { porAccion } from '../src/lib/esquema';
import { esquemasCompras } from '../src/modulos/compras/esquemas';
import { esquemasContabilidad } from '../src/modulos/contabilidad/esquemas';
import { esquemasTesoreria } from '../src/modulos/tesoreria/esquemas';

/** N3-03: Compras, Tesorería y Contabilidad validan el cuerpo con el esquema de cada acción. */
const SRC = path.join(__dirname, '../src');
const TODOS = { compras: esquemasCompras, tesoreria: esquemasTesoreria, contabilidad: esquemasContabilidad } as unknown as Record<string, Record<string, ZodObject>>;
const falla = (f: () => unknown) => { try { f(); } catch (e) { return e; } return null; };

describe.each(Object.entries(TODOS))('%s', (modulo, esquemas) => {
  const ruta = readFileSync(path.join(SRC, `app/api/${modulo}/[accion]/route.ts`), 'utf8');
  it('cada acción de la ruta tiene su esquema y al revés', () => {
    const mapa = ruta.slice(ruta.indexOf('const w:')).split('};')[0]!;
    expect([...mapa.matchAll(/(\w+): (?:async )?\(\) =>/g)].map((m) => m[1]).sort()).toEqual(Object.keys(esquemas).sort());
  });
  it('todo campo que usa el servicio está declarado: uno olvidado llegaría vacío', () => {
    const declarados = new Set(Object.values(esquemas).flatMap((e) => Object.keys(e.shape)));
    const dir = path.join(SRC, 'modulos', modulo);
    const usados = readdirSync(dir).flatMap((f) => readFileSync(path.join(dir, f), 'utf8').split(/\n(?=(?:export )?(?:async )?function )/)
      .filter((b) => /^(export )?(async )?function \w+\([^)]*\bi: Record<string, unknown>/.test(b)).flatMap((b) => [...b.matchAll(/\bi\.(\w+)/g)].map((m) => m[1]!)));
    expect(usados.length).toBeGreaterThan(5);
    expect([...new Set(usados)].filter((c) => !declarados.has(c))).toEqual([]);
  });
});

describe('montos y acciones', () => {
  const pagar = (x: Record<string, unknown>) => porAccion(esquemasCompras, 'pagar', x);
  it('acepta lo que manda la pantalla: número, texto o vacío', () => {
    expect(pagar({ id: 3, monto: '1500.50', origen: 'caja:1' })).toMatchObject({ id: 3, monto: 1500.5, origen: 'caja:1', forma: '' });
    expect(pagar({ id: '3', monto: 20 })).toMatchObject({ id: 3, monto: 20 });
    expect(pagar({ id: 3, monto: '' })).toMatchObject({ monto: 0 });
  });
  it('un monto que no es número se rechaza en vez de guardarse como 0', () => {
    for (const monto of ['mil', '1,500', 'Infinity', 1e15, { a: 1 }]) expect(falla(() => pagar({ id: 3, monto }))).toMatchObject({ status: 400, codigo: 'datos_invalidos' });
    expect(falla(() => porAccion(esquemasContabilidad, 'asiento', { lineas: [{ cuenta_id: 1, debe: 'x' }] }))).toMatchObject({ status: 400 });
  });
  it('los campos de más no siguen y una acción que no existe da 404', () => {
    expect(porAccion(esquemasTesoreria, 'tasa_borrar', { id: 1, usuario_id: 9 })).toEqual({ id: 1 });
    for (const a of ['borrar_todo', 'constructor', '__proto__']) expect(falla(() => porAccion(esquemasTesoreria, a, {}))).toMatchObject({ status: 404 });
  });
});
