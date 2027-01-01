/**
 * pap-2 (Carlos, 1-ene-2027): lo que cada cosa arrastra al volver de la papelera. Se borra y se restaura con las acciones
 * reales del CRM: la cita con su reclamo a la ARS y su estudio, la alergia que contradice «Niega alergias», la evaluación
 * anulada y quien solo tiene un permiso. Datos FICTICIOS con la marca PAPE; al terminar se quitan de la base.
 */
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { sesion, type Sesion } from './api';

const sql = (q: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE!, '-c', q], { encoding: 'utf8' }).trim();
const inserta = (q: string) => Number(sql(`WITH z AS (${q} RETURNING id) SELECT id FROM z`));
const SOLO = 'pape-solo-pacientes';
const CITAS = "(SELECT id FROM agenda.citas WHERE nombre LIKE 'PAPE%')";
const LIMPIAR = `DELETE FROM sistema.configuracion WHERE clave = 'fin13_desde';
DELETE FROM pacs.estudios WHERE cita_id IN ${CITAS}; DELETE FROM clinico.evaluaciones WHERE codigo LIKE 'PAPE%';
DELETE FROM clinico.ordenes WHERE cita_id IN ${CITAS}; DELETE FROM finanzas.ars_reclamos WHERE cita_id IN ${CITAS};
DELETE FROM agenda.cita_estudios WHERE cita_id IN ${CITAS}; DELETE FROM agenda.historial_citas WHERE cita_id IN ${CITAS};
DELETE FROM agenda.citas WHERE nombre LIKE 'PAPE%'; DELETE FROM finanzas.ars WHERE nombre LIKE 'PAPE%';
DELETE FROM inventario.articulos WHERE codigo LIKE 'PAPE%'; DELETE FROM finanzas.contactos WHERE nombre LIKE 'PAPE%';
DELETE FROM finanzas.items WHERE codigo LIKE 'PAPE%'; DELETE FROM finanzas.item_subcategorias WHERE nombre LIKE 'PAPE%';
DELETE FROM clinico.hc_alergias WHERE agente LIKE 'PAPE%'; DELETE FROM clinico.historias_clinicas WHERE numero_expediente LIKE 'PAPE%';
DELETE FROM clinico.pacientes WHERE nombre LIKE 'PAPE%';`;
/** La API guarda los ajustes un minuto en memoria: al guardar uno cualquiera los vuelve a leer. */
const releerAjustes = (s: Sesion) => s.enviar('agenda/resumen_meta', { meta: 0 });
const nuevoPaciente = (apellido: string) => inserta(`INSERT INTO clinico.pacientes (nombre, apellido) VALUES ('PAPE Paciente', '${apellido}')`);

test.beforeAll(() => {
  sql(LIMPIAR);
  sql(`INSERT INTO seguridad.usuarios (usuario, email, nombre, rol, password_hash, password_cambiado_en) SELECT '${SOLO}', '${SOLO}@ejemplo.test', 'Solo pacientes', 'editor', password_hash, now()
    FROM seguridad.usuarios WHERE usuario = 'e2e' ON CONFLICT DO NOTHING;
    INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) SELECT id, 'puede_restaurar_pacientes' FROM seguridad.usuarios WHERE usuario = '${SOLO}' ON CONFLICT DO NOTHING;
    INSERT INTO sistema.eco_avisos (usuario_id, encendidos, bienvenida) SELECT id, false, now() FROM seguridad.usuarios WHERE usuario = '${SOLO}' ON CONFLICT (usuario_id) DO NOTHING`);
});
test.afterAll(() => sql(LIMPIAR));

test('la cita que paga la ARS vuelve con su reclamo, su orden y su estudio', async ({ request }) => {
  const s = await sesion(request);
  sql("INSERT INTO sistema.configuracion (clave, valor, tipo) VALUES ('fin13_desde', '2026-01-01', 'string')");
  try {
    await releerAjustes(s);
    const p = nuevoPaciente('Con ARS');
    const ars = inserta("INSERT INTO finanzas.ars (nombre) VALUES ('PAPE Seguro')");
    const sub = inserta("INSERT INTO finanzas.item_subcategorias (nombre, pacs_modalidad, servicio_clinico) VALUES ('PAPE Sonografías', 'ECO', 'imagen')");
    const item = inserta(`INSERT INTO finanzas.items (codigo, nombre, subcategoria_id) VALUES ('PAPE-ECO', 'PAPE sonografía', ${sub})`);
    const cita = inserta(`INSERT INTO agenda.citas (paciente_id, nombre, estudio, fecha, estado, ars_id, cobertura, costo_final) VALUES (${p}, 'PAPE con ARS', 'PAPE', now() - interval '1 hour', 'confirmada', ${ars}, 1500, 0)`);
    sql(`INSERT INTO agenda.cita_estudios (cita_id, item_id, estudio) VALUES (${cita}, ${item}, 'PAPE sonografía')`);
    const queda = () => ({
      reclamos: Number(sql(`SELECT count(*) FROM finanzas.ars_reclamos WHERE cita_id = ${cita} AND estado = 'por_reclamar' AND monto = 1500`)),
      ordenes: Number(sql(`SELECT count(*) FROM clinico.ordenes WHERE cita_id = ${cita} AND estado <> 'anulada'`)),
      estudios: Number(sql(`SELECT count(*) FROM pacs.estudios WHERE cita_id = ${cita} AND deleted_at IS NULL AND estado = 'solicitado'`)),
    });
    await s.enviar('agenda/estado', { id: cita, estado: 'completada' });
    expect(queda()).toEqual({ reclamos: 1, ordenes: 1, estudios: 1 });
    await s.enviar('agenda/eliminar', { id: cita, motivo: 'PAPE prueba' });
    expect(queda()).toEqual({ reclamos: 0, ordenes: 0, estudios: 0 });
    expect((await s.enviar('papelera/restaurar', { elementos: [{ tipo: 'cita', id: cita }] })).restaurados).toHaveLength(1);
    expect(queda()).toEqual({ reclamos: 1, ordenes: 1, estudios: 1 });
    // El «Deshacer» de la Agenda hace lo mismo
    await s.enviar('agenda/eliminar', { id: cita, motivo: 'PAPE prueba' });
    await s.enviar('agenda/restaurar', { id: cita });
    expect(queda()).toEqual({ reclamos: 1, ordenes: 1, estudios: 1 });
  } finally {
    sql("DELETE FROM sistema.configuracion WHERE clave = 'fin13_desde'");
    await releerAjustes(s);
  }
});

