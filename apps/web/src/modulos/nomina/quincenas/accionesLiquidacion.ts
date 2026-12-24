import type { DetallePeriodo } from '@ecovita/shared';
import { confirmar, toast } from '@/kit';
import { anularLiquidacion, dgtLiquidacion } from '../api';
import type { SalidaDe } from '../ModalSalida';
import { hacer, hoyRD } from '../novedades/comun';
import { imprimirLiquidacion, type DocLiquidacion } from './imprimirLiquidacion';

/**
 * Las acciones propias de la liquidación (nom-8) en el menú ⋯ del detalle: corregir los datos, los dos documentos,
 * anotar la comunicación a Trabajo y anular (D9). Imprimir y anotar quedan en la bitácora.
 */
type Item = { ico: string; txt: string; fn: () => void; danger?: boolean };

export function itemsLiquidacion(d: DetallePeriodo, editar: boolean, corregir: (s: SalidaDe) => void, volver: () => void): Item[] {
  const l = d.liquidacion, pl = d.permisosLiquidacion;
  if (!l) return [];
  const id = d.periodo.id;
  const imprimir = (cual: DocLiquidacion) => () => void imprimirLiquidacion(id, cual).catch((x: Error) => toast('error', x.message));
  const anotar = async () => {
    const r = await confirmar({ title: 'Comunicación a Trabajo', text: '¿Qué día se entregó la comunicación al Ministerio de Trabajo?', icon: 'question',
      confirmButtonText: 'Anotar', input: 'date' as const, inputValue: hoyRD(), inputValidator: (v: string) => (v ? null : 'Elige la fecha.') });
    if (r.isConfirmed) await hacer(() => dgtLiquidacion(id, String(r.value)));
  };
  const anular = async () => {
    const r = await confirmar({ title: `¿Anular la liquidación de ${l.nombre}?`, icon: 'warning', confirmButtonText: 'Anular liquidación',
      text: 'Se borra el cálculo y la salida: el empleado sigue activo.', input: 'textarea' as const, inputLabel: 'Nota', inputPlaceholder: 'Por qué…',
      inputValidator: (v: string) => (v.trim().length < 10 ? 'Escribe la nota (al menos 10 letras).' : null) });
    if (r.isConfirmed) await hacer(() => anularLiquidacion(id, String(r.value ?? '').trim(), volver));
  };
  return [
    ...(editar && pl?.editar ? [{ ico: 'pencil', txt: 'Corregir los datos de la salida', fn: () => corregir({ empleado: l.empleadoId, nombre: l.nombre, periodo: id, actual: l }) }] : []),
    ...(l.plazos.dgt ? [{ ico: 'landmark', txt: 'Comunicación a Trabajo (PDF)', fn: imprimir('dgt') }] : []),
    { ico: 'file-signature', txt: 'Recibo de descargo (PDF)', fn: imprimir('descargo') },
    ...(editar && l.plazos.dgt && !l.plazos.dgtComunicada ? [{ ico: 'calendar-check', txt: 'Anotar la comunicación a Trabajo', fn: () => void anotar() }] : []),
    ...(editar && pl?.anular ? [{ ico: 'ban', txt: 'Anular la liquidación', danger: true, fn: () => void anular() }] : []),
  ];
}
