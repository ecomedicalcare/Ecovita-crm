import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { err, exigir, fechaSql, log, nombreMedico, puede, type Quien } from './comun';
import { esperaSchema } from '@ecovita/shared';

/** Lista de espera (apiListaEspera · apiListaEsperaGuardar · apiListaEsperaEstado): quién espera un hueco y su preferencia. */
type In = Record<string, unknown>;
const t = (v: unknown, max = 255) => [...String(v ?? '').trim()].slice(0, max).join('');

export async function listaEspera() {
  return (await sel<Record<string, unknown>>(`SELECT le.id, le.cita_id, le.paciente_id, le.nombre, le.telefono, le.email, le.estudio, le.medico_id, le.preferencia, le.notas, le.estado,
      ${fechaSql('le.creado_en')} AS creado, ${fechaSql('c.fecha')} AS cita_fecha, m.nombre AS m_nombre, m.apellido AS m_apellido, m.sexo AS m_sexo
     FROM agenda.lista_espera le LEFT JOIN agenda.citas c ON c.id = le.cita_id LEFT JOIN clinico.medicos m ON m.id = le.medico_id
    WHERE le.deleted_at IS NULL AND le.estado IN ('esperando','contactado') ORDER BY le.estado = 'contactado', le.creado_en LIMIT 100`))
    .map((r) => ({ id: Number(r.id), cita_id: r.cita_id ? Number(r.cita_id) : null, paciente_id: r.paciente_id ? Number(r.paciente_id) : null, nombre: String(r.nombre ?? ''),
      telefono: (r.telefono as string) ?? null, email: (r.email as string) ?? null, estudio: (r.estudio as string) ?? null, medico_id: r.medico_id ? Number(r.medico_id) : null,
      medico: nombreMedico({ nombre: r.m_nombre, apellido: r.m_apellido, sexo: r.m_sexo }), preferencia: String(r.preferencia ?? 'cualquiera'), notas: (r.notas as string) ?? null,
      estado: String(r.estado), creado: String(r.creado ?? ''), cita_fecha: (r.cita_fecha as string) ?? null }));
}

export async function guardarEspera(q: Quien, i: In, p: Peticion) {
  exigir(puede(q, 'puede_crear_citas'), 'No tienes permiso para la lista de espera.');
  const id = Number(i.id) || 0;
  const v = { nombre: t(i.nombre, 160), telefono: t(i.telefono, 30) || null, email: t(i.email, 160) || null, estudio: t(i.estudio) || null, notas: t(i.notas, 500) || null,
    preferencia: ['manana', 'tarde'].includes(String(i.preferencia)) ? String(i.preferencia) : 'cualquiera', medico_id: Number(i.medico_id) || null,
    paciente_id: Number(i.paciente_id) || null };
  // Misma regla que la pantalla (esperaSchema de shared, FRM-006)
  const r = esperaSchema.safeParse({ nombre: v.nombre, telefono: v.telefono ?? '', email: v.email ?? '' });
  if (!r.success) throw err([...new Set(r.error.issues.map((x) => x.message))].join(' '));
  const cols = Object.keys(v);
  const nuevo = id
    ? ((await ej(`UPDATE agenda.lista_espera SET ${cols.map((k) => `${k} = :${k}`).join(', ')}, actualizado_en = now() WHERE id = :id AND deleted_at IS NULL`, { ...v, id })) ? id : 0)
    : Number((await uno<{ id: number }>(`INSERT INTO agenda.lista_espera (${cols.join(', ')}, estado, creado_por, creado_en) VALUES (${cols.map((k) => `:${k}`).join(', ')}, 'esperando', :u, now()) RETURNING id`, { ...v, u: q.uid }))!.id);
  if (!nuevo) throw err('No se encontró ese registro.', 404, 'no_encontrado');
  await log(q, 'lista_espera', `${id ? 'Editado' : 'Agregado'} #${nuevo}: ${v.nombre}`, p, nuevo);
  return { ok: true as const, id: nuevo, msg: id ? 'Lista de espera actualizada.' : `${v.nombre} quedó en la lista de espera.` };
}

export async function estadoEspera(q: Quien, i: In, p: Peticion) {
  exigir(puede(q, 'puede_crear_citas'), 'No tienes permiso para la lista de espera.');
  const id = Number(i.id) || 0;
  const estado = String(i.estado ?? '');
  if (!id || !['esperando', 'contactado', 'agendado', 'descartado'].includes(estado)) throw err('Datos inválidos.');
  if (!(await ej('UPDATE agenda.lista_espera SET estado = :e, actualizado_en = now() WHERE id = :id AND deleted_at IS NULL', { e: estado, id }))) throw err('No se encontró ese registro.', 404, 'no_encontrado');
  await log(q, 'lista_espera_estado', `#${id} → ${estado}`, p, id);
  return { ok: true as const, msg: { contactado: 'Marcado como contactado.', agendado: 'Marcado como agendado.', descartado: 'Quitado de la lista.', esperando: 'De vuelta en espera.' }[estado]! };
}
