import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { DatosDash } from '@ecovita/shared';
import { Boton, Icono, nf } from '@/kit';
import { BarrasEstado, MapaCalor } from '@/kit/graficas';
import { api } from '@/lib/api';
import { telonAbrir } from '@/lib/telon';
import { MARCA } from '@/marco/marca';
import '@/kit/estilos/modulos/dashboard-tv.css';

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
  useEffect(() => void telonAbrir('.dtv-marca'), []);
  useEffect(() => {
    const pedir = () => (t ? fetch(`/api/dashboard/tv?t=${encodeURIComponent(t)}`, { cache: 'no-store' }).then(async (r) => {
      const j = await r.json().catch(() => null) as (DatosDash & { error?: string }) | null;
      // Enlace quitado o vencido: se dejan de mostrar los datos (no se queda la última foto en la TV)
      if (r.status === 401 || r.status === 403) { setD(null); throw new Error(j?.error ?? 'Este enlace ya no está vigente.'); }
      if (!r.ok || !j) throw new Error(j?.error ?? 'No se pudo cargar.');
      return j as DatosDash;
    }) : api<DatosDash>('/api/dashboard/tv', { cache: 'no-store' })).then((x) => { setD(x); setError(''); }).catch((e: Error) => setError(e.message || 'Sin conexión.'));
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
    <div className="dtv">
      <header className="dtv-cab">
        <span className="dtv-marca"><img className="is-claro" src={MARCA.logo} alt="" /><img className="is-oscuro" src={MARCA.logoBlanco} alt="" /></span>
        <h1>Panel del día</h1>
        <span className="dtv-hora">{new Date().toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        <span className="dtv-pausa" role="status">{pausa && <><Icono n="pause" />En pausa</>}</span>
        {tarjetas.length > 1 && <Boton variante="ghost" icono={pausa ? 'play' : 'pause'} aria-pressed={pausa} onClick={() => setPausa((p) => !p)}>{pausa ? 'Reanudar' : 'Pausar'}</Boton>}
      </header>
      {error && !d ? <p className="dtv-error"><Icono n="triangle-alert" />{error}</p> : !actual ? <p className="dtv-error">Cargando…</p> : (
        <main className="dtv-tarjeta" key={actual.k}>
          <h2><Icono n={actual.icono} />{actual.titulo}</h2>
          {actual.cuerpo}
        </main>
      )}
      <div className="dtv-puntos" aria-hidden="true">{tarjetas.map((x, j) => <i key={x.k} className={j === i % tarjetas.length ? 'is-on' : ''} />)}</div>
    </div>
  );
}

function tarjetasDe(d: DatosDash) {
  const out: { k: string; titulo: string; icono: string; cuerpo: React.ReactNode }[] = [];
  const ag = d.agenda?.ok ? d.agenda.d : null;
  if (ag) {
    out.push({ k: 'hoy', titulo: 'Hoy', icono: 'sun', cuerpo: (
      <div className="dtv-cifras">
        <div><b>{nf(ag.hoy.total)}</b><span>citas hoy</span></div>
        <div><b>{nf(ag.hoy.por_atender)}</b><span>por atender</span></div>
        <div><b>{nf(ag.inasistencia.v, 1)} %</b><span>inasistencia (30 días){d.metas.inasistencia ? ` · meta ${d.metas.inasistencia} %` : ''}</span></div>
      </div>) });
    out.push({ k: 'citas', titulo: 'Citas de los últimos 30 días', icono: 'chart-column', cuerpo: (
      <BarrasEstado vista="2d" alto={Math.round(Math.min(window.innerHeight * 0.5, 520))} etiqueta="Citas por día" etiquetaPico="Día pico" meta={d.metas.citas_dia ?? undefined} formato={(v) => `${nf(v)} citas`}
        datos={ag.puntos.map((p) => ({ clave: p.k, etiqueta: String(+p.k.slice(8, 10)), valor: p.v, previo: p.previo ?? undefined, nota: p.fuera ?? undefined, anotacion: p.anotaciones.join(' · ') || undefined }))} />) });
    const { m, hmin, hmax } = ag.citas.heat, horas = Array.from({ length: hmax - hmin + 1 }, (_, j) => hmin + j);
    out.push({ k: 'calor', titulo: 'Cuándo se llena la agenda', icono: 'flame', cuerpo: (
      <MapaCalor vista="2d" etiqueta="Citas por día y hora" etiquetaPico="Hora pico" formato={(v) => `${nf(v)} citas`} filas={DIAS} columnas={horas.map(HORA)}
        ejeColumnas={horas.map((h) => `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`)} valores={m.map((f) => horas.map((h) => f[h] ?? 0))} />) });
  }
  if (d.alertas.length) out.push({ k: 'urgente', titulo: 'Lo urgente', icono: 'bell', cuerpo: (
    <ul className="dtv-urg">{d.alertas.slice(0, 6).map((a) => <li key={a.titulo} className={`is-${a.nivel}`}><b>{a.valor}</b><span>{a.titulo}</span></li>)}</ul>) });
  return out;
}
