import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ZodObject } from 'zod';
import { porAccion } from '../src/lib/esquema';
import { esquemasCompras } from '../src/modulos/compras/esquemas';
import { esquemasConfiguracion } from '../src/modulos/configuracion/esquemas';
import { esquemasConsultorio } from '../src/modulos/consultorio/esquemas';
import { esquemasContabilidad } from '../src/modulos/contabilidad/esquemas';
import { esquemasDocmed } from '../src/modulos/docmed/esquemas';
import { esquemasEcf } from '../src/modulos/fiscal/ecf/esquemas';
import { esquemasEvaluaciones } from '../src/modulos/evaluaciones/esquemas';
import { esquemasGasto } from '../src/modulos/gastoexpress/esquemas';
import { esquemasInventario } from '../src/modulos/inventario/esquemas';
import { esquemasItems } from '../src/modulos/items/esquemas';
import { esquemasContactos } from '../src/modulos/maestros/esquemas';
import { esquemasMedicoLegales } from '../src/modulos/medicolegal/esquemas';
import { esquemasNotas } from '../src/modulos/notas/esquemas';
import { esquemasReporteSalud } from '../src/modulos/reporte-salud/esquemas';
import { esquemasReportes } from '../src/modulos/reportes/esquemas';
import { esquemasSeguros } from '../src/modulos/seguros/esquemas';
import { esquemasTesoreria } from '../src/modulos/tesoreria/esquemas';
import { esquemasVademecum } from '../src/modulos/vademecum/esquemas';
import { esquemasVentas } from '../src/modulos/ventas/esquemas';

/** N3-03: cada ruta con acciones valida el cuerpo con el esquema de cada acción. */
const SRC = path.join(__dirname, '../src');
const TODOS = { compras: esquemasCompras, tesoreria: esquemasTesoreria, contabilidad: esquemasContabilidad,
  ventas: esquemasVentas, seguros: esquemasSeguros, contactos: esquemasContactos, 'gasto-express': esquemasGasto, ecf: esquemasEcf, inventario: esquemasInventario, items: esquemasItems,
  configuracion: esquemasConfiguracion, vademecum: esquemasVademecum, reportes: esquemasReportes,
  consultorio: esquemasConsultorio, docmed: esquemasDocmed, notas: esquemasNotas,
  evaluaciones: esquemasEvaluaciones, 'medico-legales': esquemasMedicoLegales, 'reporte-salud': esquemasReporteSalud } as unknown as Record<string, Record<string, ZodObject>>;
/** La carpeta de los servicios, cuando no se llama como la ruta. */
const CARPETA: Record<string, string> = { contactos: 'maestros', 'gasto-express': 'gastoexpress', ecf: 'fiscal/ecf', 'medico-legales': 'medicolegal' };
/** Servicios de la ruta que viven en la carpeta de otro módulo. */
const APARTE: Record<string, string[]> = { configuracion: ['fiscal/ncfEscribir.ts', 'comunicacion/estado.ts'], consultorio: ['historia/consulta-escribir.ts'] };
/** Campos del servicio que no llegan por esta ruta: la cita la pone el servidor (flu-1) y el e-CF se reemite desde Ventas. */
const DE_OTRO: Record<string, string[]> = { ventas: ['cita_id'], ecf: ['id', 'rnc', 'nombre'],
  consultorio: ['texto', 'motivo'] /* adenda y anular son de Historia */, docmed: ['activo', 'tipo'] /* el diseño va por /api/plantillas */ };
const falla = (f: () => unknown) => { try { f(); } catch (e) { return e; } return null; };

