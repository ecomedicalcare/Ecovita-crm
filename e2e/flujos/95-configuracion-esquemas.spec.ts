/**
 * N3-03 (auditoría de seguridad): Configuración, Vademécum y Reportes validan el cuerpo con un esquema. Se envía lo mismo que mandan
 * sus pantallas y se comprueba que llegó a la base y que lo que no se manda no cambia. Datos FICTICIOS (marca N305), que se quitan al final.
 */
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { hoy, sesion } from './api';

const sql = (q: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE!, '-c', q], { encoding: 'utf8' }).trim();
const fecha = hoy(), marca = String(Date.now()).slice(-8);

test('Configuración: clínica, horarios, impuesto, sucursal, vendedor y sala', async ({ request }) => {
  const s = await sesion(request);
  const cfg = () => sql(`SELECT coalesce(string_agg(clave || '=' || coalesce(valor, ''), ';' ORDER BY clave), '') FROM sistema.configuracion WHERE clave LIKE 'clinic_%' AND clave <> 'clinic_slogan'`);
  const antes = cfg(), lema = (await s.leer('configuracion/clinica')).ajustes?.clinic_slogan ?? '';
  await s.enviar('configuracion/guardar_clinica', { ajustes: { clinic_slogan: `N305 ${marca}` } });
  expect((await s.leer('configuracion/clinica')).ajustes.clinic_slogan).toBe(`N305 ${marca}`);
  expect(cfg()).toBe(antes);
  await s.enviar('configuracion/guardar_clinica', { ajustes: { clinic_slogan: lema } });
  await s.enviar('configuracion/guardar_clinica', { ajustes: 'todo' }, 400);

  const semana = () => sql(`SELECT string_agg(concat_ws(',', dia_semana, activo, hora_inicio, hora_fin, pausa_inicio, pausa_fin, max_citas_dia), ';' ORDER BY dia_semana) FROM sistema.horarios_atencion WHERE deleted_at IS NULL`);
  const dias = semana(), feriado = `${Number(fecha.slice(0, 4)) + 3}-03-17`;
  await s.enviar('configuracion/guardar_horarios', { feriados: { cambios: [], borrar: [], nuevos: [{ id: 0, fecha: feriado, nombre: `N305 ${marca}`, tipo: 'interno', activo: true, cierre: '12:00' }] } });
  const f = sql(`SELECT concat_ws('|', id, nombre, tipo, hora_cierre) FROM sistema.dias_festivos WHERE fecha = '${feriado}' AND deleted_at IS NULL`).split('|');
  expect(f.slice(1, 3)).toEqual([`N305 ${marca}`, 'interno']);
  expect(f[3]).toContain('12:00');
  await s.enviar('configuracion/guardar_horarios', { feriados: { borrar: [Number(f[0])] } });
  expect(sql(`SELECT count(*) FROM sistema.dias_festivos WHERE fecha = '${feriado}' AND deleted_at IS NULL`)).toBe('0');
  expect(semana()).toBe(dias);

  const imp = (await s.enviar('configuracion/guardar_impuesto', { codigo: `N${marca}`, nombre: 'N305 impuesto', tipo: 'itbis', tasa: '16.5', aplica_a: 'compras', nota: 'N305' })).id as number;
  expect(sql(`SELECT concat_ws('|', nombre, tasa::float, aplica_a, nota) FROM finanzas.impuestos WHERE id = ${imp}`)).toBe('N305 impuesto|16.5|compras|N305');
  await s.enviar('configuracion/accion_impuesto', { id: imp, accion: 'eliminar' });

  const suc = { codigo: marca, nombre: `N305 Sucursal ${marca}`, direccion: 'Calle 5', telefono: '809-555-0306', correo: 'n305@prueba.test', almacen_id: null, centro_costo_id: null, principal: false };
  await s.enviar('configuracion/sucursal_guardar', { id: 0, ...suc });
  const sid = Number(sql(`SELECT id FROM finanzas.sucursales WHERE nombre = '${suc.nombre}'`));
  expect(sql(`SELECT concat_ws('|', codigo, direccion, telefono, correo, principal) FROM finanzas.sucursales WHERE id = ${sid}`)).toBe(`${marca}|Calle 5|809-555-0306|n305@prueba.test|f`);
  await s.enviar('configuracion/vendedor_guardar', { id: 0, usuario_id: null, nombre: `N305 Vendedor ${marca}`, tipo_id: null, sucursal_id: sid });
  const vid = Number(sql(`SELECT id FROM finanzas.vendedores WHERE nombre = 'N305 Vendedor ${marca}' AND sucursal_id = ${sid}`));
  await s.enviar('configuracion/sucursales_accion', { que: 'vendedor', id: vid, accion: 'eliminar' });
  await s.enviar('configuracion/sucursales_accion', { que: 'sucursal', id: sid, accion: 'eliminar' });

  const sala = (await s.enviar('configuracion/recurso_guardar', { nombre: `N305 Sala ${marca}`, tipo: 'sala', notas: 'N305', activo: false })).id as number;
  expect(sql(`SELECT concat_ws('|', tipo, notas, activo) FROM agenda.recursos WHERE id = ${sala}`)).toBe('sala|N305|f');
  await s.enviar('configuracion/no_existe', {}, 404);
});

test('Vademécum: ficha completa, importar y bitácora de Reportes', async ({ request }) => {
  const s = await sesion(request), nombre = `N305 Fármaco ${marca}`;
  const ficha = { nombre_comercial: nombre, principio_activo: 'Ficticina', concentracion: '5 mg', forma_farmaceutica: 'Tableta', laboratorio: 'N305', categoria: 'Otros', dosis_usual: '1', indicaciones: 'Ind', contraindicaciones: 'Con',
    reacciones_adversas: 'Rea', via_usual: 'Oral', frecuencia_usual: 'Cada 8 horas', duracion_usual: '5 días', es_controlado: true, requiere_receta: false };
  await s.enviar('vademecum/guardar', { id: 0, ...ficha });
  const id = (await s.leer(`vademecum/listar?q=${encodeURIComponent(nombre)}&vista=todos&page=1`));
  const fila = (id.items ?? id.filas ?? id.rows).find((x: { nombre_comercial: string }) => x.nombre_comercial === nombre);
  expect((await s.leer(`vademecum/ficha?id=${fila.id}`))).toBeTruthy();
  expect(fila).toMatchObject({ principio_activo: 'Ficticina', concentracion: '5 mg', es_controlado: true });
  const vista = await s.enviar('vademecum/importar', { filas: [['nombre_comercial', 'principio_activo', 'concentracion'], [`N305 Nuevo ${marca}`, 'Ficticina', 10]], previsualizar: true, duplicados: 'saltar', activar: true });
  expect(JSON.stringify(vista)).toContain(`N305 Nuevo ${marca}`);
  await s.enviar('vademecum/desactivar', { id: fila.id });
  await s.enviar('vademecum/importar', { filas: 'x' }, 400);

  await s.enviar('reportes/csv_inventario', { corte: fecha });
  await s.enviar('reportes/csv', { vista: 'ventas', etiqueta: `N305 ${marca}` });
  expect(Number(sql(`SELECT count(*) FROM sistema.auditoria WHERE descripcion LIKE '%N305 ${marca}%' AND accion = 'exportar_csv'`))).toBe(1);
  for (const r of ['reportes', 'vademecum', 'empresa', 'visitas']) await s.enviar(`${r}/no_existe`, {}, 404);
  await s.enviar('visitas/ticket', { origen: 'cita', id: 'abc' }, 400);
});
