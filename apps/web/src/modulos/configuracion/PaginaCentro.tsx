import { useEffect, useMemo, useState } from 'react';
import { AcercaEcognia } from '@/components/ecognia/AcercaEcognia';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AREAS_CFG, SECCIONES_HUB, rutaDeTabCrm } from '@ecovita/shared';
import { Boton, CabeceraPagina, Buscador, Icono, Pagina, Tarjeta, Vacio, confirmar, toast, Reintentar } from '@/kit';
import { cn } from '@/lib/utils';
import { AYUDA, CHIPS, ICONO_ACENTO } from './clases';
import { useConsulta } from '@/lib/consulta';
import { tituloPestana } from '@/marco/marca';
import * as api from './api';

/**
 * Centro de configuración (aprobado por Carlos en el lienzo, 23-nov): buscador de ajustes, «Puesta a punto» de la
 * clínica, una tarjeta por área (las áreas que llegan más adelante dicen «Próximamente») y, aparte, los últimos
 * cambios con «Deshacer». Un enlace viejo ?tab=… se redirige a su sección.
 */
const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export default function PaginaCentro() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const { datos: c, error, recargar } = useConsulta(api.CLAVE_CENTRO, api.centro, { mantener: true });
  const [q, setQ] = useState('');
  useEffect(() => { document.title = tituloPestana('Configuración'); }, []);
  const resultados = useMemo(() => {
    const t = sinTildes(q.trim());
    if (t.length < 2) return [];
    return AREAS_CFG.flatMap((a) => a.secciones.map((s) => ({ a, s }))).filter(({ a, s }) => sinTildes(`${a.titulo} ${s.titulo} ${s.desc}`).includes(t)).slice(0, 8);
  }, [q]);
  const tab = sp.get('tab');
  if (tab) return <Navigate to={rutaDeTabCrm(tab)} replace />;

  const deshacer = async (id: number, desc: string) => {
    if (!(await confirmar({ title: '¿Deshacer este cambio?', html: `Se vuelven a poner los valores de antes de: <b>${desc.replace(/</g, '&lt;')}</b>.`, confirmButtonText: 'Deshacer' })).isConfirmed) return;
    try { toast('ok', (await api.deshacer(id)).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  const ir = (ruta: string) => nav(ruta.startsWith('crm:') ? rutaDeTabCrm(ruta.slice(4)) : ruta);
  const listos = c?.puesta.filter((p) => p.ok).length ?? 0, total = c?.puesta.length ?? 0;
  return (
    <Pagina>
      <CabeceraPagina icono="settings" titulo="Configuración" sub="Ajustes de la clínica, por área" clase="flex-wrap" claseAcciones="relative w-88 max-w-full max-md:w-full"
        acciones={<>
          <Buscador clase="w-full" valor={q} onCambiar={setQ} placeholder="Busca un ajuste: «sello», «logo», «horario»…" etiqueta="Buscar un ajuste" />
          {resultados.length > 0 && <ul className="absolute inset-x-0 top-full z-30 m-0 mt-2 flex list-none flex-col gap-1 rounded-lg border border-border bg-card p-2 shadow-lg">{resultados.map(({ a, s }) => (
            <li key={a.clave + s.clave}><Link to={`/configuracion/${a.clave}?s=${s.clave}`}
              className="flex items-center gap-2 rounded-md px-4 py-2 text-foreground no-underline hover:bg-primary/10 focus-visible:bg-primary/10 [&>svg]:flex-none [&>svg]:text-primary dark:[&>svg]:text-primary-claro">
              <Icono n={s.icono} /><span className="min-w-0"><b>{s.titulo}</b><small className="block text-xs text-muted-foreground">{a.titulo} · {s.desc}</small></span></Link></li>))}</ul>}
        </>} />
      {error && !c && <Vacio icono="triangle-alert" error titulo="No se pudo cargar" detalle={String(error)} extra={<Reintentar fn={recargar} />} />}
      {c && total > 0 && (
        <Tarjeta clase="flex-row items-center max-sm:flex-col max-sm:items-start" aria-label="Puesta a punto">
          <span className="grid size-18 flex-none place-items-center rounded-full anillo-cfg" style={{ ['--p' as string]: Math.round((listos / total) * 100) }}>
            <i className="grid size-14 place-items-center rounded-full bg-card text-base font-extrabold not-italic">{listos}/{total}</i></span>
          <div className="flex min-w-0 flex-col gap-2"><h2 className="m-0 text-base font-bold">Puesta a punto de la clínica</h2><p className={cn(AYUDA, 'm-0')}>Lo que falta para que todo salga completo en PDF, correos y WhatsApp. Toca uno para ir a su ajuste.</p>
            <div className={CHIPS}>{c.puesta.map((p) => (
              <button key={p.clave} type="button" onClick={() => ir(p.ruta)}
                className={cn('inline-flex min-h-8 cursor-pointer items-center gap-2 rounded-full border-0 px-4 text-xs font-bold transition dur-panel ease-rebote animable:hover:-translate-y-px hover:shadow-md pointer-coarse:min-h-12',
                  p.ok ? 'bg-ok/14 text-ok-texto' : 'bg-aviso/16 text-aviso-texto')}><Icono n={p.ok ? 'circle-check' : 'circle-alert'} /> {p.texto}</button>))}</div></div>
        </Tarjeta>)}
      <section className="grid grid-cols-cfg-areas gap-4" aria-label="Áreas">
        {AREAS_CFG.map((a) => (
          <AreaTarjeta key={a.clave} icono={a.espera ? 'hourglass' : a.icono} titulo={a.titulo} desc={a.espera ? 'Próximamente' : a.desc} a={`/configuracion/${a.clave}`}
            subs={a.secciones.map((s) => s.titulo)} espera={!!a.espera} />))}
        <AreaTarjeta icono="message-circle" titulo="Centro de comunicaciones" desc="Notificaciones al paciente, canales (correo, WhatsApp, SMS) y correo SMTP"
          a="/configuracion/hub" subs={SECCIONES_HUB.map((s) => s.titulo)} />
      </section>
      <Tarjeta clase="gap-2" aria-labelledby="cfg-cambios-t">
        <h2 id="cfg-cambios-t" className="m-0 text-base font-bold">Últimos cambios</h2>
        {!c ? <span className={AYUDA}>Cargando…</span> : c.cambios.length === 0 ? <span className={AYUDA}>Todavía no hay cambios guardados desde Ecognia.</span>
          : c.cambios.map((x) => (
            <div key={x.id} className="flex items-center justify-between gap-2 text-sm"><span className="min-w-0">{x.descripcion}<small className="block text-xs text-muted-foreground">{`${x.fecha.slice(8, 10)}/${x.fecha.slice(5, 7)} · ${x.fecha.slice(11)}`} · {x.por || '—'}</small></span>
              {x.deshacer && <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={() => void deshacer(x.id, x.descripcion)}>Deshacer</Boton>}</div>))}
      </Tarjeta>
      <AcercaEcognia />
    </Pagina>
  );
}


/** Tarjeta de un área: franja del acento arriba, ícono, explicación y sus secciones (todas con la paleta; Carlos, 27-dic-2026). */
function AreaTarjeta({ icono, titulo, desc, a, subs, espera }: { icono: string; titulo: string; desc: string; a: string; subs: string[]; espera?: boolean }) {
  return (
    <Link to={a} className={cn('flex min-w-0 flex-col gap-2 rounded-lg border border-t-4 border-border border-t-primary bg-card p-4 text-foreground no-underline shadow-card transition dur-panel ease-rebote animable:hover:-translate-y-0.5 hover:shadow-card-hover focus-visible:shadow-card-hover', espera && 'border-dashed')}>
      <span className={ICONO_ACENTO}><Icono n={icono} /></span><h2 className="m-0 text-base font-bold">{titulo}</h2><small className={AYUDA}>{desc}</small>
      <span className="mt-auto flex flex-wrap gap-1">{subs.map((t) => <span key={t} className={cn('rounded-md bg-muted px-2 py-0.5 text-xs font-bold', espera ? 'text-muted-foreground' : 'text-foreground')}>{t}</span>)}</span>
    </Link>
  );
}
