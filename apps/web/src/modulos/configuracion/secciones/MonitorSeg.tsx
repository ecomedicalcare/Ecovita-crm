import { useEffect } from 'react';
import { BotonIcono, Icono, confirmar, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { Tarjeta } from '../empresa/piezas';

/**
 * Monitor de seguridad (cfg-seg-mon del CRM): se actualiza solo cada 30 s. KPIs, ingresos y fallos de 14 días, cuentas
 * bloqueadas (desbloquear), intentos recientes, redes con más fallos y sesiones activas (cerrar una o todas las de alguien).
 */
const hora = (iso: string) => (iso ? new Date(iso).toLocaleString('es-DO', { day: '2-digit', month: '2-digit', hour: 'numeric', minute: '2-digit' }) : '—');
const hace = (iso: string) => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : `hace ${Math.round(m / 60)} h`; };

export function MonitorSeg() {
  const { datos: d, recargar, error } = useConsulta(api.CLAVE_MONITOR, api.monitorSeg, { mantener: true });
  useEffect(() => { const t = window.setInterval(() => recargar(), 30_000); return () => window.clearInterval(t); }, [recargar]);
  const hacer = async (a: Parameters<typeof api.accionSeg>[0], id: number | string, pregunta?: string) => {
    if (pregunta && !(await confirmar({ title: pregunta, confirmButtonText: 'Sí, hacerlo' })).isConfirmed) return;
    try { const r = await api.accionSeg(a, id); toast(r.success === false ? 'error' : 'ok', r.mensaje ?? r.error ?? 'Listo.'); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  const max = Math.max(1, ...(d?.serie.map((x) => Math.max(x.fallos, x.ingresos)) ?? [1]));
  const delta = d ? d.kpi.fallos24 - d.kpi.fallosPrev : 0;
  return (
    <Tarjeta id="cfgSegMonitor" icono="radar" tinte="rose" titulo="Monitor de seguridad" desc={<>Se actualiza solo cada 30 segundos · {d ? `actualizado ${new Date(d.ahora).toLocaleTimeString('es-DO')}` : error ? 'no se pudo cargar' : 'cargando…'}</>}
      extra={<BotonIcono icono="refresh-cw" etiqueta="Actualizar ahora" onClick={() => recargar()} />}>
      {!d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : <>
        <div className="cfg-seg-kpis">
          <div className="cfg-seg-kpi" style={{ ['--k' as string]: '#e11d48' }}><Icono n="shield-alert" /><div><b>{nf(d.kpi.fallos24)}</b><span>Intentos fallidos · 24 h</span><small>{delta === 0 ? 'igual que ayer' : `${delta > 0 ? '+' : ''}${delta} vs. el día anterior`}</small></div></div>
          <div className="cfg-seg-kpi" style={{ ['--k' as string]: '#d97706' }}><Icono n="lock-keyhole" /><div><b>{nf(d.kpi.bloqueadas)}</b><span>Cuentas bloqueadas</span><small>por intentos fallidos</small></div></div>
          <div className="cfg-seg-kpi" style={{ ['--k' as string]: '#2563eb' }}><Icono n="monitor-smartphone" /><div><b>{nf(d.kpi.conectados)}</b><span>Personas conectadas</span><small>{nf(d.kpi.sesiones)} sesión(es) activas</small></div></div>
          <div className="cfg-seg-kpi" style={{ ['--k' as string]: '#7c3aed' }}><Icono n="smartphone" /><div><b>{nf(d.kpi.con2fa)}</b><span>Con verificación en 2 pasos</span><small>de {nf(d.kpi.activos)} cuentas activas</small></div></div>
        </div>
        {(d.sin2faExigido.length > 0 || d.kpi.pendientes > 0) && <p className="cfg-seg-alerta"><Icono n="triangle-alert" /><span>
          {d.sin2faExigido.length > 0 && <>Deben activar la verificación en 2 pasos y aún no la tienen: <b>{d.sin2faExigido.join(', ')}</b>. </>}
          {d.kpi.pendientes > 0 && <>Hay <b>{d.kpi.pendientes}</b> solicitud(es) de acceso esperando en Usuarios › Solicitudes.</>}</span></p>}
        <div className="cfg-seg-grid">
          <section className="cfg-seg-box cfg-seg-box--chart"><h4><Icono n="activity" /> Últimos 14 días <small><i className="is-ok" /> ingresos <i className="is-mal" /> fallos</small></h4>
            <div className="cfg-seg-chart" role="img" aria-label="Ingresos e intentos fallidos de los últimos 14 días">{d.serie.map((x) => (
              <span key={x.d} title={`${x.d.split('-').reverse().join('/')}: ${x.ingresos} ingresos · ${x.fallos} fallos`}>
                <span className="cfg-seg-chart__b"><i className="is-ok" style={{ height: `${(x.ingresos / max) * 100}%` }} /><i className="is-mal" style={{ height: `${(x.fallos / max) * 100}%` }} /></span>
                <small>{x.d.slice(8)}</small></span>))}</div></section>
          <section className="cfg-seg-box"><h4><Icono n="lock-keyhole" /> Cuentas bloqueadas</h4>
            <ul className="cfg-seg-list">{d.bloqueadas.length ? d.bloqueadas.map((b) => <li key={b.id}><span><b>{b.nombre}</b><small>{b.intentos} intentos · hasta {hora(b.hasta)}</small></span>
              <BotonIcono icono="lock-open" etiqueta="Desbloquear" onClick={() => void hacer('desbloquear', b.id)} /></li>) : <li className="cfg-seg-vacio">Ninguna cuenta bloqueada</li>}</ul></section>
          <section className="cfg-seg-box"><h4><Icono n="siren" /> Intentos fallidos recientes</h4>
            <ul className="cfg-seg-list is-scroll">{d.intentos.length ? d.intentos.map((x, i) => <li key={i}><span><b>{x.nombre ?? x.usuario}</b><small>{x.motivo} · {x.ip || 'sin IP'} · {hora(x.fecha)}</small></span></li>) : <li className="cfg-seg-vacio">Sin intentos fallidos</li>}</ul></section>
          <section className="cfg-seg-box"><h4><Icono n="globe" /> Redes con más fallos · 24 h</h4>
            <ul className="cfg-seg-list">{d.redes.length ? d.redes.map((r) => <li key={r.ip}><span><b>{r.ip}</b><small>{r.n} fallos · {r.cuentas} cuenta(s) · {hace(r.ultimo)}</small></span>
              {r.frenada && <span className="ck-tag ck-tag--danger">Frenada</span>}</li>) : <li className="cfg-seg-vacio">Sin fallos en 24 horas</li>}</ul></section>
          <section className="cfg-seg-box cfg-seg-box--wide"><h4><Icono n="monitor-smartphone" /> Sesiones activas <small>(con actividad en los últimos {d.inactividadMin} min)</small></h4>
            <ul className="cfg-seg-list is-scroll">{d.sesiones.length ? d.sesiones.map((x) => <li key={x.id}>
              <span className="cfg-seg-ico"><Icono n={x.ico} /></span>
              <span><b>{x.nombre} {x.actual && <span className="ck-tag ck-tag--ok">Esta sesión</span>} {x.dosfa && <span className="ck-tag" title="Con verificación en 2 pasos"><Icono n="smartphone" /> 2FA</span>}</b>
                <small>{x.rol} · {x.equipo} · {x.ip || 'sin IP'} · activa {hace(x.actividad)} · desde {hora(x.inicio)}</small></span>
              {!x.actual && <span className="cfg-seg-acts"><BotonIcono icono="log-out" etiqueta="Cerrar esta sesión" onClick={() => void hacer('cerrar_sesion', x.id, `¿Cerrar esta sesión de ${x.nombre}?`)} />
                <BotonIcono icono="power" tono="danger" etiqueta="Cerrar todas sus sesiones" onClick={() => void hacer('cerrar_sesiones_usuario', x.uid, `¿Cerrar todas las sesiones de ${x.nombre}?`)} /></span>}</li>)
              : <li className="cfg-seg-vacio">Nadie conectado ahora</li>}</ul></section>
        </div>
      </>}
    </Tarjeta>
  );
}
