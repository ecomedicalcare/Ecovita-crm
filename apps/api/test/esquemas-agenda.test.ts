import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ZodObject } from 'zod';
import { porAccion } from '../src/lib/esquema';
import { esquemasAgenda } from '../src/modulos/agenda/esquemas';
import { esquemasCertificados } from '../src/modulos/certificados/esquemas';
import { guardarPlantillasSchema } from '../src/modulos/plantillas/esquemas';

/** N3-03 en Agenda y Certificados: cada acción de escritura tiene su esquema y ningún campo que usa un servicio se queda sin declarar. */
const SRC = path.join(__dirname, '../src');
const leer = (f: string) => readFileSync(path.join(SRC, f), 'utf8');
const acciones = (ruta: string) => [...leer(`app/api/${ruta}/[accion]/route.ts`).split('export const POST')[1]!.split('\n  };')[0]!.matchAll(/(?:^ {4}|, )(\w+): (?:async )?\(/gm)].map((m) => m[1]!).sort();
/** Los campos del cuerpo que lee cada función que lo recibe como `i`. */
const usados = (dir: string) => readdirSync(path.join(SRC, dir), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !/esquemas\.ts$|^web\//.test(f)).flatMap((f) =>
  leer(`${dir}/${f}`).split(/\n(?=(?:export )?(?:async )?(?:function|const) )/).filter((b) => /^[^\n]*\bi: (?:In?|Record<string, unknown>)\b/.test(b))
    .flatMap((b) => [...b.matchAll(/(?<![/\w])i\.(\w+)(?!\()|'(\w+)' in i\b/g)].map((m) => m[1] ?? m[2]!)));

describe.each([['agenda', esquemasAgenda, 60], ['certificados', esquemasCertificados, 40]] as const)('%s', (modulo, esquemas, minimo) => {
  const mapa = esquemas as unknown as Record<string, ZodObject>;
  it('cada acción tiene su esquema y al revés', () => expect(acciones(modulo)).toEqual(Object.keys(mapa).sort()));
  it('todo campo que usa un servicio está declarado: uno olvidado llegaría vacío', () => {
    const declarados = new Set(Object.values(mapa).flatMap((e) => Object.keys(e.shape))), u = usados(`modulos/${modulo}`);
    expect(u.length).toBeGreaterThan(minimo);
    expect([...new Set(u)].filter((c) => !declarados.has(c))).toEqual([]);
  });
});

describe('qué deja pasar', () => {
  it('lo que no viene no se inventa: el estado anterior, la duración y el médico', () => {
    expect(porAccion(esquemasAgenda, 'estado', { id: 3, estado: 'confirmada' })).toEqual({ id: 3, estado: 'confirmada' });
    expect(porAccion(esquemasAgenda, 'mover', { id: 3, fecha: '2027-01-04 09:00', medico_id: '', duracion: '', sobra: 1 })).toEqual({ id: 3, fecha: '2027-01-04 09:00', medico_id: '', duracion: '' });
  });
  it('un estudio lleva solo sus campos y un objeto donde va un texto se rechaza', () => {
    const e = { estudio: 'Sonografía', item_id: 4, costo: 100 };
    expect(porAccion(esquemasAgenda, 'guardar', { nombre: 'A', repetir: null, estudios: [{ ...e, total: 9 }] })).toEqual({ nombre: 'A', repetir: null, estudios: [e] });
    expect(() => porAccion(esquemasAgenda, 'guardar', { nombre: { $ne: 1 } })).toThrow();
    expect(() => porAccion(esquemasAgenda, 'cobrar', { id: [1] })).toThrow();
    expect(() => porAccion(esquemasAgenda, 'toString', {})).toThrow('Acción no reconocida.');
  });
  it('Certificados: la papelera acepta «1,2» y una lista; el PDF pasa entero', () => {
    expect(porAccion(esquemasCertificados, 'papelera', { ids: '1,2' }).ids).toBe('1,2');
    expect(porAccion(esquemasCertificados, 'restaurar', { ids: [1, 2] }).ids).toEqual([1, 2]);
    expect((porAccion(esquemasCertificados, 'enviar', { cert_id: 1, pdf: 'A'.repeat(900_000) }).pdf as string).length).toBe(900_000);
  });
  it('Plantillas: un ajuste que no viene sigue sin venir', () => {
    expect(guardarPlantillasSchema.parse({ ajustes: { a: true } })).toEqual({ ajustes: { a: true } });
  });
});
