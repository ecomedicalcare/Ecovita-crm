import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { DatosDash, TarjetaPanel } from '@ecovita/shared';
import { Boton, Icono, nf, horaCorta, Tarjeta, Pagina } from '@/kit';
import { BarrasEstado, MapaCalor } from '@/kit/graficas';
import { api } from '@/lib/api';
import { telonAbrir } from '@/lib/telon';
import { MARCA } from '@/marco/marca';

/**
 * Panel en modo reunión o TV (dash-6, plan §6b-C y decisión 10): fuera del marco, letra grande, 4 tarjetas que rotan
 * solas cada 15 s (pausa con un toque o la barra espaciadora), sin nombres de pacientes ni montos. Con ?t= va sin sesión
 * mientras el enlace no venza; sin clave, con la sesión (la «reunión del día» desde el propio equipo). Se refresca cada 2 min.
 */
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const HORA = (h: number) => `${h % 12 || 12} ${h < 12 ? 'a. m.' : 'p. m.'}`;

export default function PaginaPanelTv() {
  const [sp] = useSearchParams(), t = sp.get('t');
  const [d, setD] = useState<DatosDash | null>(null), [error, setError] = useState(''), [i, setI] = useState(0), [pausa, setPausa] = useState(false);
  useEffect(() => void telonAbrir('[data-marca-tv]'), []);
  useEffect(() => {
    const pedir = () => (t ? fetch(`/api/dashboard/tv?t=${encodeURIComponent(t)}`, { cache: 'no-store' }).then(async (r) => {
      const j = await r.json().catch(() => null) as (DatosDash & { error?: string }) | null;
      // Enlace quitado o vencido: se dejan de mostrar los datos (no se queda la última foto en la TV)
      if (r.status === 401 || r.status === 403) { setD(null); throw new Error(j?.error ?? 'Este enlace ya no está vigente.'); }
      if (!r.ok || !j) throw new Error(j?.error ?? 'No se pudo cargar el panel. Se vuelve a intentar solo cada 2 minutos.');
      return j as DatosDash;
    }) : api<DatosDash>('/api/dashboard/tv', { cache: 'no-store' })).then((x) => { setD(x); setError(''); }).catch((e: Error) => setError(e.message || 'Sin conexión. Se vuelve a intentar solo cada 2 minutos.'));
    void pedir();
    const id = window.setInterval(() => !document.hidden && void pedir(), 120_000);
    return () => window.clearInterval(id);
  }, [t]);
  const tarjetas = d ? tarjetasDe(d) : [];
  useEffect(() => {
    // Sin rotación con «reducir movimiento» del sistema o de Personalizar (data-motion="off")
    if (pausa || tarjetas.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off') return;
    const id = window.setInterval(() => setI((x) => (x + 1) % tarjetas.length), 15_000);
    return () => window.clearInterval(id);
  }, [pausa, tarjetas.length]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      // Las flechas dentro de una gráfica recorren sus barras: no cambian de tarjeta
      if (e.defaultPrevented || (e.target instanceof Element && e.target.closest('.ck-barras, .ck-calor, .ck-grafbarras, button'))) return;
      if (e.key === ' ') { e.preventDefault(); setPausa((p) => !p); }
      if (e.key === 'ArrowRight') setI((x) => x + 1);
      if (e.key === 'ArrowLeft') setI((x) => x + 1000 - 1);
    };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, []);
  const actual = tarjetas.length ? tarjetas[i % tarjetas.length]! : null;
  return (
    <Pagina clase="panel-tv cursor-default bg-background text-foreground">
      <header className="flex flex-wrap items-center gap-4">
        <span data-marca-tv><img className="h-panel-tv-logo w-auto dark:hidden" src={MARCA.logo} alt="" /><img className="hidden h-panel-tv-logo w-auto dark:inline" src={MARCA.logoBlanco} alt="" /></span>
        <h1 className="m-0 letra-panel-tv-titulo font-extrabold tracking-tight">Panel del día</h1>
        <span className="ml-auto letra-panel-tv-texto text-muted-foreground first-letter:uppercase">{new Date().toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-aviso/14 px-3 py-1 font-bold text-aviso-texto empty:bg-transparent empty:p-0" role="status">{pausa && <><Icono n="pause" />En pausa</>}</span>
        {tarjetas.length > 1 && <Boton variante="ghost" icono={pausa ? 'play' : 'pause'} aria-pressed={pausa} onClick={() => setPausa((p) => !p)}>{pausa ? 'Reanudar' : 'Pausar'}</Boton>}
      </header>
      {error && !d ? <p className="flex items-center gap-2.5 text-2xl text-muted-foreground"><Icono n="triangle-alert" />{error}</p> : !actual ? <p className="flex items-center gap-2.5 text-2xl text-muted-foreground">{d ? <><Icono n="layout-dashboard" />Las tarjetas de tu panel no tienen vista para el modo reunión.</> : 'Cargando…'}</p> : (
        <Tarjeta libre como="main" clase="panel-tv-tarjeta grid min-w-0 content-start gap-5 rounded-3xl" key={actual.k}>
          <h2 className="m-0 flex items-center gap-3 letra-panel-tv-subtitulo font-extrabold [&_svg]:icono-panel-tv [&_svg]:text-muted-foreground"><Icono n={actual.icono} />{actual.titulo}</h2>
          {actual.cuerpo}
        </Tarjeta>
      )}
      <div className="flex justify-center gap-2" aria-hidden="true">{tarjetas.map((x, j) => <i key={x.k} className={j === i % tarjetas.length ? 'h-2.5 w-7 rounded-md bg-primary' : 'size-2.5 rounded-full bg-border'} />)}</div>
    </Pagina>
  );
}

function tarjetasDe(d: DatosDash) {
  const out: { k: string; titulo: string; icono: string; cuerpo: React.ReactNode }[] = [];
  const ag = d.agenda?.ok ? d.agenda.d : null, dada = (t: TarjetaPanel) => d.otorgadas.includes(t);
  // Solo las tarjetas que esa persona tiene en su panel (con-6)
  if (ag && dada('principal')) {
    out.push({ k: 'hoy', titulo: 'Hoy', icono: 'sun', cuerpo: (
      <div className="grid grid-cols-panel-tv gap-4 [&>div]:grid [&>div]:gap-1 [&>div]:border-s-3 [&>div]:border-border [&>div]:px-5.5 [&>div]:py-1.5 [&_b]:letra-panel-tv-cifra [&_b]:leading-none [&_b]:font-extrabold [&_b]:tabular-nums [&_b]:text-foreground [&_span]:letra-panel-tv-texto [&_span]:text-muted-foreground">
        <div><b>{nf(ag.hoy.total)}</b><span>citas hoy</span></div>
        <div><b>{nf(ag.hoy.por_atender)}</b><span>por atender</span></div>
        <div><b>{nf(ag.inasistencia.v, 1)} %</b><span>inasistencia (30 días){d.metas.inasistencia ? ` · meta ${d.metas.inasistencia} %` : ''}</span></div>
      </div>) });
    out.push({ k: 'citas', titulo: 'Citas de los últimos 30 días', icono: 'chart-column', cuerpo: (
      <BarrasEstado vista="2d" alto={Math.round(Math.min(window.innerHeight * 0.5, 520))} etiqueta="Citas por día" etiquetaPico="Día pico" meta={d.metas.citas_dia ?? undefined} formato={(v) => `${nf(v)} citas`}
        datos={ag.puntos.map((p) => ({ clave: p.k, etiqueta: String(+p.k.slice(8, 10)), valor: p.v, previo: p.previo ?? undefined, nota: p.fuera ?? undefined, anotacion: p.anotaciones.join(' · ') || undefined }))} />) });
  }
  if (ag && dada('calor') && d.permisos.graficos) {
    const { m, hmin, hmax } = ag.citas.heat, horas = Array.from({ length: hmax - hmin + 1 }, (_, j) => hmin + j);
    out.push({ k: 'calor', titulo: 'Cuándo se llena la agenda', icono: 'flame', cuerpo: (
      <MapaCalor vista="2d" etiqueta="Citas por día y hora" etiquetaPico="Hora pico" formato={(v) => `${nf(v)} citas`} filas={DIAS} columnas={horas.map(HORA)}
        ejeColumnas={horas.map(horaCorta)} valores={m.map((f) => horas.map((h) => f[h] ?? 0))} />) });
  }
  if (d.alertas.length) out.push({ k: 'urgente', titulo: 'Lo urgente', icono: 'bell', cuerpo: (
    <ul className="m-0 grid list-none gap-3 p-0">{d.alertas.slice(0, 6).map((a) => <li key={a.titulo} className={`flex items-center gap-4 rounded-2xl bg-muted px-5 py-3.5 letra-panel-tv-fila [&_b]:cifra-alerta-panel-tv [&_b]:tabular-nums ${a.nivel === 'danger' ? '[&_b]:text-destructive-texto' : a.nivel === 'warning' ? '[&_b]:text-aviso-texto' : '[&_b]:text-info-texto'}`}><b>{a.valor}</b><span>{a.titulo}</span></li>)}</ul>) });
  return out;
}
