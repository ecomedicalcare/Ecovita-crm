import type { ActividadPacs, EstudioPacs } from '@ecovita/shared';
import { EstadoCarga, LineaTiempo, fechaHora, type EventoTiempo } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { DatoPacs, SeccionPacs } from '../comun/Bloques';
import { SUB } from '../comun/clases';
import { TagModal, nombreMed } from '../comun/piezas';
import { CampoLado } from './CampoLado';

/** Columna derecha del estudio: «Datos del estudio» (la referencia se refleja en vivo) y «Actividad» (firmas y entregas). */
export function Datos({ e, sol, ind, editarLado = false, cambio = () => undefined }: { e: EstudioPacs; sol: string; ind: string; editarLado?: boolean; cambio?: () => void }) {
  return (
    <SeccionPacs titulo="Datos del estudio" icono="file-text">
      <dl className="m-0 grid grid-cols-2 gap-4">
        <DatoPacs t="Modalidad"><TagModal m={e.modalidad} /></DatoPacs>
        <DatoPacs t="Prioridad">{e.urgente ? <Insignia tono="peligro" icono="siren">Urgente</Insignia> : e.prioridad === 'stat' ? 'STAT' : e.prioridad === 'urgente' ? 'Urgente' : 'Normal'}</DatoPacs>
        {e.region && <DatoPacs t="Región anatómica" ancho>{e.region}</DatoPacs>}
        <DatoPacs t="Lado" ancho><CampoLado e={e} editable={editarLado} cambio={cambio} /></DatoPacs>
        <DatoPacs t="Médico solicitante" ancho>{sol || '—'}</DatoPacs>
        <DatoPacs t="Radiólogo" ancho>{e.interpreta ? <>{nombreMed(e.interpreta.nombre, e.interpreta.sexo)}{e.interpreta.esp && <small className={SUB}>{e.interpreta.esp}</small>}</> : <span className="text-muted-foreground">Sin asignar</span>}</DatoPacs>
        {e.equipo && <DatoPacs t="Equipo" ancho>{e.equipo}</DatoPacs>}
        <DatoPacs t="Solicitado">{fechaHora(e.solicitado)}</DatoPacs>
        <DatoPacs t="Realizado">{e.realizado ? fechaHora(e.realizado) : '—'}</DatoPacs>
        {ind && <DatoPacs t="Indicación clínica" ancho largo>{ind}</DatoPacs>}
        {e.notas_tecnico && <DatoPacs t="Notas del técnico" ancho largo>{e.notas_tecnico}</DatoPacs>}
        {e.observaciones && <DatoPacs t="Observaciones" ancho largo>{e.observaciones}</DatoPacs>}
      </dl>
    </SeccionPacs>
  );
}

const META: Record<string, [string, EventoTiempo['tono'], (i: ActividadPacs) => string]> = {
  firma: ['badge-check', 'ok', (i) => `Informe firmado · versión ${i.version}`],
  email: ['mail', 'info', (i) => `Enviado por correo${i.destino ? ` a ${i.destino}` : ''}`],
  whatsapp: ['message-circle', 'ok', (i) => `Enviado por WhatsApp${i.destino ? ` al ${i.destino}` : ''}`],
  descarga: ['download', 'info', () => 'PDF descargado'], impresion: ['printer', undefined, () => 'Informe impreso'],
  // qr-2b: la primera descarga del paciente (portal o QR) deja su entrega
  portal: ['qr-code', 'info', () => 'Descargado por el paciente (portal o QR)'],
  // pacs-m1: «Entregado» a mano deja su entrega (en mano, retirado por un familiar…)
  manual: ['hand', 'ok', (i) => i.destino || 'Entregado en mano'],
};

export function Actividad({ id }: { id: number }) {
  const k = api.claveActividad(id), q = useConsulta(k, () => api.actividad(k)), d = q.datos;
  const eventos: EventoTiempo[] = (d?.items ?? []).map((i) => {
    const m = META[i.tipo] ?? ['circle', undefined, () => i.tipo];
    return { icono: m[0], tono: m[1], titulo: m[2](i), fecha: fechaHora(i.fecha), detalle: [i.detalle, i.motivo && `«${i.motivo}»`].filter(Boolean).join(' · ') || undefined };
  });
  return (
    <SeccionPacs titulo="Actividad" icono="history">
      <EstadoCarga q={{ cargando: !d && !q.error, error: q.error, recargar: q.recargar }} secundario titulo="No se pudo cargar la actividad">
        <div className="max-h-88 overflow-auto scroll-fino" tabIndex={0} aria-label="Actividad del estudio">
          <LineaTiempo eventos={eventos} vacio="Sin entregas ni firmas registradas todavía." />
        </div>
      </EstadoCarga>
    </SeccionPacs>
  );
}
