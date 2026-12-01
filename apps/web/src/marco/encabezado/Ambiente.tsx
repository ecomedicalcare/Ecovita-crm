import { useEffect, useRef, useState } from 'react';
import { Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { BOTON_CAB, VENTANA_CAB } from './clases';

/**
 * Clima + reloj del header = header-crm.php: clima según la ubicación real del dispositivo (Open-Meteo, cada 15 min;
 * sin permiso de ubicación queda «--°») y reloj analógico en SVG con la hora en 12 h y la fecha.
 * Estilos con Tailwind (fase B2); `hdr-ambient`, `header-clock`, `clock-time`… quedan como ganchos de Personalizar.
 */
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const REFRESCO_MS = 15 * 60 * 1000;

/** Color del ícono según el tiempo (semánticos fijos: sol ámbar, lluvia azul…). */
const COLOR_CLIMA: Record<string, string> = {
  sol: 'text-aviso',
  nube: 'text-muted-foreground',
  niebla: 'text-muted-foreground',
  lluvia: 'text-info',
  tormenta: 'text-primary dark:text-primary-claro',
  nieve: 'text-info',
};

/** Códigos WMO de Open-Meteo → ícono y tipo (data-clima). */
function iconoClima(c: number) {
  if (c === 0) return 'sun';
  if (c === 1 || c === 2) return 'cloud-sun';
  if (c === 3) return 'cloud';
  if (c === 45 || c === 48) return 'cloud-fog';
  if ([51, 53, 55, 56, 57].includes(c)) return 'cloud-drizzle';
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(c)) return 'cloud-rain';
  if ([71, 73, 75, 77, 85, 86].includes(c)) return 'cloud-snow';
  if ([95, 96, 99].includes(c)) return 'cloud-lightning';
  return 'thermometer';
}
function tipoClima(c: number) {
  if (c === 0 || c === 1 || c === 2) return 'sol';
  if (c === 3) return 'nube';
  if (c === 45 || c === 48) return 'niebla';
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(c)) return 'lluvia';
  if ([71, 73, 75, 77, 85, 86].includes(c)) return 'nieve';
  if ([95, 96, 99].includes(c)) return 'tormenta';
  return 'sol';
}

