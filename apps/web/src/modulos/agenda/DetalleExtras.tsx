import { BotonEnlace } from '@/kit';
import { ALERTA } from './clasesPaneles';
import { AVANCE, DET, DOCS } from './clasesDetalle';
import type { CitaAgenda, ExtrasCita } from '@ecovita/shared';
import { Link } from 'react-router-dom';
import { Icono } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { dinero } from './util';

/**
 * ag-3 · piezas nuevas del panel de la cita (Carlos aprobó, 27-nov): la línea de tiempo del estado, la factura con su NCF y
 * sus notas de crédito, la sala o el equipo, quién agendó, lo clínico (PACS, evaluación, insumos, alergias) y el historial
 * en frases. Cada parte llega solo si el usuario tiene el permiso de verla (si no, viene null y no se pinta).
 */
const PASOS: [string, string][] = [['agendada', 'Agendada'], ['confirmada', 'Confirmada'], ['llego', 'Llegó'], ['atencion', 'En atención'], ['completada', 'Completada']];

export function LineaTiempo({ c }: { c: CitaAgenda }) {
  if (['cancelada', 'no_show'].includes(c.estado)) return null;
  const hecho = c.estado === 'completada' ? 4 : c.hora_inicio_atencion ? 3 : c.hora_llegada ? 2 : c.estado === 'confirmada' ? 1 : 0;
  return (
    <ol className={AVANCE.raiz} aria-label="Avance de la cita">
      {PASOS.map(([k, t], i) => <li key={k} className={AVANCE.paso(i <= hecho)} aria-current={i === hecho ? 'step' : undefined}><i aria-hidden="true" /><span>{t}</span></li>)}
    </ol>
  );
}

export function Documentos({ x }: { x: ExtrasCita | undefined }) {
  if (!x?.documentos?.length) return null;
  return (
    <ul className={DOCS}>
      {x.documentos.map((d) => (
        <li key={d.id} className={d.estado === 'anulada' ? 'is-off' : ''}>
          <Icono n={d.tipo === 'factura' ? 'file-text' : 'file-x'} />
          <span><b>{d.tipo === 'factura' ? 'Factura' : 'Nota de crédito'} {d.numero}</b><small>{d.ncf ? `NCF ${d.ncf} · ` : ''}{dinero(d.total)} · {d.estado.replace('_', ' ')}</small></span>
          <BotonEnlace variante="ghost" tamano="sm" href={`/ventas/${d.id}`}>{d.tipo === 'factura' ? 'Ver factura' : 'Ver nota'}</BotonEnlace>
        </li>))}
    </ul>
  );
}

export function Clinico({ x }: { x: ExtrasCita | undefined }) {
  if (!x) return null;
  const hay = !!(x.pacs?.length || x.evaluacion || x.insumos || x.alergias?.length);
  if (!hay) return null;
  return (
    <section className={DET.seccion}><h5><Icono n="stethoscope" /> Clínico</h5>
      {!!x.alergias?.length && <p className={ALERTA} role="note"><Icono n="triangle-alert" /> Alergias: {x.alergias.join(', ')}</p>}
      <ul className={DOCS}>
        {x.pacs?.map((p) => <li key={p.id}><Icono n="scan-line" /><span><b>PACS {p.numero}</b><small>{p.estudio || 'Estudio'} · {p.estado || 'solicitado'}</small>
          {p.mapeo_por_facturar && <Insignia tono="aviso" icono="file-clock" className="mt-1 w-fit">Mapeo vascular por facturar</Insignia>}</span>
          <BotonEnlace variante="ghost" tamano="sm" href={`/pacs/${p.id}`}>Ver estudio</BotonEnlace></li>)}
        {x.evaluacion && <li><Icono n="clipboard-check" /><span><b>Evaluación {x.evaluacion.codigo}</b><small>{x.evaluacion.estado}</small></span>
          <BotonEnlace variante="ghost" tamano="sm" href={`/evaluacion_medica/${x.evaluacion.id}`}>Ver evaluación</BotonEnlace></li>}
        {x.insumos && <li className={x.insumos.faltantes.length ? 'is-mal' : ''}><Icono n="package" /><span><b>Insumos {x.insumos.documentos.join(', ') || 'consumidos'}</b>
          <small>{x.insumos.faltantes.length ? `Faltaron: ${x.insumos.faltantes.join(', ')}` : 'Descontados del inventario'}</small></span></li>}
      </ul>
    </section>
  );
}

/** El historial en frases («Cobró y completó») en vez de las claves internas («cobrar → completada»). */
const ACC: Record<string, string> = { crear: 'Agendó', editar: 'Editó', mover: 'Movió', cobrar: 'Cobró', anular_cobro: 'Anuló el cobro', corregir_cobro: 'Corrigió el cobro',
  llegada: 'Marcó la llegada', atencion: 'Pasó a atención', deshacer: 'Deshizo un paso', eliminar: 'Mandó a la papelera', papelera: 'Mandó a la papelera', restaurar: 'Restauró', vincular_paciente: 'Vinculó al paciente',
  nota_credito: 'Nota de crédito', flujo: 'Cambió el paso de atención' };
const EST: Record<string, string> = { pendiente: 'pendiente', confirmada: 'confirmó', completada: 'completó', cancelada: 'canceló', no_show: 'marcó «no se presentó»' };
export function frase(accion: string, nuevo: string | null) {
  if (accion === 'cambiar_estado' && nuevo) return nuevo === 'pendiente' ? 'Volvió a pendiente' : `${EST[nuevo]?.[0]?.toUpperCase() ?? ''}${EST[nuevo]?.slice(1) ?? nuevo}`;
  const base = ACC[accion] ?? accion.replace(/_/g, ' ');
  return accion === 'cobrar' && nuevo === 'completada' ? 'Cobró y completó' : accion === 'nota_credito' && nuevo === 'pendiente' ? 'Nota de crédito: volvió a pendiente' : base;
}
