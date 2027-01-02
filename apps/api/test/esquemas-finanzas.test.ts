import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ZodObject } from 'zod';
import { porAccion } from '../src/lib/esquema';
import { esquemasCompras } from '../src/modulos/compras/esquemas';
import { esquemasContabilidad } from '../src/modulos/contabilidad/esquemas';
import { esquemasEcf } from '../src/modulos/fiscal/ecf/esquemas';
import { esquemasGasto } from '../src/modulos/gastoexpress/esquemas';
import { esquemasContactos } from '../src/modulos/maestros/esquemas';
import { esquemasSeguros } from '../src/modulos/seguros/esquemas';
import { esquemasTesoreria } from '../src/modulos/tesoreria/esquemas';
import { esquemasVentas } from '../src/modulos/ventas/esquemas';

/** N3-03: los módulos de Finanzas validan el cuerpo con el esquema de cada acción. */
const SRC = path.join(__dirname, '../src');
const TODOS = { compras: esquemasCompras, tesoreria: esquemasTesoreria, contabilidad: esquemasContabilidad,
  ventas: esquemasVentas, seguros: esquemasSeguros, contactos: esquemasContactos, 'gasto-express': esquemasGasto, ecf: esquemasEcf } as unknown as Record<string, Record<string, ZodObject>>;
/** La carpeta de los servicios, cuando no se llama como la ruta. */
const CARPETA: Record<string, string> = { contactos: 'maestros', 'gasto-express': 'gastoexpress', ecf: 'fiscal/ecf' };
/** Campos del servicio que no llegan por esta ruta: la cita la pone el servidor (flu-1) y el e-CF se reemite desde Ventas. */
const DE_OTRO: Record<string, string[]> = { ventas: ['cita_id'], ecf: ['id', 'rnc', 'nombre'] };
const falla = (f: () => unknown) => { try { f(); } catch (e) { return e; } return null; };

describe.each(Object.entries(TODOS))('%s', (modulo, esquemas) => {
  const ruta = readFileSync(path.join(SRC, `app/api/${modulo}/[accion]/route.ts`), 'utf8');
  it('cada acción de la ruta tiene su esquema y al revés', () => {
    const mapa = ruta.slice(ruta.indexOf('const w:')).split('};')[0]!;
    expect([...mapa.matchAll(/(\w+): (?:async )?\(\) =>/g)].map((m) => m[1]).sort()).toEqual(Object.keys(esquemas).sort());
  });
  it('todo campo que usa el servicio está declarado: uno olvidado llegaría vacío', () => {
    const declarados = new Set(Object.values(esquemas).flatMap((e) => Object.keys(e.shape)));
    const dir = path.join(SRC, 'modulos', CARPETA[modulo] ?? modulo);
    const usados = readdirSync(dir).filter((f) => f.endsWith('.ts')).flatMap((f) => readFileSync(path.join(dir, f), 'utf8').split(/\n(?=(?:export )?(?:async )?function )/)
      .filter((b) => /^(export )?(async )?function \w+\([^)]*\bi: Record<string, unknown>/.test(b)).flatMap((b) => [...b.matchAll(/\bi\.(\w+)/g)].map((m) => m[1]!)));
    expect(usados.length).toBeGreaterThan(3);
    expect([...new Set(usados)].filter((c) => !declarados.has(c) && !DE_OTRO[modulo]?.includes(c))).toEqual([]);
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
  it('el pago de un lote sin monto sigue sin monto: el servicio cobra el saldo', () => {
    const pago = (x: Record<string, unknown>) => porAccion(esquemasSeguros, 'lote_pago', { lote_id: 4, metodo: 'cheque', glosas: [], ...x }).monto;
    expect([pago({}), pago({ monto: null }), pago({ monto: 0 }), pago({ monto: '250.75' })]).toEqual([undefined, undefined, 0, 250.75]);
    expect(falla(() => pago({ monto: 'x' }))).toMatchObject({ status: 400, codigo: 'datos_invalidos' });
  });
  it('una venta guardada sin conexión llega completa, sin lo que solo usa la pantalla', () => {
    const cliente = { tipo: 'final', id: null, nombre: 'Consumidor final', rnc: '', correo: '', telefono: '', tipo_ncf: 'B02', dias_credito: 0 };
    const linea = { item_id: 7, descripcion: 'Sonografía', cantidad: 1, precio: 2500, descuento_pct: 0, impuesto_id: null, impuesto_tasa: 0, cita: true };
    const venta = { cliente, condicion: 'contado', ncf_tipo_id: 2, notas: '', lineas: [linea], pagos: [{ metodo: 'efectivo', monto: 2500, referencia: '' }] };
    const r = porAccion(esquemasVentas, 'pos_subir', { token: 'abc', venta: { uuid: 'u', creado: '2027-01-02T10:00:00Z', equipo_id: 1, cajero: { id: 5, nombre: 'Caja' }, modo: 'diferido', numero: 'F-2027-1', ncf: '', ncf_vence: null, venta, total: 2500 } });
    expect(r.venta).toMatchObject({ numero: 'F-2027-1', total: 2500, cajero: { id: 5 }, venta: { condicion: 'contado', cliente: { nombre: 'Consumidor final', id: 0 }, pagos: [{ metodo: 'efectivo', monto: 2500 }] } });
    expect((r.venta as { venta: { lineas: unknown[] } }).venta.lineas).toEqual([{ item_id: 7, descripcion: 'Sonografía', cantidad: 1, precio: 2500, descuento_pct: 0, impuesto_id: 0, impuesto_tasa: 0, medico_id: 0 }]);
  });
});
