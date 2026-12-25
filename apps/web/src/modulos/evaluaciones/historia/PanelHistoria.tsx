import { useEffect, useRef, useState } from 'react';
import type { EvalLinea, OpcionesEval } from '@ecovita/shared';
import { Boton, Cargando, Icono, Panel, Vacio, nf } from '@/kit';
import { Dato } from '@/components/ecognia/Bloques';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { APOYO } from '../clases';
import { documento, lapso, nombre, urlConsentimiento } from '../util';
import { Actual, Pie } from './Actual';
import { Linea, Mapa, diasDistintos } from './Linea';

/**
 * Panel lateral «Historia de evaluaciones» (como «Historia de imágenes» de PACS): la evaluación elegida arriba, cifras del
 * paciente, franja con el tiempo real entre evaluaciones y la línea de tiempo por año con sus notas y estudios.
 */
export interface PedidoHistoria { pid: number; evalId: number | null; nombre: string }

export function PanelHistoria({ pedido, op, onCerrar }: { pedido: PedidoHistoria | null; op: OpcionesEval; onCerrar: () => void }) {
  const k = pedido ? api.claveLinea(pedido.pid) : '';
  const { datos: d, error, recargar } = useConsulta(k, () => api.linea(k), { activa: !!pedido });
  const [sel, setSel] = useState<number | null>(null);
  const arriba = useRef<HTMLDivElement>(null);
  useEffect(() => { setSel(pedido?.evalId ?? null); }, [pedido]);
  const L = d?.evaluaciones ?? [];
  const actual = L.find((e) => e.id === sel) ?? L[0] ?? null;
  const reciente = L.find((e) => e.estado !== 'anulado') ?? L[0] ?? null;
  const p = d?.paciente;
  const meta = p && <>
    {documento(p) && <span><Icono n="id-card" /> {documento(p)}</span>}
    <span><Icono n="user-round" /> {p.edad != null ? `${p.edad} años` : 'Edad sin registrar'}{p.sexo === 'F' ? ' · Femenino' : p.sexo === 'M' ? ' · Masculino' : ''}</span>
    {p.telefono && <span><Icono n="phone" /> {p.telefono}</span>}
  </>;
  const elegir = (id: number) => { setSel(id); arriba.current?.scrollIntoView({ block: 'start' }); };
  return (
    <Panel abierto={!!pedido} onCerrar={onCerrar} antetitulo="Historia de evaluaciones" iconoAntetitulo="history" nombre={p ? nombre(p) : pedido?.nombre ?? 'Paciente'}
      meta={meta} ancho
      pie={actual && <Pie e={actual} crear={op.perm.crear} cons={actual.estado === 'finalizado' ? urlConsentimiento(actual, p?.id ?? 0, op) : null} />}>
      {error && !d ? <Vacio error icono="circle-x" titulo="No se pudo cargar la historia" detalle={String(error)} extra={<Boton variante="ghost" icono="rotate-ccw" onClick={recargar}>Reintentar</Boton>} />
        : !d ? <Cargando />
        : !L.length ? <Vacio icono="stethoscope" titulo="Sin evaluaciones activas" detalle="Las de este paciente están en la papelera." />
        : <div ref={arriba} className="flex min-w-0 flex-col gap-6">
          <Cifras L={L} />
          {diasDistintos(L) > 1 && <Mapa L={L} sel={actual?.id ?? 0} elegir={elegir} />}
          {actual && <Actual e={actual} reciente={reciente} volver={() => reciente && elegir(reciente.id)} />}
          {L.length === 1 ? <p className={APOYO}><Icono n="info" /> Esta es su primera evaluación en este centro.</p> : <Linea L={L} sel={actual?.id ?? 0} elegir={elegir} />}
        </div>}
    </Panel>
  );
}

function Cifras({ L }: { L: EvalLinea[] }) {
  const vig = L.filter((e) => e.estado === 'finalizado' && e.dias_restantes !== null && e.dias_restantes >= 0).length;
  const nN = L.reduce((t, e) => t + e.notas.length, 0), nA = L.reduce((t, e) => t + e.archivos.length, 0);
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <Dato etiqueta="Evaluaciones" valor={nf(L.length)} nota={L.length > 1 ? `en ${lapso(L[L.length - 1]!.creado, L[0]!.creado)}` : undefined} />
      <Dato etiqueta="Vigentes" valor={nf(vig)} />
      <Dato etiqueta="Notas" valor={nf(nN)} nota="de evolución" />
      <Dato etiqueta="Estudios" valor={nf(nA)} nota="cargados" />
    </div>
  );
}
