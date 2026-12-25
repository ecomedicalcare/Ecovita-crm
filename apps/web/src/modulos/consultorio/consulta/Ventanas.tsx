import { useEffect, useState } from 'react';
import { esDeConsulta, type DocConsulta, type DocumentosConsulta } from '@ecovita/shared';
import { toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as cert from '../../certificados/api';
import { ModalDeConsulta } from '../../certificados/deConsulta/ModalDeConsulta';
import { ModalCert } from '../../certificados/modal/ModalCert';
import { verCert } from '../../certificados/pdf/archivo';
import * as docs from '../../docmed/api';
import { ModalEmitir, type PedidoEmitir } from '../../docmed/emitir/ModalEmitir';

/**
 * Las ventanas que emiten un documento desde la consulta (con-4). Son las mismas de Recetas, Órdenes y Certificados, con el
 * paciente y el médico fijos; se cargan solo al usarlas.
 */
export type NuevoDoc = 'receta' | 'orden' | 'referimiento' | 'certificado' | 'licencia' | 'asistencia';
export type Abierta = { nuevo: NuevoDoc; datos: DocumentosConsulta; dx: string; dxCie: string; meds: PedidoEmitir['meds'] } | { editar: DocConsulta; datos: DocumentosConsulta };
interface Props { consulta: number; v: Abierta; cerrar: () => void; alEmitir: () => void }

export default function Ventanas(p: Props) {
  const indicacion = 'nuevo' in p.v ? ['receta', 'orden', 'referimiento'].includes(p.v.nuevo) : p.v.editar.clase === 'indicacion';
  return indicacion ? <Indicaciones {...p} /> : <Certificados {...p} />;
}

/** Sin las opciones del módulo la ventana no puede abrir: se dice y se cierra. */
function useAviso(error: string | null, cerrar: () => void) {
  useEffect(() => { if (error) { toast('error', `No se pudo abrir la ventana. ${error}`); cerrar(); } }, [error]); // eslint-disable-line react-hooks/exhaustive-deps
}

function Indicaciones({ consulta, v, cerrar, alEmitir }: Props) {
  const { datos: op, error } = useConsulta(docs.CLAVE_OPC, docs.opciones);
  useAviso(error, cerrar);
  if (!op) return null;
  return <Emitir op={op} consulta={consulta} v={v} cerrar={cerrar} alEmitir={alEmitir} />;
}
function Emitir({ op, consulta, v, cerrar, alEmitir }: Props & { op: Awaited<ReturnType<typeof docs.opciones>> }) {
  const { paciente: x, medico } = v.datos;
  const liga = { id: consulta, medico: medico?.id ?? 0 };
  const pac = { id: x.id, nombre: `${x.nombre} ${x.apellido}`.trim(), cedula: x.cedula ?? '', edad: x.edad ?? null };
  const [pedido] = useState<PedidoEmitir>(() => ('editar' in v ? { editar: v.editar.id, consulta: liga }
    : { modo: v.nuevo === 'receta' ? 'receta' : 'indicacion', tipo: v.nuevo === 'referimiento' ? 'interconsulta' : undefined, pac, dx: v.dxCie, meds: v.nuevo === 'receta' ? v.meds : [], consulta: liga }));
  const ambito = 'editar' in v ? op.tipos.find((t) => t.clave === v.editar.tipo)?.ambito ?? 'recetas' : v.nuevo === 'receta' ? 'recetas' : 'ordenes';
  return <ModalEmitir ambito={ambito as docs.Ambito} op={op} pedido={pedido} onCerrar={cerrar}
    alEmitir={(ids, msg, w) => { toast('ok', msg); alEmitir(); if (w !== undefined) void docs.abrirPdf(ids, true, w); }} />;
}

function Certificados({ consulta, v, cerrar, alEmitir }: Props) {
  const { datos: op, error } = useConsulta(cert.CLAVE_OPC, cert.opciones);
  useAviso(error, cerrar);
  const { medico, paciente, fecha, llegada } = v.datos;
  const [pedido] = useState(() => ('editar' in v ? { modo: 'editar' as const, id: v.editar.id } : { modo: 'nuevo' as const, consulta: { id: consulta, medico: medico!, paciente, dx: v.dx } }));
  if (!op) return null;
  const listo = (id: number, msg: string, w?: Window | null) => { toast('ok', msg); alEmitir(); if (w !== undefined) void verCert([id], w).catch((e: Error) => toast('error', e.message)); };
  const tipo = 'editar' in v ? v.editar.tipo : v.nuevo;
  if (!esDeConsulta(tipo)) return <ModalCert pedido={pedido} op={op} onCerrar={cerrar} alEmitir={(id, msg, avisos, w) => { listo(id, msg, w); avisos.forEach((a) => toast('info', a)); }} />;
  const ahora = new Date(), hoy = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`;
  const salida = fecha === hoy ? `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}` : '';
  return <ModalDeConsulta op={op} onCerrar={cerrar} alGuardar={listo}
    pedido={'editar' in v ? { editar: v.editar.id } : { tipo, consulta, medico: medico!, paciente, dx: v.dx, fecha, llegada, salida }} />;
}
