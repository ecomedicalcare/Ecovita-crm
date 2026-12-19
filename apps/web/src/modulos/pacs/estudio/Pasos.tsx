import { ESTADO_PACS, type EstadoPacs, type EstudioPacs } from '@ecovita/shared';
import { Boton, confirmar, fechaHora, toast } from '@/kit';
import { Pasos as PasosKit, type Paso } from '@/components/ecognia/Pasos';
import * as api from '../api';

/**
 * Flujo del estudio (solicitado → entregado) con sus fechas y «Marcar» en los pasos siguientes; cancelado lo detiene.
 * Usa el Pasos del kit (ui-4 D3).
 */
const FLUJO: EstadoPacs[] = ['solicitado', 'en_proceso', 'completado', 'informado', 'entregado'];

export function Pasos({ e, puede, cambio }: { e: EstudioPacs; puede: boolean; cambio: () => void }) {
  const cancelado = e.estado === 'cancelado',
    act = FLUJO.indexOf(e.estado),
    avanza = puede && !['cancelado', 'entregado'].includes(e.estado);
  const fechas: Partial<Record<EstadoPacs, string | null>> = {
    solicitado: e.solicitado,
    completado: e.realizado,
    informado: e.informado,
    entregado: e.entregado,
  };
  const marcar = async (k: EstadoPacs) => {
    const l = ESTADO_PACS[k].l, mano = k === 'entregado';
    // pacs-m1 · PAC-10: «Entregado» a mano deja su entrega en la Actividad, con a quién se entregó
    const r = await confirmar({
      icon: 'question',
      title: `¿Marcar como «${l}»?`,
      text: mano ? 'Queda registrada la entrega en mano, con la fecha y quién la hizo.' : 'El flujo del estudio avanza y queda registrada la fecha.',
      ...(mano ? { input: 'text' as const, inputLabel: '¿A quién se entregó? (opcional)', inputPlaceholder: 'Ej.: al paciente, a su hija María', inputAttributes: { maxlength: '200' } } : {}),
      confirmButtonText: `Marcar como ${l}`,
    });
    if (!r.isConfirmed) return;
    try {
      const d = await api.enviar<{ msg: string }>('estado', { estudio_id: e.id, estado: k, ...(mano ? { destino: String(r.value ?? '').trim() } : {}) });
      toast('ok', d.msg);
      cambio();
    } catch (x) {
      toast('error', (x as Error).message);
    }
  };
  const pasos: Paso[] = FLUJO.map((k, i) => {
    const hecho = !cancelado && i <= act,
      f = fechas[k];
    return {
      t: ESTADO_PACS[k].l,
      estado: cancelado
        ? 'pendiente'
        : i < act || (i === act && i === FLUJO.length - 1)
          ? 'hecho'
          : i === act
            ? 'actual'
            : 'pendiente',
      nota: hecho && f ? fechaHora(f) : undefined,
      accion:
        avanza && i > act ? (
          <Boton
            tamano="sm"
            variante="ghost"
            icono="arrow-right"
            className="pointer-coarse:min-h-12"
            aria-label={`Marcar como ${ESTADO_PACS[k].l}`}
            onClick={() => void marcar(k)}
          >
            Marcar
          </Boton>
        ) : undefined,
    };
  });
  if (cancelado) pasos.push({ t: 'Cancelado', nota: 'El flujo está detenido', estado: 'detenido' });
  return (
    <PasosKit
      pasos={pasos}
      actual={cancelado ? pasos.length - 1 : act}
      etiqueta="Flujo del estudio"
      rotulo={cancelado ? 'Estudio cancelado' : `Estado: ${ESTADO_PACS[e.estado].l}`}
    />
  );
}
