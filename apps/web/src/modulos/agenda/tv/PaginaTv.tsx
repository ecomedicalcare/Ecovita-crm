import { useEffect, useRef, useState } from 'react';
import { MARCA } from '@/marco/marca';
import { useSearchParams } from 'react-router-dom';
import { PuntoLuz } from '@/marco/barra/PuntoLuz';
import { telonAbrir } from '@/lib/telon';
import { textoAudio } from './audio';
import { Activar, Aviso, Fila, Reloj } from './Piezas';
import { useSala } from './useSala';
import '@/estilos/modulo-agenda.css';
import './tv.css';
import './tv-aviso.css';

/**
 * Pantalla de turnos de la sala de espera (agenda-tv.php). Con /tv?t=<clave> no pide iniciar sesión (TV / tablet);
 * sin clave es la vista previa con la sesión del CRM. Muestra quién pasa ahora y la cola por orden de llegada, anuncia
 * cada llamado (aviso grande + timbre + voz), mantiene la pantalla encendida, esconde el cursor y entra a pantalla
 * completa con doble toque. Fuera de horario y sin nadie en la sala: «Cerrado · abrimos …».
 */
const MAX_ESPERA = 8;

export default function PaginaTv() {
  const [sp] = useSearchParams();
  const { d, error, enVivo, aviso, audioOk, activarAudio } = useSala(sp.get('t'));
  const [omitido, setOmitido] = useState(false);
  const [sinCursor, setSinCursor] = useState(false);
  const antes = useRef<number[] | null>(null);
  const o = d?.opc;
  const quiereAudio = !!o && (o.sonido || o.voz);

  useEffect(() => void telonAbrir('.tv-marca img'), []);
  useEffect(() => { document.title = `Turnos — ${o?.titulo ?? 'Sala'}`; }, [o?.titulo]);
  useEffect(() => { // que la pantalla no se apague
    const pedir = () => { void (navigator as Navigator & { wakeLock?: { request: (t: string) => Promise<unknown> } }).wakeLock?.request('screen').catch(() => undefined); };
    pedir();
    const vis = () => { if (!document.hidden) pedir(); };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, []);
  useEffect(() => { // cursor escondido a los 3 s y doble toque = pantalla completa
    let t = 0;
    const mover = () => { setSinCursor(false); clearTimeout(t); t = window.setTimeout(() => setSinCursor(true), 3000); };
    const doble = () => { if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => undefined); else void document.exitFullscreen?.(); };
    mover();
    document.addEventListener('mousemove', mover); document.addEventListener('dblclick', doble);
    return () => { clearTimeout(t); document.removeEventListener('mousemove', mover); document.removeEventListener('dblclick', doble); };
  }, []);
  useEffect(() => { // un toque o «OK» del control en cualquier lugar también activa el sonido
    if (!quiereAudio || audioOk) return;
    const tecla = (e: KeyboardEvent) => { if (/^(Enter| |Spacebar|MediaPlayPause|Select)$/.test(e.key)) activarAudio(); };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [quiereAudio, audioOk, activarAudio]);

  const previos = antes.current;
  useEffect(() => { if (d) antes.current = d.atencion.map((x) => x.id); }, [d]);

  if (error && !d) return <div className="tv tv--error"><div className="tv-error"><b>Pantalla sin acceso</b><span>{error}</span></div></div>;
  const cerrado = !!d?.cerrado && !d.atencion.length && !d.espera.length;

  return (
    <div className={`tv${sinCursor ? ' is-sin-cursor' : ''}${cerrado ? ' is-cerrado' : ''}`}>
      <span className="tv-fondo" aria-hidden="true"><i /><i /><i /></span>
      <header className="tv-cab">
        <div className="tv-cab__izq">
          <div className="tv-marca">
            <MarcaTv />
            {d?.verNombre && <b>{d.clinica}</b>}
          </div>
          <h1>{o?.titulo ?? 'Turnos'}</h1>
          {o?.mensaje && <p>{o.mensaje}</p>}
        </div>
        <Reloj />
      </header>
      <main className="tv-main">
        <section className="tv-sec tv-sec--atencion">
          <h2><i /> Pasando ahora</h2>
          {!d ? <p className="tv-vacio">Cargando…</p> : !d.atencion.length ? <p className="tv-vacio">—</p> : (
            <ul className="tv-lista">
              {d.atencion.map((it, i) => <Fila key={it.id} it={it} o={o!} atencion i={i} reciente={(it.seg ?? 99) < 25 || it.id === aviso?.id} nuevo={!!previos && !previos.includes(it.id)} />)}
            </ul>
          )}
        </section>
        <section className="tv-sec tv-sec--espera">
          <h2><i /> En espera {!!d?.espera.length && <em>{d.espera.length}</em>}</h2>
          {!d ? null : !d.espera.length ? <p className="tv-vacio">No hay pacientes esperando</p> : (
            <ul className="tv-lista">
              {d.espera.slice(0, MAX_ESPERA).map((it, i) => <Fila key={it.id} it={it} o={o!} atencion={false} i={i} reciente={false} nuevo={false} />)}
            </ul>
          )}
          {d && d.espera.length > MAX_ESPERA && <p className="tv-mas">+ {d.espera.length - MAX_ESPERA} más en espera</p>}
        </section>
      </main>
      <footer className="tv-pie">
        <span className={`tv-pie__estado${enVivo.ok ? '' : ' is-off'}`}><i />
          {enVivo.ok ? `En vivo · ${enVivo.hora.toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'Sin conexión, reintentando…'}
        </span>
        {quiereAudio && <span className={`tv-pie__audio${audioOk ? ' is-on' : ''}`}><i />{textoAudio(o!, audioOk)}</span>}
        <span>{d?.proximas ? `${d.proximas} ${d.proximas === 1 ? 'cita más hoy' : 'citas más hoy'}` : ''}</span>
      </footer>
      {cerrado && <div className="tv-cerrado"><b>Cerrado</b><span>{d?.cerrado?.abre ? `Abrimos ${d.cerrado.abre}` : 'Gracias por su visita'}</span></div>}
      <Aviso it={aviso} o={o} />
      {quiereAudio && !audioOk && !omitido && <Activar alActivar={activarAudio} alOmitir={() => setOmitido(true)} />}
    </div>
  );
}

/**
 * La marca Ecognia en la TV (Carlos, 20-nov-2026): el logo blanco con su punto de luz que viaja de la E a la «i», como
 * en el menú; el destello se repite cada 25 s para que la pantalla se vea viva (sin movimiento si está «reducir movimiento»).
 */
function MarcaTv() {
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => { const t = window.setInterval(() => setVuelta((v) => v + 1), 25_000); return () => window.clearInterval(t); }, []);
  return (
    <span className="tv-eco" role="img" aria-label={MARCA.nombre}>
      <img src={MARCA.logoBlancoSinPunto} alt="" />
      <PuntoLuz key={vuelta} abierto />
    </span>
  );
}
