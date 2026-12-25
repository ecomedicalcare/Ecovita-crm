import type { ReactNode } from 'react';
import { SISTEMAS, VIAS, svDe, type ConsultaHistoria, type MedConsulta } from '@ecovita/shared';
import { SignosVitales, fecha, fechaHora } from '@/kit';
import { SeccionPanel } from '@/components/ecognia/Bloques';
import { tipoI } from '../../historia/util';

/** Una consulta para leer (finalizada o de otra fecha): solo lo que tiene algo escrito. */
const Texto = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <div className="grid gap-2 text-sm"><b className="text-xs font-semibold text-muted-foreground">{titulo}</b><div className="break-words whitespace-pre-line">{children}</div></div>
);

export function Lectura({ c, meds, adendas = [] }: { c: ConsultaHistoria; meds?: MedConsulta[]; adendas?: { id: number; texto: string; autor_nombre: string | null; created_at: string }[] }) {
  const sv = c.signos ? svDe('historia', c.signos) : null;
  const bloque = (titulo: string, icono: string, campos: [string, ReactNode][]) => {
    const con = campos.filter(([, v]) => (typeof v === 'string' ? v.trim() : v));
    return con.length > 0 && <SeccionPanel titulo={titulo} icono={icono} className="gap-4">{con.map(([t, v]) => <Texto key={t} titulo={t}>{v}</Texto>)}</SeccionPanel>;
  };
  const dx = [c.diagnostico_cie10, c.diagnostico_nombre].filter(Boolean).join(' · ');
  return (
    <div className="grid gap-6">
      {bloque(tipoI(c.tipo_consulta).l, 'message-square-heart', [['Motivo de consulta', c.motivo_consulta], ['Tiempo de evolución', c.tiempo_evolucion], ['Enfermedad actual', c.enfermedad_actual], ['Revisión por sistemas', c.revision_sistemas]])}
      {sv && Object.keys(sv).length > 0 && <SeccionPanel titulo="Signos vitales" icono="heart-pulse" className="gap-4"><SignosVitales signos={sv} /></SeccionPanel>}
      {bloque('Examen físico', 'scan-heart', [['Hallazgos generales', c.examen_fisico], ...Object.entries(SISTEMAS).map(([k, x]): [string, ReactNode] => [x[0], c.examen_sistemas[k]])])}
      {bloque('Diagnóstico', 'target', [[c.tipo_diagnostico === 'definitivo' ? 'Principal, definitivo' : 'Principal, presuntivo', dx], ['Otros diagnósticos', c.diagnosticos_otros.map((o) => [o.cie10, o.nombre].filter(Boolean).join(' · ')).join('\n')]])}
      {bloque('Plan y medicamentos', 'clipboard-pen-line', [
        ['Plan de tratamiento', c.plan_tratamiento],
        ['Medicamentos', (meds ?? []).map((m) => [m.medicamento, m.dosis, m.via && VIAS[m.via], m.frecuencia, m.duracion, m.indicaciones].filter(Boolean).join(' · ')).join('\n')],
        ['Indicaciones al paciente', c.indicaciones], ['Próximo control', c.proximo_control && fecha(c.proximo_control)], ['Notas privadas', c.ve_privadas && c.notas_privadas]])}
      {bloque('Adendas', 'message-square-plus', adendas.map((a): [string, ReactNode] => [`${fechaHora(a.created_at)} · ${a.autor_nombre ?? ''}`, a.texto]))}
    </div>
  );
}
