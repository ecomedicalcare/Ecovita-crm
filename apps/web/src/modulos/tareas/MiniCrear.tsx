import { useEffect, useRef, useState } from 'react';
import { BotonIcono, Icono, toast } from '@/kit';
import { enviar } from './api';
import type { Motor } from './semana/Calendario';

/**
 * El mini contenedor del CRM («crear: dibujar sobre un hueco (o un clic) crea la tarea y deja escribir el nombre ahí
 * mismo»): sale donde hiciste clic con el día y la hora; Intro la guarda, Esc la descarta, «Más opciones» abre el
 * formulario completo. Se puede arrastrar por el asa a otro día u hora (el calendario marca dónde cae).
 */
export interface PedidoMini { fecha: string; hora: string | null; duracion: number; x: number; y: number }
interface Props { pedido: PedidoMini | null; motor: Motor | null; onCerrar: () => void; masOpciones: (p: PedidoMini, titulo: string) => void }
const h12 = (h: string | null) => { if (!h) return 'Sin hora'; const [a = 0, b = 0] = h.split(':').map(Number); return `${a % 12 || 12}:${String(b).padStart(2, '0')} ${a < 12 ? 'a. m.' : 'p. m.'}`; };
const fechaTxt = (f: string) => new Date(`${f}T00:00:00Z`).toLocaleDateString('es-DO', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });

export function MiniCrear({ pedido, motor, onCerrar, masOpciones }: Props) {
  const [p, setP] = useState<PedidoMini | null>(pedido);
  const [titulo, setTitulo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [mano, setMano] = useState(false);
  const inp = useRef<HTMLInputElement>(null);
  useEffect(() => { setP(pedido); setTitulo(''); if (pedido) window.setTimeout(() => inp.current?.focus(), 60); }, [pedido]);
  if (!p) return null;
  const guardar = async () => {
    if (ocupado) return;
    if (!titulo.trim()) return toast('warn', 'Escribe el nombre de la tarea.');
    setOcupado(true);
    try { const r = await enviar('guardar', { titulo: titulo.trim(), fecha: p.fecha, hora: p.hora, duracion: p.duracion }); toast('ok', r.msg); onCerrar(); }
    catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo guardar.'); } finally { setOcupado(false); }
  };
  // arrastrar el mini contenedor por el asa: el calendario pinta el fantasma y, al soltar, toma el día y la hora
  const agarrar = (e: React.PointerEvent) => {
    if (!motor) return;
    e.preventDefault(); setMano(true);
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    const mv = (ev: PointerEvent) => { setP((a) => (a ? { ...a, x: ev.clientX - dx, y: ev.clientY - dy } : a)); motor.externo.mueve(ev.clientX, ev.clientY, 0, p.duracion); };
    const up = () => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); setMano(false);
      const r = motor.externo.suelta();
      if (r) setP((a) => (a ? { ...a, fecha: r.fecha, hora: r.hora } : a));
      inp.current?.focus();
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  };
  const left = Math.max(12, Math.min(p.x - 20, innerWidth - 300)), top = Math.max(12, Math.min(p.y - 16, innerHeight - 150));
  return (
    <div className={`tar-mini${mano ? ' is-mano' : ''}`} style={{ left, top }} role="dialog" aria-label="Tarea nueva"
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onCerrar(); } }}>
      <span className="tar-mini__asa" onPointerDown={agarrar} title="Arrastra a otro día u hora" aria-hidden="true"><Icono n="grip-vertical" /></span>
      <div className="tar-mini__c">
        <small><Icono n="calendar-clock" /> {fechaTxt(p.fecha)} · {h12(p.hora)}{p.hora ? ` · ${p.duracion} min` : ''}</small>
        <input ref={inp} autoFocus className="tar-mini__in" value={titulo} maxLength={200} placeholder="Escribe la tarea y pulsa Intro" aria-label="Nombre de la tarea"
          onChange={(e) => setTitulo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void guardar(); } }} />
        <span className="tar-mini__pie">
          <button type="button" onClick={() => masOpciones(p, titulo)}>Más opciones</button>
          <button type="button" className="is-ok" disabled={ocupado} onClick={() => void guardar()}><Icono n="check" /> Guardar</button>
        </span>
      </div>
      <BotonIcono icono="x" etiqueta="Descartar (Esc)" onClick={onCerrar} />
    </div>
  );
}
