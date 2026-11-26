import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Tarea } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_AVISO, aviso, enviar } from './api';
import '@/kit/estilos/modulos/tareas.css';

/**
 * El aviso de tareas de la Agenda (tareas-aviso.js): si tienes tareas de hoy o vencidas a tu cargo, una tarjeta abajo a
 * la derecha con las tres primeras; el círculo la marca hecha ahí mismo, «Más tarde» la encoge a una pastilla que late
 * (se recuerda el resto del día en esta pestaña) y «Abrir Tareas» va al módulo. Se refresca cada 2 minutos.
 */
const hoyRd = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const CLAVE = () => `tar.aviso.${hoyRd()}`;
const leer = () => { try { return sessionStorage.getItem(CLAVE()) === '1'; } catch { return false; } };
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const cuando = (t: Tarea) => (t.vencida ? `${DIAS[new Date(`${t.fecha}T00:00:00`).getDay()]} ${Number(t.fecha.slice(8))}` : t.hora ?? 'Hoy');

export function AvisoTareas() {
  const navegar = useNavigate();
  const [chica, setChica] = useState(() => leer() || (typeof window !== 'undefined' && window.matchMedia('(max-width: 700px)').matches));
  const [hechas, setHechas] = useState<number[]>([]);
  const { datos } = useConsulta(CLAVE_AVISO, aviso, { cadaMs: 120_000 });
  if (!datos?.total) return null;
  const lista = datos.tareas.filter((t) => !hechas.includes(t.id)).slice(0, 3);
  const encoger = (v: boolean) => { setChica(v); try { if (v) sessionStorage.setItem(CLAVE(), '1'); else sessionStorage.removeItem(CLAVE()); } catch { /* sin almacenamiento */ } };
  const marcar = async (t: Tarea) => {
    setHechas((h) => [...h, t.id]);
    try { const x = await enviar('completar', { id: t.id, completada: true }); toast('ok', x.msg); }
    catch (e) { setHechas((h) => h.filter((i) => i !== t.id)); toast('error', e instanceof Error ? e.message : 'No se pudo marcar.'); }
  };
  const resumen = [datos.hoy && `${datos.hoy} para hoy`, datos.vencidas && `${datos.vencidas} vencida${datos.vencidas === 1 ? '' : 's'}`].filter(Boolean).join(' · ');

  if (chica) return (
    <button type="button" className={`tar-aviso-pill${datos.vencidas ? ' is-venc' : ''}`} onClick={() => encoger(false)} aria-label={`Tareas pendientes: ${resumen}. Mostrar.`}>
      <Icono n="list-checks" /><b>{datos.total}</b>
    </button>
  );
  return (
    <aside className="tar-aviso ck-card" aria-label="Tareas pendientes">
      <header className="tar-aviso__cab">
        <span className="tar-aviso__ico"><Icono n="list-checks" /></span>
        <div><b>Tus tareas</b><small className={datos.vencidas ? 'is-venc' : ''}>{resumen}</small></div>
        <BotonIcono icono="minus" etiqueta="Más tarde" onClick={() => encoger(true)} />
      </header>
      <ul className="tar-aviso__lista">
        {lista.map((t) => (
          <li key={t.id}>
            <button type="button" className="tar-band__ok" aria-label="Marcar hecha" disabled={!t.puede_completar} onClick={() => void marcar(t)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8.4 6.8 11 12 5.4" /></svg></button>
            <span className="tar-aviso__t"><b>{t.prioridad === 'alta' ? '! ' : ''}{t.titulo}</b><small className={t.vencida ? 'is-venc' : ''}>{cuando(t)}{t.paciente ? ` · ${t.paciente}` : ''}</small></span>
          </li>
        ))}
        {!lista.length && <li className="tar-aviso__ok"><Icono n="party-popper" /> ¡Listo por ahora!</li>}
      </ul>
      <footer className="tar-aviso__pie">
        <Boton variante="ghost" tamano="sm" onClick={() => encoger(true)}>Más tarde</Boton>
        <Boton variante="soft" tamano="sm" icono="arrow-right" onClick={() => navegar('/tareas')}>Abrir Tareas</Boton>
      </footer>
    </aside>
  );
}
