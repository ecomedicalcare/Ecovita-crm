/**
 * N3-03 (auditoría de seguridad): Agenda, Certificados, Plantillas y Avisos validan el cuerpo con un esquema. Se envía lo mismo que mandan
 * sus pantallas y se mira en la base que quedó todo. Datos FICTICIOS (marca N307).
 */
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { asegurarCaja, sesion } from './api';

const sql = (q: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE!, '-c', q], { encoding: 'utf8' }).trim();
const marca = String(Date.now()).slice(-8);
const cfg = (k: string) => sql(`SELECT coalesce((SELECT valor FROM sistema.configuracion WHERE clave = '${k}'), '')`);

test('Agenda: cita, mover, espera, serie, cobro corregido y anulado, y la configuración', async ({ request }) => {
  const s = await sesion(request);
  const dia = sql("SELECT to_char(d, 'YYYY-MM-DD') FROM generate_series(current_date + 20, current_date + 27, interval '1 day') d WHERE extract(isodow FROM d) = 2");
  const c = await s.enviar<{ id: number }>('agenda/guardar', { uuid: crypto.randomUUID(), paciente_id: null, nombre: 'N307', apellido: `Ficticio ${marca}`, telefono: '809-555-0107', email: '', cedula_pasaporte: '', fecha: dia, hora: '09:00',
    medico_id: 9001, descuento_tipo: 'ninguno', descuento_valor: 0, notas: `N307 ${marca}`, direccion: 'Calle ficticia 1', forzar: true, duracion_manual: 45, estudios: [{ estudio: 'Consulta N307', item_id: null, costo: 1000, cobertura: 0, medico_id: null }] });
  const ver = (x: string) => sql(`SELECT ${x} FROM agenda.citas WHERE id = ${c.id}`);
  expect(ver("concat_ws('|', notas, direccion, duracion_manual, costo_final::int)")).toBe(`N307 ${marca}|Calle ficticia 1|45|1000`);
  await s.enviar('agenda/mover', { id: c.id, fecha: `${dia} 10:30`, medico_id: '', duracion: '', forzar: true, avisar: false });
  expect(ver("to_char(fecha AT TIME ZONE 'America/Santo_Domingo', 'HH24:MI')")).toBe('10:30');
  expect((await s.enviar<{ fechas: unknown[] }>('agenda/serie_previa', { fecha: dia, hora: '09:00', medico_id: 9001, duracion: 30, recursos: '', repetir: { cada: 1, unidad: 'semanas', veces: 3, hasta: null } })).fechas.length).toBeGreaterThan(1);
  await s.enviar('agenda/guardar', { nombre: { raro: 1 } }, 400);

  await asegurarCaja(s);
  const pago = { id: c.id, metodo_pago_id: 1, cuenta_destino_tipo: 'caja', cuenta_destino_id: 1 };
  expect((await s.enviar<{ ok: boolean }>('agenda/cobrar', { ...pago, completar: false, facturar: false, vendedor_id: null, sucursal_id: null, no_es_duplicado: true })).ok).toBe(true);
  const hoy = sql("SELECT to_char((now() AT TIME ZONE 'America/Santo_Domingo'), 'YYYY-MM-DD')");
  await s.enviar('agenda/corregir_cobro', { ...pago, fecha: hoy, hora: '00:01', motivo: 'N307 corrige' });
  await s.enviar('agenda/anular_cobro', { id: c.id, motivo: 'N307 anula' });
  expect(ver('pagado_at IS NULL')).toBe('t');
  await s.enviar('agenda/estado', { id: c.id, estado: 'cancelada', notificar_noshow: false });
  await s.enviar('agenda/eliminar', { id: c.id, motivo: 'N307' });
  await s.enviar('papelera/restaurar', { elementos: [{ tipo: 'cita', id: c.id }] });
  await s.enviar('agenda/eliminar', { id: c.id, motivo: 'N307' });

  await s.enviar('agenda/espera_guardar', { nombre: `N307 ${marca}`, telefono: '809-555-0108', email: '', estudio: 'Consulta', notas: 'N307', preferencia: 'tarde', medico_id: null });
  const e = sql(`SELECT id || '|' || preferencia FROM agenda.lista_espera WHERE nombre = 'N307 ${marca}'`).split('|');
  expect(e[1]).toBe('tarde');
  await s.enviar('agenda/espera_estado', { id: Number(e[0]), estado: 'descartado' });

  const antes = { meta: cfg('agenda_meta_citas_dia'), a: cfg('cierre_auto'), h: cfg('cierre_auto_hora'), m: cfg('cierre_auto_montos') };
  await s.enviar('agenda/resumen_meta', { meta: 17 });
  await s.enviar('agenda/cierre_auto', { activo: false, hora: '19:45', montos: true });
  expect([cfg('agenda_meta_citas_dia'), cfg('cierre_auto_hora'), cfg('cierre_auto_montos')]).toEqual(['17', '19:45', '1']);
  await s.enviar('agenda/resumen_meta', { meta: Number(antes.meta) || 0 });
  await s.enviar('agenda/cierre_auto', { activo: antes.a === '1', hora: antes.h || '18:00', montos: antes.m === '1' });
  await s.enviar('agenda/cierre_impreso', { p: 'dia', desde: hoy, hasta: hoy, n: 1, todos: 1, filtros: '' });
});