test('al volver una alergia, el expediente deja de decir «Niega alergias»', async ({ request }) => {
  const s = await sesion(request);
  const h = inserta(`INSERT INTO clinico.historias_clinicas (paciente_id, numero_expediente) VALUES (${nuevoPaciente('Alergia')}, 'PAPE-HC-A')`);
  const secciones = () => sql(`SELECT coalesce(secciones_no_aplica::text, '') FROM clinico.historias_clinicas WHERE id = ${h}`);
  const { id } = await s.enviar('historia/alergia_guardar', { hc_id: h, agente: 'PAPE penicilina', severidad: 'severa' });
  for (const volver of [() => s.enviar('papelera/restaurar', { elementos: [{ tipo: 'alergia', id }] }), () => s.enviar('historia/alergia_restaurar', { id })]) {
    await s.enviar('historia/alergia_eliminar', { id });
    await s.enviar('historia/no_aplica', { hc_id: h, seccion: 'alergias', valor: true });
    expect(secciones()).toContain('alergias');
    await volver();
    expect(secciones()).toBe('');
  }
});

test('una evaluación anulada vuelve aunque su orden esté anulada; un artículo no vuelve sin su proveedor', async ({ request }) => {
  const s = await sesion(request);
  const p = nuevoPaciente('Evaluación');
  const cita = inserta(`INSERT INTO agenda.citas (paciente_id, nombre, estudio, fecha, estado) VALUES (${p}, 'PAPE evaluación', 'PAPE', now() - interval '1 day', 'pendiente')`);
  const item = inserta("INSERT INTO finanzas.items (codigo, nombre) VALUES ('PAPE-EV', 'PAPE evaluación')");
  const ce = inserta(`INSERT INTO agenda.cita_estudios (cita_id, item_id, estudio) VALUES (${cita}, ${item}, 'PAPE')`);
  const evaluacion = (codigo: string, estado: string) => {
    const o = inserta(`INSERT INTO clinico.ordenes (servicio, origen, paciente_id, cita_id, cita_estudio_id, estado) VALUES ('evaluacion', 'ars', ${p}, ${cita}, ${ce}, 'anulada')`);
    return inserta(`INSERT INTO clinico.evaluaciones (paciente_id, codigo, estado, orden_id, deleted_at) VALUES (${p}, '${codigo}', '${estado}', ${o}, now())`);
  };
  const pide = (tipo: string, id: number) => request.post('/api/papelera/restaurar', { headers: s.headers, data: { elementos: [{ tipo, id }] } });
  expect((await pide('evaluacion', evaluacion('PAPE-EV1', 'anulado'))).status()).toBe(200);
  const abierta = await pide('evaluacion', evaluacion('PAPE-EV2', 'solicitada'));
  expect(abierta.status()).toBe(409);
  expect((await abierta.json()).error).toContain('Su factura se anuló');
  // Inventario: primero el proveedor; en un lote va antes sin importar el orden
  const prov = inserta("INSERT INTO finanzas.contactos (nombre, deleted_at) VALUES ('PAPE Proveedor', now())");
  const art = inserta(`INSERT INTO inventario.articulos (codigo, nombre, proveedor_id, deleted_at) VALUES ('PAPE-AR', 'PAPE gasas', ${prov}, now())`);
  const solo = await pide('articulo', art);
  expect(solo.status()).toBe(409);
  expect((await solo.json()).error).toContain('proveedor está en la papelera');
  const r = await s.enviar('papelera/restaurar', { elementos: [{ tipo: 'articulo', id: art }, { tipo: 'contacto', id: prov }] });
  expect(r.fallidos).toEqual([]);
});

test('quien solo restaura pacientes recibe también la historia que volvió con el suyo', async ({ request }) => {
  const s = await sesion(request), m = await sesion(request, SOLO);
  const p = nuevoPaciente('Junto');
  const h = inserta(`INSERT INTO clinico.historias_clinicas (paciente_id, numero_expediente) VALUES (${p}, 'PAPE-HC-J')`);
  const ajena = inserta(`INSERT INTO clinico.historias_clinicas (paciente_id, numero_expediente, deleted_at) VALUES (${nuevoPaciente('Otro')}, 'PAPE-HC-O', now())`);
  await s.enviar('pacientes/papelera', { ids: [p], motivo: 'PAPE prueba' });
  const r = await m.enviar('papelera/restaurar', { elementos: [{ tipo: 'historia', id: h }, { tipo: 'historia', id: ajena }, { tipo: 'paciente', id: p }] });
  expect(r.restaurados.map((x: { id: number }) => x.id).sort()).toEqual([h, p].sort());
  expect(r.fallidos).toMatchObject([{ tipo: 'historia', id: ajena }]);
});
