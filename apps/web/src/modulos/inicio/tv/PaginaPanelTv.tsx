import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { DatosDash } from '@ecovita/shared';
import { Boton, Icono, Tarjeta, Pagina } from '@/kit';
import { api } from '@/lib/api';
import { telonAbrir } from '@/lib/telon';
import { cn } from '@/lib/utils';
import { MARCA } from '@/marco/marca';
import { tarjetasDe } from './tarjetasTv';
import { useRotacion } from './useRotacion';

/**
 * Panel en modo reunión o TV (dash-6, plan §6b-C y decisión 10; mejorado el 1-ene-2027 a pedido de Carlos: «mejor
 * interacción visual, optimización de las gráficas y que al pasar aparezca con transición suave»). Fuera del marco,
 * letra grande, sin nombres de pacientes ni montos. Las tarjetas rotan cada 15 s: entran con un fundido, lo de adentro
 * llega en orden, las barras crecen y las cifras cuentan (tokens-dashboard.css, panel-tv-tarjeta). Los puntos de abajo
 * llevan a cada tarjeta y el activo se llena con el tiempo que falta; en táctil se desliza el dedo. Con ?t= va sin
 * sesión mientras el enlace no venza; sin clave, con la sesión. Se refresca cada minuto (la sala de espera cambia rápido).
 */
const REFRESCO = 60_000;

export default function PaginaPanelTv() {
  const [sp] = useSearchParams(), t = sp.get('t');
  const [d, setD] = useState<DatosDash | null>(null), [error, setError] = useState('');
  const [reloj, setReloj] = useState(() => new Date());
  useEffect(() => void telonAbrir('[data-marca-tv]'), []);
  useEffect(() => {
    const pedir = () => (t ? fetch(`/api/dashboard/tv?t=${encodeURIComponent(t)}`, { cache: 'no-store' }).then(async (r) => {
      const j = await r.json().catch(() => null) as (DatosDash & { error?: string }) | null;
      // Enlace quitado o vencido: se dejan de mostrar los datos (no se queda la última foto en la TV)
      if (r.status === 401 || r.status === 403) { setD(null); throw new Error(j?.error ?? 'Este enlace ya no está vigente.'); }
      if (!r.ok || !j) throw new Error(j?.error ?? 'No se pudo cargar el panel. Se vuelve a intentar solo cada minuto.');
      return j as DatosDash;
    }) : api<DatosDash>('/api/dashboard/tv', { cache: 'no-store' })).then((x) => { setD(x); setError(''); }).catch((e: Error) => setError(e.message || 'Sin conexión. Se vuelve a intentar solo cada minuto.'));
    void pedir();
    const id = window.setInterval(() => !document.hidden && void pedir(), REFRESCO);
    return () => window.clearInterval(id);
  }, [t]);
  useEffect(() => { const id = window.setInterval(() => setReloj(new Date()), 15_000); return () => window.clearInterval(id); }, []);
  const tarjetas = d ? tarjetasDe(d) : [];
  const r = useRotacion(tarjetas.length);
  const actual = tarjetas[r.actual] ?? null;
  return (
    <Pagina clase="panel-tv cursor-default bg-background text-foreground">
      <header className="flex flex-wrap items-center gap-4">
        <span data-marca-tv><img className="h-panel-tv-logo w-auto dark:hidden" src={MARCA.logo} alt="" /><img className="hidden h-panel-tv-logo w-auto dark:inline" src={MARCA.logoBlanco} alt="" /></span>
        <h1 className="m-0 letra-panel-tv-titulo font-extrabold tracking-tight">Panel del día</h1>
        <span className="ml-auto flex flex-wrap items-baseline gap-x-4 letra-panel-tv-texto text-muted-foreground">
          <span className="first-letter:uppercase">{reloj.toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <b className="font-extrabold tabular-nums text-foreground">{reloj.toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' })}</b>
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-aviso/14 px-3 py-1 font-bold text-aviso-texto empty:bg-transparent empty:p-0" role="status">{r.pausa && <><Icono n="pause" />En pausa</>}</span>
        {tarjetas.length > 1 && <Boton variante="ghost" icono={r.pausa ? 'play' : 'pause'} aria-pressed={r.pausa} onClick={r.alternarPausa}>{r.pausa ? 'Reanudar' : 'Pausar'}</Boton>}
      </header>
      {error && !d ? <p className="flex items-center gap-2.5 text-2xl text-muted-foreground"><Icono n="triangle-alert" />{error}</p> : !actual ? <p className="flex items-center gap-2.5 text-2xl text-muted-foreground">{d ? <><Icono n="layout-dashboard" />Las tarjetas de tu panel no tienen vista para el modo reunión.</> : 'Cargando…'}</p> : (
        <Tarjeta libre como="main" clase="panel-tv-tarjeta grid min-w-0 content-center gap-8 rounded-3xl touch-pan-y" key={actual.k} {...r.gestos}
          aria-roledescription="diapositiva" aria-label={`${actual.titulo}, ${r.actual + 1} de ${tarjetas.length}`}>
          <h2 className="m-0 flex items-center gap-3 letra-panel-tv-subtitulo font-extrabold [&_svg]:icono-panel-tv [&_svg]:text-muted-foreground"><Icono n={actual.icono} />{actual.titulo}</h2>
          {actual.cuerpo}
        </Tarjeta>
      )}
      {tarjetas.length > 1 && (
        <nav className="flex flex-wrap justify-center gap-2" aria-label="Tarjetas del panel">
          {tarjetas.map((x, j) => {
            const activa = j === r.actual;
            return (
              <button key={x.k} type="button" onClick={() => r.irA(j)} aria-current={activa ? 'true' : undefined} aria-label={`Ir a «${x.titulo}»`} title={x.titulo}
                className="grid h-12 min-w-12 cursor-pointer place-items-center rounded-full border-0 bg-transparent px-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                <i className={cn('relative block h-2.5 overflow-hidden rounded-full bg-border', activa ? 'w-12' : 'w-2.5')}>
                  {activa && <i key={r.vuelta} className={cn('absolute inset-0 block rounded-full bg-primary', r.rota && 'progreso-panel-tv', r.pausa && 'progreso-panel-tv-quieto')} />}
                </i>
              </button>);
          })}
        </nav>
      )}
    </Pagina>
  );
}
