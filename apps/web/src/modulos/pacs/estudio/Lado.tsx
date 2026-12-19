import type { ActividadPacs, EstudioPacs } from '@ecovita/shared';
import { Icono, fechaHora, FalloLinea } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { TagModal, nombreMed } from '../comun/piezas';
import { CampoLado } from './CampoLado';

/** Columna derecha del estudio: «Datos del estudio» (la referencia se refleja en vivo) y «Actividad» (firmas y entregas). */
export function Datos({ e, sol, ind, editarLado = false, cambio = () => undefined }: { e: EstudioPacs; sol: string; ind: string; editarLado?: boolean; cambio?: () => void }) {
  return (
    <section className="ck-card px-sec">
      <h2 className="px-sec__t"><Icono n="file-text" /> Datos del estudio</h2>
      <div className="ck-kvgrid">
        <div className="ck-kv"><span>Modalidad</span><b><TagModal m={e.modalidad} /></b></div>
        <div className="ck-kv"><span>Prioridad</span><b>{e.urgente ? <span className="px-urgtxt">Urgente</span> : e.prioridad === 'stat' ? 'STAT' : e.prioridad === 'urgente' ? 'Urgente' : 'Normal'}</b></div>
        {e.region && <div className="ck-kv ck-kv--wide"><span>Región anatómica</span><b>{e.region}</b></div>}
        <div className="ck-kv ck-kv--wide"><span>Lado</span><CampoLado e={e} editable={editarLado} cambio={cambio} /></div>
        <div className="ck-kv ck-kv--wide"><span>Médico solicitante</span><b>{sol || '—'}</b></div>
        <div className="ck-kv ck-kv--wide"><span>Radiólogo</span><b>{e.interpreta ? <>{nombreMed(e.interpreta.nombre, e.interpreta.sexo)}{e.interpreta.esp && <small className="px-sub">{e.interpreta.esp}</small>}</> : <span className="ck-muted">Sin asignar</span>}</b></div>
        {e.equipo && <div className="ck-kv ck-kv--wide"><span>Equipo</span><b>{e.equipo}</b></div>}
        <div className="ck-kv"><span>Solicitado</span><b>{fechaHora(e.solicitado)}</b></div>
        <div className="ck-kv"><span>Realizado</span><b>{e.realizado ? fechaHora(e.realizado) : '—'}</b></div>
        {ind && <div className="ck-kv ck-kv--wide"><span>Indicación clínica</span><b className="px-pre">{ind}</b></div>}
        {e.notas_tecnico && <div className="ck-kv ck-kv--wide"><span>Notas del técnico</span><b className="px-pre">{e.notas_tecnico}</b></div>}
        {e.observaciones && <div className="ck-kv ck-kv--wide"><span>Observaciones</span><b className="px-pre">{e.observaciones}</b></div>}
      </div>
    </section>
  );
}

const META: Record<string, [string, string, (i: ActividadPacs) => string]> = {
  firma: ['badge-check', '#059669', (i) => `Informe firmado · versión ${i.version}`],
  email: ['mail', '#0891b2', (i) => `Enviado por correo${i.destino ? ` a ${i.destino}` : ''}`],
  whatsapp: ['message-circle', '#16a34a', (i) => `Enviado por WhatsApp${i.destino ? ` al ${i.destino}` : ''}`],
  descarga: ['download', '#7c3aed', () => 'PDF descargado'], impresion: ['printer', '#64748b', () => 'Informe impreso'],
};
// qr-2b: la primera descarga del paciente (portal o QR) deja su entrega, con el mismo color que «PDF descargado»
META.portal = ['qr-code', META.descarga![1], () => 'Descargado por el paciente (portal o QR)'];
// pacs-m1: «Entregado» a mano deja su entrega (en mano, retirado por un familiar…)
META.manual = ['hand', META.firma![1], (i) => i.destino || 'Entregado en mano'];
export function Actividad({ id }: { id: number }) {
  const k = api.claveActividad(id), { datos: d, error, recargar } = useConsulta(k, () => api.actividad(k));
  return (
    <section className="ck-card px-sec">
      <h2 className="px-sec__t"><Icono n="history" /> Actividad</h2>
      <ol className="px-timeline" tabIndex={0} aria-label="Actividad del estudio">
        {!d && error ? <li><FalloLinea mensaje="No se pudo cargar la actividad" onReintentar={recargar} /></li> : !d ? <li className="ck-muted">Cargando…</li> : !d.items.length ? <li className="px-timeline__vacio"><Icono n="history" /> Sin entregas ni firmas registradas todavía.</li>
          : d.items.map((i, n) => { const m = META[i.tipo] ?? ['circle', '#64748b', () => i.tipo]; return (
            <li key={n} style={{ ['--k' as string]: m[1] }}><span className="px-timeline__ico"><Icono n={m[0]} /></span>
              <div><b>{m[2](i)}</b><small>{fechaHora(i.fecha)}{i.detalle ? ` · ${i.detalle}` : ''}</small>{i.motivo && <small className="px-timeline__m">«{i.motivo}»</small>}</div></li>); })}
      </ol>
    </section>
  );
}