function Clima() {
  const [clima, setClima] = useState<{ codigo: number; temp: number } | null>(null);
  useEffect(() => {
    if (!navigator.geolocation) return;
    let id = 0;
    let vivo = true;
    const pedir = (lat: string, lon: string) =>
      fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&temperature_unit=celsius`)
        .then((r) => r.json() as Promise<{ current?: { temperature_2m: number; weather_code: number } }>)
        .then((d) => vivo && d.current && setClima({ codigo: d.current.weather_code, temp: Math.round(d.current.temperature_2m) }))
        .catch(() => {
          /* silencioso */
        });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(2);
        const lon = pos.coords.longitude.toFixed(2);
        void pedir(lat, lon);
        id = window.setInterval(() => void pedir(lat, lon), REFRESCO_MS);
      },
      () => {
        /* sin permiso: queda el marcador */
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 10 * 60 * 1000 },
    );
    return () => {
      vivo = false;
      window.clearInterval(id);
    };
  }, []);
  return (
    <div className="header-weather flex items-center gap-1.5 py-1 pr-2 pl-1" id="headerWeather" title={clima ? `Clima en tu ubicación · ${clima.temp}°C` : 'Clima en tu ubicación'}>
      <span className={cn('weather-icon inline-flex [&_svg]:size-5', COLOR_CLIMA[clima ? tipoClima(clima.codigo) : 'sol'])} id="weatherIcon" data-clima={clima ? tipoClima(clima.codigo) : undefined}>
        <Icono n={clima ? iconoClima(clima.codigo) : 'thermometer'} />
      </span>
      <span className="weather-temp text-sm font-bold whitespace-nowrap text-foreground" id="weatherTemp">
        {clima ? `${clima.temp}°C` : '--°'}
      </span>
    </div>
  );
}

function Reloj({ enVentana = false }: { enVentana?: boolean }) {
  const [n, setN] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setN(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const h12 = n.getHours() % 12 || 12;
  const dos = (x: number) => String(x).padStart(2, '0');
  const seg = n.getSeconds();
  const min = n.getMinutes() + seg / 60;
  const hor = (n.getHours() % 12) + min / 60;
  return (
    <div className="header-clock flex items-center gap-2 py-0.75" id="realTimeClock" title="Hora actual">
      <svg className="clock-svg size-7 shrink-0 overflow-visible" id="analogClock" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
        <circle className="clock-face fill-muted stroke-border" strokeWidth={1.5} cx="16" cy="16" r="14.5" />
        <line className="clock-tick stroke-muted-foreground" strokeWidth={1} strokeLinecap="round" x1="16" y1="3" x2="16" y2="5" />
        <line className="clock-tick stroke-muted-foreground" strokeWidth={1} strokeLinecap="round" x1="16" y1="27" x2="16" y2="29" />
        <line className="clock-tick stroke-muted-foreground" strokeWidth={1} strokeLinecap="round" x1="3" y1="16" x2="5" y2="16" />
        <line className="clock-tick stroke-muted-foreground" strokeWidth={1} strokeLinecap="round" x1="27" y1="16" x2="29" y2="16" />
        <line className="clock-hand stroke-foreground" strokeWidth={2} strokeLinecap="round" id="clockHourHand" x1="16" y1="16" x2="16" y2="9" transform={`rotate(${hor * 30} 16 16)`} />
        <line className="clock-hand stroke-foreground" strokeWidth={1.5} strokeLinecap="round" id="clockMinuteHand" x1="16" y1="16" x2="16" y2="6" transform={`rotate(${min * 6} 16 16)`} />
        <line className="clock-hand stroke-primary dark:stroke-primary-claro" strokeWidth={1} strokeLinecap="round" id="clockSecondHand" x1="16" y1="16" x2="16" y2="5" transform={`rotate(${seg * 6} 16 16)`} />
        <circle className="fill-primary dark:fill-primary-claro" cx="16" cy="16" r="1.4" />
      </svg>
      <div className="clock-texts flex flex-col">
        <span className="clock-time font-mono text-sm leading-tight font-extrabold text-foreground tabular-nums" id="currentTime">
          {`${dos(h12)}:${dos(n.getMinutes())}:${dos(seg)} ${n.getHours() < 12 ? 'AM' : 'PM'}`}
        </span>
        <span className={cn('clock-date text-xs text-muted-foreground', !enVentana && '@max-7xl:hidden')} id="currentDate">
          {`${DIAS[n.getDay()]}, ${n.getDate()} ${MESES[n.getMonth()]} ${n.getFullYear()}`}
        </span>
      </div>
    </div>
  );
}

/** En el celular el clima y el reloj no caben junto a los botones: se recogen en un botón con su tarjeta emergente. */
const estrecho = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches;

export function Ambiente() {
  const [movil, setMovil] = useState(estrecho);
  const [ab, setAb] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 760px)'), al = () => { setMovil(mq.matches); if (!mq.matches) setAb(false); };
    mq.addEventListener('change', al);
    return () => mq.removeEventListener('change', al);
  }, []);
  useEffect(() => {
    if (!ab) return;
    const fuera = (e: PointerEvent) => { if (!caja.current?.contains(e.target as Node)) setAb(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAb(false); };
    document.addEventListener('pointerdown', fuera); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', esc); };
  }, [ab]);
  if (!movil) return (
    <div className="hdr-ambient flex items-center gap-0.5 rounded-full border border-border/95 bg-card py-0.75 pr-3 pl-2 shadow-control @max-5xl:hidden dark:border-transparent dark:bg-foreground/5 dark:shadow-none [&>.header-weather]:mr-1.5 [&>.header-weather]:border-r [&>.header-weather]:border-border">
      <Clima />
      <Reloj />
    </div>
  );
  return (
    <div className="relative" ref={caja}>
      <button type="button" className={cn(BOTON_CAB, 'crm-header-notif-btn')} aria-expanded={ab} aria-label="Hora y clima" title="Hora y clima" onClick={() => setAb(!ab)}>
        <Icono n="clock" />
      </button>
      {ab && (
        <div className={cn(VENTANA_CAB, 'absolute top-full right-0 z-80 mt-2 flex origin-top-right flex-col items-start gap-1.5 rounded-2xl px-3 py-2.5 [&_.clock-svg]:size-8')} role="dialog" aria-label="Hora y clima">
          <Clima />
          <Reloj enVentana />
        </div>
      )}
    </div>
  );
}
