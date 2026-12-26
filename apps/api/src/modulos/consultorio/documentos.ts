import type { DocConsulta, DocumentosConsulta } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { DESDE_MED, pacientes, SQL_MEDICO } from '../certificados/leer';
import { TIPO } from '../certificados/detalle';
import { tiposDoc } from '../docmed/tipos';
import { fechaSql } from '../historia/util';
import { puede, type Quien } from '../historia/comun';
import { consultaMia } from './comun';

/** Documentos emitidos desde la consulta (con-4) y lo que ya trae puesto uno nuevo: su médico, el paciente y la hora de llegada. */
const ICONO: Record<string, string> = { licencia: 'bed', asistencia: 'calendar-check' };

export async function documentosConsulta(q: Quien, id: number): Promise<DocumentosConsulta> {
  const c = await consultaMia(q, id);
  const ind = puede(q, 'puede_ver_indicaciones'), cer = puede(q, 'puede_ver_certificados'), eva = puede(q, 'puede_ver_evaluaciones');
  const [base, rec, certs, evals, tipos, med] = await Promise.all([
    uno<{ paciente: number; fecha: string; llegada: string | null }>(
      `SELECT h.paciente_id::int AS paciente, to_char(c.fecha_consulta, 'YYYY-MM-DD') AS fecha, to_char(ci.hora_llegada, 'HH24:MI') AS llegada FROM clinico.hc_consultas c
         JOIN clinico.historias_clinicas h ON h.id = c.historia_clinica_id LEFT JOIN agenda.citas ci ON ci.id = c.cita_id AND ci.deleted_at IS NULL WHERE c.id = :id`, { id }),
    ind ? sel<Record<string, unknown>>(`SELECT id::int, numero_indicacion AS numero, coalesce(tipo, 'general') AS tipo, ${fechaSql('creado_en')} AS fecha, estado FROM documentos.indicaciones
        WHERE consulta_id = :id AND deleted_at IS NULL ORDER BY creado_en, id`, { id }) : [],
    cer ? sel<Record<string, unknown>>(`SELECT id::int, numero_certificado AS numero, tipo_certificado AS tipo, ${fechaSql('creado_en')} AS fecha, estado FROM documentos.certificados
        WHERE consulta_id = :id AND deleted_at IS NULL ORDER BY creado_en, id`, { id }) : [],
    eva ? sel<Record<string, unknown>>(`SELECT id::int, codigo AS numero, ${fechaSql('creado_en')} AS fecha, estado FROM clinico.evaluaciones
        WHERE consulta_id = :id AND deleted_at IS NULL ORDER BY creado_en, id`, { id }) : [],
    tiposDoc(),
    c.medico_id ? uno<Record<string, unknown>>(`SELECT ${SQL_MEDICO} ${DESDE_MED} WHERE m.id = :m`, { m: c.medico_id }) : null,
  ]);
  const { paciente } = (await pacientes('', base!.paciente)) as unknown as { paciente: DocumentosConsulta['paciente'] };
  const fila = (r: Record<string, unknown>) => ({ id: Number(r.id), numero: String(r.numero ?? ''), fecha: String(r.fecha ?? ''), estado: String(r.estado ?? '') });
  const items: DocConsulta[] = [
    ...rec.map((r) => {
      const t = tipos.find((x) => x.clave === r.tipo) ?? tipos.find((x) => x.clave === 'general')!;
      return { ...fila(r), clase: 'indicacion' as const, tipo: t.clave, titulo: t.titulo, icono: t.ico, editar: puede(q, 'puede_editar_indicaciones') && r.estado !== 'anulada', imprimir: puede(q, 'puede_imprimir_indicaciones') };
    }),
    ...certs.map((r) => {
      const t = String(r.tipo);
      return { ...fila(r), clase: 'certificado' as const, tipo: t, titulo: ICONO[t] ? TIPO[t]! : `Certificado · ${TIPO[t] ?? t}`, icono: ICONO[t] ?? 'file-badge',
        editar: puede(q, 'puede_editar_certificados') && ['activo', 'borrador'].includes(String(r.estado)), imprimir: true };
    }),
    // fcu-3b: la evaluación ocupacional se abre en su formulario; la que aún no se firma cuenta como borrador
    ...evals.map((r) => ({ ...fila(r), estado: r.estado === 'finalizado' ? 'emitido' : 'borrador', clase: 'evaluacion' as const, tipo: 'evaluacion', titulo: 'Evaluación ocupacional',
      icono: 'clipboard-check', editar: puede(q, 'puede_crear_evaluaciones') && r.estado !== 'finalizado', imprimir: false })),
  ].sort((a, b) => a.fecha.localeCompare(b.fecha));
  return { items, paciente, medico: (med as DocumentosConsulta['medico']) ?? null, fecha: base!.fecha, llegada: base!.llegada,
    puede: { indicaciones: ind && puede(q, 'puede_crear_indicaciones'), certificados: cer && puede(q, 'puede_crear_certificados'),
      evaluaciones: eva && puede(q, 'puede_crear_evaluaciones') && puede(q, 'puede_atender_consultorio') } };
}
