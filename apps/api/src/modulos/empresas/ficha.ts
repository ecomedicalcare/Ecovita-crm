import type { EmpresaFila, FichaEmp } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import { permisosEmp, type Quien } from './acceso';
import { COLS, normal } from './lista';
import { logoPara } from './extra';

/** Ficha (empresas.php › modo ver): datos, indicadores, empleados vinculados, últimas 30 evaluaciones y correos enviados. */
export async function fichaEmp(q: Quien, id: number): Promise<FichaEmp> {
  const e = await uno<EmpresaFila & Record<string, unknown>>(`SELECT ${COLS}, coalesce(e.telefono, '') AS telefono, coalesce(e.direccion, '') AS direccion,
      coalesce(e.notas, '') AS notas, coalesce(e.contacto_email, '') AS contacto_email, coalesce(e.contacto_telefono, '') AS contacto_telefono,
      to_char(e.creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS creado_en
    FROM ocupacional.empresas e WHERE e.id = :id AND e.deleted_at IS NULL`, { id });
  if (!e) throw new HttpError(404, 'Empresa no encontrada.', 'no_encontrado');
  const [st] = await sel<{ ev: number; fin: number; bor: number }>(`SELECT count(*)::int AS ev, count(*) FILTER (WHERE estado = 'finalizado')::int AS fin,
      count(*) FILTER (WHERE estado = 'borrador')::int AS bor FROM clinico.evaluaciones WHERE empresa_id = :id AND deleted_at IS NULL`, { id });
  const perm = permisosEmp(q);
  const pacientes = await sel<FichaEmp['pacientes'][number]>(`SELECT id::int, trim(nombre || ' ' || coalesce(apellido, '')) AS nombre, coalesce(codigo, '') AS codigo,
      coalesce(cedula, pasaporte, '') AS cedula, coalesce(cargo, '') AS cargo, coalesce(area, '') AS area
    FROM clinico.pacientes WHERE empresa_id = :id AND coalesce(activo, true) AND deleted_at IS NULL ORDER BY apellido, nombre`, { id });
  const evals = perm.evaluaciones ? await sel<FichaEmp['evals'][number]>(`SELECT v.id::int, coalesce(v.codigo, '') AS codigo, coalesce(v.estado, 'borrador') AS estado,
      to_char(v.creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS fecha, trim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellido, '')) AS paciente
    FROM clinico.evaluaciones v LEFT JOIN clinico.pacientes p ON p.id = v.paciente_id
    WHERE v.empresa_id = :id AND v.deleted_at IS NULL ORDER BY v.creado_en DESC NULLS LAST LIMIT 30`, { id }) : [];
  const envios = perm.correo ? await sel<FichaEmp['envios'][number]>(`SELECT to_char(c.creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS fecha,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = c.enviado_por), '') AS por,
      coalesce(c.destinatarios, '') AS para, coalesce(c.asunto, '') AS asunto, coalesce(c.adjunto_reporte, false) AS reporte,
      coalesce(c.adjuntas_evaluaciones, 0)::int AS evaluaciones, coalesce(c.ok, false) AS ok, coalesce(c.detalle, '') AS detalle
    FROM ocupacional.correos_enviados c WHERE c.empresa_id = :id AND c.deleted_at IS NULL ORDER BY c.creado_en DESC NULLS LAST LIMIT 30`, { id }) : [];
  return {
    empresa: { ...normal(e), logo: await logoPara(e.logo), telefono: String(e.telefono), direccion: String(e.direccion), notas: String(e.notas), contacto_email: String(e.contacto_email),
      contacto_telefono: String(e.contacto_telefono), creado_en: (e.creado_en as string) ?? null },
    stats: { vinculados: e.vinculados, evaluaciones: st!.ev, finalizadas: st!.fin, borradores: st!.bor }, pacientes, evals, envios, perm,
  };
}

/** Datos para el formulario de edición (get_empresa). */
export async function datosEmp(id: number) {
  const r = await uno<Record<string, unknown>>(`SELECT nombre, coalesce(nombre_comercial, '') AS nombre_comercial, coalesce(rnc, '') AS rnc, coalesce(sector, '') AS sector,
      cantidad_empleados, coalesce(telefono, '') AS telefono, coalesce(email, '') AS email, coalesce(contacto_nombre, '') AS contacto_nombre,
      coalesce(contacto_cargo, '') AS contacto_cargo, coalesce(contacto_email, '') AS contacto_email, coalesce(contacto_telefono, '') AS contacto_telefono,
      coalesce(direccion, '') AS direccion, coalesce(notas, '') AS notas FROM ocupacional.empresas WHERE id = :id AND deleted_at IS NULL`, { id });
  if (!r) throw new HttpError(404, 'Empresa no encontrada.', 'no_encontrado');
  return { ...r, cantidad_empleados: r.cantidad_empleados == null ? null : Number(r.cantidad_empleados) };
}
