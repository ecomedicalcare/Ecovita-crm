import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Boton, BotonIcono, Cargando, Icono, TarjetasCifra, confirmar, nf, toast, type Cifra } from '@/kit';
import { BarrasSeries, TarjetaGrafica } from '@/kit/graficas';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { SUBTITULO } from '../clases';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { Tarjeta } from '../empresa/piezas';

/**
 * Monitor de seguridad (cfg-seg-mon del CRM): se actualiza solo cada 30 s. KPIs, ingresos y fallos de 14 días, cuentas
 * bloqueadas (desbloquear), intentos recientes, redes con más fallos y sesiones activas (cerrar una o todas las de alguien).
 */
const hora = (iso: string) => (iso ? new Date(iso).toLocaleString('es-DO', { day: '2-digit', month: '2-digit', hour: 'numeric', minute: '2-digit' }) : '—');
const hace = (iso: string) => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : `hace ${Math.round(m / 60)} h`; };

/** Caja de una lista del monitor con su título; `ancha` ocupa toda la fila. */
function Caja({ icono, titulo, nota, ancha, children }: { icono: string; titulo: string; nota?: ReactNode; ancha?: boolean; children: ReactNode }) {
  return (
    <section className={cn('min-w-0 rounded-md bg-muted/60 p-4', ancha && 'lg:col-span-3')}>
      <h4 className={cn(SUBTITULO, 'mb-2 flex flex-wrap items-center gap-2 [&_svg]:size-4')}><Icono n={icono} /> {titulo} {nota && <small className="font-medium tracking-normal normal-case">{nota}</small>}</h4>
      {children}
    </section>
  );
}
/** Lista del monitor; `desliza` limita el alto y se desliza (intentos y sesiones). */
const LISTA = 'm-0 grid list-none gap-2 p-0';
const DESLIZA = 'max-h-60 overflow-auto';
const FILA = 'flex min-w-0 items-center gap-4 rounded-md bg-card px-2 py-2';
const TEXTO = 'flex min-w-0 flex-1 flex-col [&_b]:inline-flex [&_b]:flex-wrap [&_b]:items-center [&_b]:gap-1 [&_b]:text-sm [&_small]:text-xs [&_small]:wrap-anywhere [&_small]:text-muted-foreground';
const vacio = (t: string) => <li className="py-2 text-center text-sm text-muted-foreground">{t}</li>;

