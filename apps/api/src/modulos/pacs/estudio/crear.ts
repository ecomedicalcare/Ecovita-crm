import { MODALIDADES_PACS, PRIORIDADES_PACS, type ModalidadPacs, type PrioridadPacs } from '@ecovita/shared';
import { tx, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id, log, puede, s, texto, type Entrada, type Quien } from '../comun';
import { numeroEstudio } from './numero';
import { ladoDe } from './candado';
import { avisarUrgente } from './urgente';
import { exigirPuertaConOrden } from '../../clinico/barrera';

/**
 * crear_estudio del CRM: valida paciente activo, modalidad y tipo; número MOD-AÑO-000001; vigencia de las imágenes
 * (90, 180 o 365 días) y aviso por correo si es urgente. Corrige del CRM: el radiólogo debe existir y estar activo,
 * y «urgente» se respeta también cuando la prioridad es urgente o STAT (el CRM solo lo hacía desde la pantalla).
 */
export async function crearEstudio(q: Quien, i: Entrada, p: Peticion): Promise<{ id: number; numero: string; msg: string }> {
  exigir(puede(q, 'puede_crear_pacs'), 'No tienes permiso para crear estudios.');
  await exigirPuertaConOrden('el estudio'); // fin-13 (H2)
  const pac = id(i.paciente_id);
  const modalidad = s(i.modalidad).toUpperCase() as ModalidadPacs;
  const tipo = texto(i.tipo_estudio, 140);
  if (!pac) throw err('Selecciona un paciente.');
  if (!tipo) throw err('El tipo de estudio es obligatorio.');
  if (!MODALIDADES_PACS.includes(modalidad)) throw err('Modalidad inválida.');
  const prioridad: PrioridadPacs = (PRIORIDADES_PACS as readonly string[]).includes(s(i.prioridad)) ? (s(i.prioridad) as PrioridadPacs) : 'normal';
  const urgente = i.urgente === true || s(i.urgente) === '1' || prioridad !== 'normal';
  const vig = [90, 180, 365].includes(Number(i.imagenes_vigencia_dias)) ? Number(i.imagenes_vigencia_dias) : null;
  const paciente = await uno<{ nombre: string }>(`SELECT trim(nombre || ' ' || coalesce(apellido, '')) AS nombre FROM clinico.pacientes
    WHERE id = :id AND coalesce(activo, true) AND deleted_at IS NULL`, { id: pac });
  if (!paciente) throw err('Paciente no válido.');
  const med = id(i.medico_interpreta_id) || null;
  if (med && !(await uno('SELECT 1 FROM clinico.medicos WHERE id = :m AND coalesce(activo, true) AND deleted_at IS NULL', { m: med }))) throw err('El radiólogo elegido no está activo.');
  const r = await tx(async (c) => {
    const numero = await numeroEstudio(modalidad, c);
    const n = await uno<{ id: number }>(`INSERT INTO pacs.estudios (numero_estudio, paciente_id, medico_solicitante_texto, medico_interpreta_id, modalidad, tipo_estudio,
        region_anatomica, lado, indicacion_clinica, urgente, estado, prioridad, fecha_solicitud, equipo_utilizado, notas_tecnico, total_imagenes,
        imagenes_vigencia_dias, imagenes_expires_at, creado_por, creado_en, actualizado_en)
      VALUES (:num, :pac, :sol, :med, :mod, :tipo, :reg, :lado, :ind, :urg, 'solicitado', :pri, now(), :eq, :nt, 0, :vig,
        CASE WHEN :vig::int IS NULL THEN NULL ELSE now() + make_interval(days => :vig::int) END, :u, now(), now()) RETURNING id::int`,
    { num: numero, pac, sol: texto(i.medico_solicitante_texto, 150) || null, med, mod: modalidad, tipo, reg: texto(i.region_anatomica, 140), lado: ladoDe(i.lado),
      ind: texto(i.indicacion_clinica, 4000), urg: urgente, pri: prioridad, eq: texto(i.equipo_utilizado, 120), nt: texto(i.notas_tecnico, 4000), vig, u: q.uid }, c);
    return { id: n!.id, numero };
  });
  await log(q, 'pacs_crear', `Estudio ${r.numero} creado`, p, r.id);
  if (urgente) void avisarUrgente(q, p, { id: r.id, numero: r.numero, paciente: paciente.nombre, tipo, modalidad });
  return { ...r, msg: `Estudio ${r.numero} creado correctamente.` };
}