test('Certificados, Plantillas y Avisos: idioma propio, correo, papelera y suscripción', async ({ request }) => {
  const s = await sesion(request);
  const cod = `q${'abcdefghijklmnopqrstuvwxyz'[Number(marca) % 26]}${'abcdefghijklmnopqrstuvwxyz'[Math.floor(Number(marca) / 26) % 26]}`;
  await s.enviar('certificados/idioma_crear', { codigo: cod, nombre: 'N307', nombre_es: 'N307', bandera: 'FR', traducir: false, base: { etiquetas: { a: 'Uno' }, frases: {}, nacionalidad: {}, especialidad: {}, plantillas: {} } });
  await s.enviar('certificados/idioma_guardar', { codigo: cod, nombre: 'N307', nombre_es: 'N307 bis', bandera: 'FR', textos: { etiquetas: { a: 'Dos' }, frases: { b: 'Tres' } } });
  expect(sql(`SELECT concat_ws('|', nombre_es, textos->'etiquetas'->>'a', textos->'frases'->>'b') FROM documentos.certificado_idiomas WHERE codigo = '${cod}'`)).toBe('N307 bis|Dos|Tres');
  await s.enviar('certificados/plantilla', { tipo: 'escolar', idioma: cod, contenido_base: 'Texto N307' });
  expect(sql(`SELECT contenido_base FROM documentos.certificado_plantillas WHERE idioma = '${cod}' AND tipo_certificado = 'escolar' AND activo`)).toBe('Texto N307');
  await s.enviar('certificados/idioma_borrar', { codigo: cod });

  const r = await s.enviar<{ ok: true; guardadas: number }>('plantillas/guardar', { ajustes: {}, plantillas: [{ id: 0, clave: '', nombre: `N307 ${marca}`, icono: 'x', texto: 'Reposo N307', color: '#112233', simbolo: '', titulo: 'N307', activo: true, orden: 9, ambito: 'recetas' }] });
  expect(r.guardadas).toBe(1);
  const pid = Number(sql(`SELECT id FROM documentos.indicacion_plantillas WHERE nombre = 'N307 ${marca}'`));
  expect((await s.enviar<{ eliminadas: number }>('plantillas/guardar', { ajustes: {}, plantillas: [{ id: pid, clave: '', nombre: 'x', borrar: true }] })).eliminadas).toBe(1);

  await s.enviar('avisos/push_suscribir', { endpoint: 'https://ejemplo.invalid/x', keys: { p256dh: 'a', auth: 'b' }, expirationTime: null }, 400);
  await s.enviar('avisos/asignar', { usuario_id: 99999999, perfil_id: 0 }, 404);
  await s.enviar('papelera/borrar_paciente_prueba', { id: {}, nombre: 'x' }, 403);
  for (const x of ['agenda', 'certificados']) await s.enviar(`${x}/no_existe`, {}, 404);
});