export function MonitorSeg() {
  const { datos: d, recargar, error } = useConsulta(api.CLAVE_MONITOR, api.monitorSeg, { mantener: true });
  useEffect(() => { const t = window.setInterval(() => recargar(), 30_000); return () => window.clearInterval(t); }, [recargar]);
  const hacer = async (a: Parameters<typeof api.accionSeg>[0], id: number | string, pregunta?: string, boton = 'Confirmar') => {
    if (pregunta && !(await confirmar({ title: pregunta, confirmButtonText: boton })).isConfirmed) return;
    try { const r = await api.accionSeg(a, id); toast(r.success === false ? 'error' : 'ok', r.mensaje ?? r.error ?? 'Listo.'); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  const delta = d ? d.kpi.fallos24 - d.kpi.fallosPrev : 0;
  const cifras: Cifra[] = d ? [
    { icono: 'shield-alert', etiqueta: 'Intentos fallidos · 24 h', valor: nf(d.kpi.fallos24), alerta: d.kpi.fallos24 > 0, nota: delta === 0 ? 'igual que ayer' : undefined,
      cambio: delta === 0 ? undefined : { texto: `${delta > 0 ? '+' : ''}${delta} vs. el día anterior`, tono: delta > 0 ? 'baja' : 'sube' } },
    { icono: 'lock-keyhole', etiqueta: 'Cuentas bloqueadas', valor: nf(d.kpi.bloqueadas), alerta: d.kpi.bloqueadas > 0, nota: 'por intentos fallidos' },
    { icono: 'monitor-smartphone', etiqueta: 'Personas conectadas', valor: nf(d.kpi.conectados), nota: `${nf(d.kpi.sesiones)} ${d.kpi.sesiones === 1 ? 'sesión activa' : 'sesiones activas'}` },
    { icono: 'smartphone', etiqueta: 'Con verificación en 2 pasos', valor: nf(d.kpi.con2fa), nota: `de ${nf(d.kpi.activos)} cuentas activas` }] : [];
  return (
    <Tarjeta id="cfgSegMonitor" icono="radar" tinte="rose" titulo="Monitor de seguridad" desc={<>Se actualiza solo cada 30 segundos · {d ? `actualizado ${new Date(d.ahora).toLocaleTimeString('es-DO')}` : error ? 'no se pudo cargar' : 'cargando…'}</>}
      extra={<BotonIcono icono="refresh-cw" etiqueta="Actualizar ahora" onClick={() => recargar()} />}>
      {!d ? <div className="min-h-200" aria-busy="true"><Cargando n={3} /></div> : <div className="flex min-w-0 flex-col gap-4">
        <TarjetasCifra cifras={cifras} etiqueta="Seguridad de un vistazo" />
        {(d.faltaClave2fa || d.sin2faExigido.length > 0 || d.kpi.pendientes > 0) && <p className="m-0 flex items-start gap-2 rounded-md border border-aviso/35 bg-aviso/12 px-4 py-4 text-sm [&>svg]:mt-0.5 [&>svg]:flex-none [&>svg]:text-aviso-texto"><Icono n="triangle-alert" /><span>
          {d.sin2faExigido.length > 0 && <>Deben activar la verificación en 2 pasos y aún no la tienen: <b>{d.sin2faExigido.join(', ')}</b>. </>}
          {d.faltaClave2fa && <>Falta la clave <b>DOSFA_CLAVE</b> en el servidor: la verificación en 2 pasos se guarda sin cifrar. </>}
          {d.kpi.pendientes > 0 && <>Hay <b>{d.kpi.pendientes}</b> {d.kpi.pendientes === 1 ? 'solicitud' : 'solicitudes'} de acceso esperando en Usuarios › Solicitudes.</>}</span></p>}
        <TarjetaGrafica clave="cfg-seg-14d" icono="activity" titulo="Últimos 14 días" sub="Ingresos e intentos fallidos por día">
          {(vista, giro) => <BarrasSeries vista={vista} giro={giro} etiqueta="Ingresos e intentos fallidos de los últimos 14 días" etiquetas={d.serie.map((x) => x.d.slice(8))}
            series={[{ nombre: 'Ingresos', valores: d.serie.map((x) => x.ingresos), color: 'var(--color-ok)' }, { nombre: 'Fallos', valores: d.serie.map((x) => x.fallos), color: 'var(--color-destructive)' }]} />}
        </TarjetaGrafica>
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-3">
          <Caja icono="lock-keyhole" titulo="Cuentas bloqueadas">
            <ul className={LISTA}>{d.bloqueadas.length ? d.bloqueadas.map((b) => <li key={b.id} className={FILA}><span className={TEXTO}><b>{b.nombre}</b><small>{b.intentos} intentos · hasta {hora(b.hasta)}</small></span>
              <BotonIcono icono="lock-open" etiqueta="Desbloquear" onClick={() => void hacer('desbloquear', b.id)} /></li>) : vacio('Ninguna cuenta bloqueada')}</ul></Caja>
          <Caja icono="siren" titulo="Intentos fallidos recientes">
            <ul className={cn(LISTA, DESLIZA)}>{d.intentos.length ? d.intentos.map((x, i) => <li key={i} className={FILA}><span className={TEXTO}><b>{x.nombre ?? x.usuario}</b><small>{x.motivo} · {x.ip || 'sin IP'} · {hora(x.fecha)}</small></span></li>) : vacio('Sin intentos fallidos')}</ul></Caja>
          <Caja icono="globe" titulo="Redes con más fallos · 24 h">
            <ul className={LISTA}>{d.redes.length ? d.redes.map((r) => <li key={r.ip} className={FILA}><span className={TEXTO}><b>{r.ip}</b><small>{r.n} fallos · {r.cuentas} cuenta(s) · {hace(r.ultimo)}</small></span>
              {r.frenada && <Insignia tono="peligro">Limitada</Insignia>}</li>) : vacio('Sin fallos en 24 horas')}</ul></Caja>
          <Caja ancha icono="monitor-smartphone" titulo="Sesiones activas" nota={`(con actividad en los últimos ${d.inactividadMin} min)`}>
            <ul className={cn(LISTA, DESLIZA)}>{d.sesiones.length ? d.sesiones.map((x) => <li key={x.id} className={FILA}>
              <span className="grid size-8 flex-none place-items-center rounded-lg bg-primary/12 text-primary dark:text-primary-claro [&_svg]:size-4"><Icono n={x.ico} /></span>
              <span className={TEXTO}><b>{x.nombre} {x.actual && <Insignia tono="ok">Esta sesión</Insignia>} {x.dosfa && <Insignia icono="smartphone"><abbr title="Con verificación en 2 pasos" className="no-underline">2FA</abbr></Insignia>}</b>
                <small>{x.rol} · {x.equipo} · {x.ip || 'sin IP'} · activa {hace(x.actividad)} · desde {hora(x.inicio)}</small></span>
              {!x.actual && <span className="flex flex-none gap-1"><BotonIcono icono="log-out" etiqueta="Cerrar esta sesión" onClick={() => void hacer('cerrar_sesion', x.id, `¿Cerrar esta sesión de ${x.nombre}?`, 'Cerrar sesión')} />
                <BotonIcono icono="power" tono="danger" etiqueta="Cerrar todas sus sesiones" onClick={() => void hacer('cerrar_sesiones_usuario', x.uid, `¿Cerrar todas las sesiones de ${x.nombre}?`, 'Cerrar todas')} /></span>}</li>)
              : vacio('Nadie conectado ahora')}</ul>
            <div className="mt-4 flex justify-end"><Boton variante="danger-ghost" icono="power" className="max-sm:h-auto max-sm:w-full max-sm:shrink max-sm:whitespace-normal" onClick={() => void hacer('cerrar_todas', 0, '¿Cerrar las sesiones de todos? Cada persona tendrá que entrar otra vez y perderá lo que no haya guardado. La tuya sigue abierta.', 'Cerrar todas')}>Cerrar las sesiones de todos</Boton></div></Caja>
        </div>
      </div>}
    </Tarjeta>
  );
}
