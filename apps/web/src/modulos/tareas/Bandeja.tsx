import { useEffect, useState } from 'react';
import type { EstadoBandeja, Tarea, VistaTareas } from '@ecovita/shared';
import { BotonIcono, Paginacion, Panel, PestanasGoo, Vacio, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { bandeja, claveBandeja, enviar } from './api';

/**
 * La bandeja de tareas.php en un panel lateral: una pestaña por estado (vencidas, hoy, próximas, sin hora, hechas y
 * todas las pendientes) con su número, búsqueda, en «equipo» la persona, y páginas de 40. Cada fila: el círculo la marca
 * hecha (o la reabre), la fila abre la tarea y, si está vencida, «A hoy» la trae al día de hoy.
 */
const ESTADOS: [EstadoBandeja, string, string][] = [['vencidas', 'Vencidas', 'alarm-clock'], ['hoy', 'Hoy', 'sun'], ['proximas', 'Próximas', 'calendar-days'],
  ['sinhora', 'Sin hora', 'clock'], ['completadas', 'Hechas', 'check-check'], ['pendientes', 'Todas', 'list-todo']];
const VACIO: Record<EstadoBandeja, [string, string]> = { vencidas: ['Nada vencido', 'Todo lo de días anteriores está hecho.'], hoy: ['Nada para hoy', 'No queda nada pendiente para hoy.'],
  proximas: ['Sin próximas', 'No hay tareas para los próximos días.'], sinhora: ['Sin tareas sin hora', 'Todas tienen su hora.'],
  completadas: ['Todavía no hay hechas', 'Las de los últimos 90 días salen aquí.'], pendientes: ['Nada pendiente', 'Estás al día.'] };
const fechaTxt = (f: string) => new Date(`${f}T00:00:00`).toLocaleDateString('es-DO', { weekday: 'short', day: 'numeric', month: 'short' });

interface Props { abierta: EstadoBandeja | null; ver: VistaTareas; hoy: string; onCerrar: () => void; onAbrir: (t: Tarea) => void; onMover: (t: Tarea, fecha: string) => void }

export function Bandeja({ abierta, ver, hoy, onCerrar, onAbrir, onMover }: Props) {
  const [estado, setEstado] = useState<EstadoBandeja>('hoy');
  const [texto, setTexto] = useState(''), [q, setQ] = useState('');
  const [persona, setPersona] = useState(0), [pagina, setPagina] = useState(1);
  const [ocupado, setOcupado] = useState(0);
  useEffect(() => { if (abierta) { setEstado(abierta); setPagina(1); } }, [abierta]);
  useEffect(() => { const t = window.setTimeout(() => { setQ(texto.trim()); setPagina(1); }, 300); return () => window.clearTimeout(t); }, [texto]);
  const clave = claveBandeja({ ver, estado, q, persona: ver === 'equipo' ? persona : 0, pagina });
  const { datos, error } = useConsulta(clave, () => bandeja(clave), { activa: !!abierta, mantener: true });

  const marcar = async (t: Tarea) => {
    if (ocupado) return;
    setOcupado(t.id);
    try {
      const x = await enviar('completar', { id: t.id, completada: !t.completada });
      toast('ok', x.msg, { ms: 6000, accion: { txt: 'Deshacer', fn: () => void enviar('completar', { id: t.id, completada: t.completada }) } });
    } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo marcar.'); } finally { setOcupado(0); }
  };
  const c = datos?.conteos;
  const lista = (
    <>
      {error && !datos && <p className="hc-err" role="alert">{error}</p>}
      {datos && !datos.tareas.length && <Vacio icono={estado === 'completadas' ? 'check-check' : 'party-popper'} titulo={VACIO[estado][0]} detalle={q ? 'Nada coincide con la búsqueda.' : VACIO[estado][1]} />}
      <ul className="tar-band">
        {datos?.tareas.map((t) => (
          <li key={t.id} className={`tar-band__f${t.completada ? ' is-hecha' : ''}${t.vencida ? ' is-venc' : ''}`}>
            <button type="button" className="tar-band__ok" aria-label={t.completada ? 'Reabrir' : 'Marcar hecha'} aria-pressed={t.completada}
              disabled={!t.puede_completar || ocupado === t.id} onClick={() => void marcar(t)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8.4 6.8 11 12 5.4" /></svg></button>
            <button type="button" className="tar-band__t" onClick={() => onAbrir(t)}>
              <b>{t.prioridad === 'alta' ? '! ' : ''}{t.titulo}</b>
              <small><i className={`tar-band__cat ep-c-${t.categoria}`} />{fechaTxt(t.fecha)}{t.hora ? ` · ${t.hora}` : ' · sin hora'}{t.paciente ? ` · ${t.paciente}` : ''}
                {t.asignado_nombre ? ` · ${t.asignado_nombre}` : t.compartida ? ' · equipo' : ''}{t.completada && t.completada_por_nombre ? ` · hecha por ${t.completada_por_nombre}` : ''}</small>
            </button>
            {t.vencida && t.puede_mover && <BotonIcono icono="calendar-check" etiqueta="Pasar a hoy" onClick={() => onMover(t, hoy)} />}
          </li>
        ))}
      </ul>
      {datos && datos.paginas > 1 && <Paginacion pagina={datos.pagina} paginas={datos.paginas} total={datos.total} desde={(datos.pagina - 1) * 40 + 1} hasta={Math.min(datos.total, datos.pagina * 40)} onIr={setPagina} />}
    </>
  );
  return (
    <Panel abierto={!!abierta} onCerrar={onCerrar} antetitulo="Tareas" iconoAntetitulo="inbox" nombre="Bandeja" ancho
      meta={<span>{c ? `${c.pendientes} pendientes · ${c.hechas_hoy} hechas hoy` : 'Cargando…'}</span>}>
      <div className="tar-band__filtros">
        <input className="ck-input" type="search" placeholder="Buscar por título, nota o paciente" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar tareas" />
        {ver === 'equipo' && !!datos?.personas.length && (
          <select className="ck-select" aria-label="Persona" value={persona} onChange={(e) => { setPersona(Number(e.target.value)); setPagina(1); }}>
            <option value={0}>Todo el equipo</option>
            {datos.personas.map((p) => <option key={p.id} value={p.id}>{p.nombre}{p.yo ? ' (yo)' : ''} · {p.pendientes}{p.vencidas ? ` (${p.vencidas} vencidas)` : ''}</option>)}
          </select>
        )}
      </div>
      <PestanasGoo etiqueta="Estado" className="tar-band__tabs" activa={estado} onCambiar={(v) => { setEstado(v as EstadoBandeja); setPagina(1); }}
        pestanas={ESTADOS.map(([v, l, i]) => ({ valor: v, etiqueta: l, icono: i, contador: c?.[v], ...(v === 'vencidas' && c?.vencidas ? { aviso: 'danger' as const } : {}) }))} />
      {lista}
    </Panel>
  );
}