describe.each(Object.entries(TODOS))('%s', (modulo, esquemas) => {
  const ruta = readFileSync(path.join(SRC, `app/api/${modulo}/[accion]/route.ts`), 'utf8');
  it('cada acción de la ruta tiene su esquema y al revés', () => {
    const mapa = ruta.slice(ruta.search(/const w:|const r:(?![\s\S]*const [wr]:)/)).split('\n  };')[0]!;
    expect([...mapa.matchAll(/(\w+): (?:async )?\(\) =>/g)].map((m) => m[1]).sort()).toEqual(Object.keys(esquemas).sort());
  });
  it('todo campo que usa el servicio está declarado: uno olvidado llegaría vacío', () => {
    const declarados = new Set(Object.values(esquemas).flatMap((e) => Object.keys(e.shape)));
    const dir = path.join(SRC, 'modulos', CARPETA[modulo] ?? modulo);
    const archivos = [...readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => path.join(dir, f)), ...(APARTE[modulo] ?? []).map((f) => path.join(SRC, 'modulos', f))];
    const usados = archivos.flatMap((f) => readFileSync(f, 'utf8').replace(/\bc: Fila\b/g, 'i: In').replace(/\bc: Record<string, unknown>, p: Peticion/g, 'i: In').replace(/\bc\.(?=\w)/g, modulo === 'reporte-salud' ? 'i.' : 'c.').split(/\n(?=(?:export )?(?:async )?function )/)
      .filter((b) => /^(export )?(async )?function \w+\([^)]*\bi: (?:Record<string, unknown>|In?\b)/.test(b)).flatMap((b) => [...b.replace(/`[^`]*`/g, (m) => [...m.matchAll(/\$\{([^}]*)\}/g)].map((x) => x[1]).join(';')).matchAll(/(?<!\/)\bi\.(\w+)|'(\w+)' in i\b/g)].map((m) => m[1] ?? m[2]!)));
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
  it('un filtro desconocido no se quita al borrar todo lo filtrado: quitarlo ampliaría lo que se borra', () => {
    expect(porAccion(esquemasEvaluaciones, 'eliminar_todo', { tab: 'todas', jornada: 7 })).toMatchObject({ tab: 'todas', jornada: 7 });
    expect(porAccion(esquemasMedicoLegales, 'papelera', { todos: 1, estado: 'firmado', otro: 'x' })).toMatchObject({ todos: 1, estado: 'firmado', otro: 'x' });
  });
  it('la evaluación llega entera: campos, firma, datos ampliados y motivo', () => {
    const d = { id: 2, paciente_id: 5, estado: 'borrador', valores: { sv_peso: '70,5', tabaco: true, firma_paciente_img: 'x'.repeat(200_000) }, extra: { alergias: { lista: [{ tipo: 'otra' }], ninguna: false } },
      motivo: { cat: ['laboral'], op: [], txt: { otro: 'x' } }, peso_unidad: 'kg', medico_firma_id: 1, empresa_id: null, vigencia_dias: 365, actividad_fisica: '', aptitud: 'apto' };
    expect(porAccion(esquemasEvaluaciones, 'guardar', d)).toMatchObject({ ...d, empresa_id: 0 });
  });
  it('el reporte de salud se emite con sus filtros; lo que no viene conserva el valor de siempre', () => {
    const f = porAccion(esquemasReporteSalud, 'emitir', { filtros: { empresa: 3, modo: 'empresa' } }).filtros as object;
    expect({ estado: 'finalizado', ...f }).toEqual({ estado: 'finalizado', empresa: 3, modo: 'empresa' });
    expect(falla(() => porAccion(esquemasReporteSalud, 'emitir', { filtros: { desde: 'ayer' } }))).toMatchObject({ status: 400 });
  });
  it('en la consulta y la nota, lo que no viene no se inventa: la vía queda en «oral» y la versión sin comparar', () => {
    const c = porAccion(esquemasConsultorio, 'guardar', { id: 3, signos: { peso: 70, fc: null }, tratamientos: [{ medicamento: 'Ficticina' }], fecha_consulta: '2027-01-02T09:00' });
    expect(c).toMatchObject({ id: 3, signos: { peso: 70, fc: null }, fecha_consulta: '2027-01-02T09:00' });
    expect((c.tratamientos as { via?: string }[])[0]!.via).toBeUndefined();
    expect(porAccion(esquemasNotas, 'guardar', { id: 1 }).version).toBeUndefined();
    expect(falla(() => porAccion(esquemasNotas, 'guardar', { plan: { html: 'x' } }))).toMatchObject({ status: 400, codigo: 'datos_invalidos' });
  });
  it('en un ítem, lo que la pantalla no manda no se toca y lo que manda vacío sí', () => {
    const r = porAccion(esquemasItems, 'guardar', { nombre: 'Eco', precio: '2500' });
    expect(['recurso_id', 'web_visible', 'mapeo_region', 'vascular_region', 'vascular_sistema'].filter((c) => c in r)).toEqual([]);
    expect(porAccion(esquemasItems, 'guardar', { recurso_id: null, web_visible: false, mapeo_region: '', vascular_sistema: null }))
      .toMatchObject({ recurso_id: 0, web_visible: false, mapeo_region: '', vascular_sistema: '' });
  });
  it('en Inventario, un costo o un contado vacío no es un 0', () => {
    const l = (x: Record<string, unknown>) => (porAccion(esquemasInventario, 'registrar', { doc: { tipo: 'entrada' }, lineas: [{ articulo_id: 1, cantidad: 2, ...x }] }).lineas as { costo_unitario?: number }[])[0]!.costo_unitario;
    expect([l({}), l({ costo_unitario: '' }), l({ costo_unitario: null }), l({ costo_unitario: '0' }), l({ costo_unitario: 12.5 })]).toEqual([undefined, undefined, undefined, 0, 12.5]);
    expect(porAccion(esquemasInventario, 'aplicar_conteo', { lineas: [{ articulo_id: 1, contado: null, esperado: 4 }] }).lineas).toEqual([{ articulo_id: 1, contado: undefined, esperado: 4 }]);
  });
  it('un Excel con números y textos mezclados entra: cada fila se revisa después', () => {
    expect(porAccion(esquemasItems, 'importar', { filas: [{ fila: 4, id: 'x', codigo: 'ITM-1', nombre: 123, precio: '1,500', otra: 1 }] }).filas).toMatchObject([{ id: 'x', nombre: 123, precio: '1,500' }]);
  });
  it('Configuración guarda solo las claves que cambiaron, con su valor tal como llegó', () => {
    const aj = { clinic_name: 'Centro', lista: ['a', 1], on: false, vacio: null };
    expect(porAccion(esquemasConfiguracion, 'guardar_seccion', { tab: 'smtp', ajustes: aj, otra: 1 })).toEqual({ tab: 'smtp', ajustes: aj });
    expect(porAccion(esquemasConfiguracion, 'accion_seguridad', { accion: 'cerrar', id: '0b0f' })).toMatchObject({ id: '0b0f' });
    for (const ajustes of ['x', [1], { ['k'.repeat(101)]: 1 }]) expect(falla(() => porAccion(esquemasConfiguracion, 'guardar_clinica', { ajustes }))).toMatchObject({ status: 400 });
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
