import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { SweetAlertOptions, SweetAlertResult } from 'sweetalert2';
import { Icono } from './Icono';

/**
 * Avisos = CK.toast(tipo, msg, {accion, ms}) y CK.confirmar({...}) del CRM.
 * Uso: toast('ok', 'Guardado') desde cualquier parte; <Avisos /> va una sola vez en la app.
 * Apilados (pedido de Carlos, 22-nov-2026, estilo Sonner): el más nuevo adelante y los anteriores asomando detrás; al pasar
 * el puntero, al tocar o con el foco se abren en columna. Se ven todos sin tapar la pantalla.
 */
export type TipoAviso = 'ok' | 'error' | 'info' | 'live' | 'warn';
type Aviso = { id: number; tipo: TipoAviso; msg: string; accion?: { txt: string; fn: () => void }; fase: 'entra' | 'in' | 'out' };

const ICONO: Record<TipoAviso, string> = { ok: 'circle-check', error: 'circle-x', info: 'info', live: 'radio', warn: 'triangle-alert' };

let lista: Aviso[] = [];
let siguiente = 1;
const oyentes = new Set<(l: Aviso[]) => void>();
const emitir = () => oyentes.forEach((f) => f([...lista]));
const cambiar = (id: number, fase: Aviso['fase']) => {
  lista = lista.map((a) => (a.id === id ? { ...a, fase } : a));
  emitir();
};

/** Mientras la pila está abierta (puntero encima o foco) los avisos no se cierran solos. */
let pausa = false;
function quitarLuego(id: number, ms: number) {
  window.setTimeout(() => (pausa ? quitarLuego(id, 1200) : quitar(id)), ms);
}
function quitar(id: number) {
  if (!lista.some((a) => a.id === id && a.fase !== 'out')) return;
  cambiar(id, 'out');
  window.setTimeout(() => {
    lista = lista.filter((a) => a.id !== id);
    emitir();
  }, 250);
}

export function toast(tipo: TipoAviso, msg: string, opt: { accion?: { txt: string; fn: () => void }; ms?: number } = {}) {
  const id = siguiente++;
  lista = [...lista, { id, tipo, msg, accion: opt.accion, fase: 'entra' }];
  emitir();
  requestAnimationFrame(() => requestAnimationFrame(() => cambiar(id, 'in')));
  quitarLuego(id, opt.ms ?? (tipo === 'error' ? 7000 : 4200));
}

/** Contenedor de avisos (.ck-toasts). Montar una vez, dentro de la app. */
export function Avisos() {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  useEffect(() => {
    oyentes.add(setAvisos);
    return () => void oyentes.delete(setAvisos);
  }, []);

  const [abierto, setAbierto] = useState(false);
  const refs = useRef(new Map<number, HTMLDivElement>());
  const [altos, setAltos] = useState<Record<number, number>>({});
  useLayoutEffect(() => {
    const n: Record<number, number> = {};
    refs.current.forEach((el, id) => { n[id] = el.offsetHeight; });
    if (Object.keys(n).some((k) => n[+k] !== altos[+k]) || Object.keys(n).length !== Object.keys(altos).length) setAltos(n);
  });
  useEffect(() => { if (!avisos.length) setAbierto(false); }, [avisos.length]);
  useEffect(() => { pausa = abierto; }, [abierto]);
  // Del más nuevo (0) al más viejo: posición abierta (suma de alturas) o apilada (asoma 10 px y se achica)
  const vivos = avisos.filter((a) => a.fase !== 'out').reverse();
  const pos = new Map<number, { y: number; s: number; i: number }>();
  let suma = 0;
  vivos.forEach((a, i) => { pos.set(a.id, { y: abierto ? -suma : -i * 10, s: abierto ? 1 : 1 - i * 0.05, i }); suma += (altos[a.id] ?? 56) + 8; });
  return createPortal(
    <div className={`ck-toasts${abierto ? ' is-abierto' : ''}`} aria-live="polite" style={{ ['--ck-toasts-h' as string]: `${abierto ? suma : (altos[vivos[0]?.id ?? 0] ?? 56) + Math.min(2, vivos.length - 1) * 10}px` }}
      onPointerEnter={() => setAbierto(true)} onPointerLeave={() => setAbierto(false)} onFocus={() => setAbierto(true)} onBlur={() => setAbierto(false)}
      onClick={() => setAbierto(true)}>
      {avisos.map((a) => {
        const p = pos.get(a.id);
        return (
        <div key={a.id} ref={(el) => { if (el) refs.current.set(a.id, el); else refs.current.delete(a.id); }}
          className={`ck-toast ck-toast--${a.tipo} ${a.fase === 'in' ? 'is-in' : ''} ${a.fase === 'out' ? 'is-out' : ''}${p && p.i > 2 && !abierto ? ' is-oculto' : ''}`}
          style={p ? { ['--ty' as string]: `${p.y}px`, ['--ts' as string]: p.s, zIndex: 50 - p.i } : undefined}>
          <span className="ck-toast__ico">
            <Icono n={ICONO[a.tipo]} />
          </span>
          <span className="ck-toast__msg">{a.msg}</span>
          {a.accion && (
            <button
              type="button"
              className="ck-toast__btn"
              onClick={() => {
                a.accion!.fn();
                quitar(a.id);
              }}
            >
              {a.accion.txt}
            </button>
          )}
          <button type="button" className="ck-toast__x" aria-label="Cerrar" onClick={() => quitar(a.id)}>
            <Icono n="x" />
          </button>
        </div>);
      })}
    </div>,
    document.body,
  );
}

/**
 * Diálogo de confirmación con el estilo del kit (SweetAlert2 11, igual que el CRM).
 * Por defecto: ícono de advertencia, botón Cancelar, foco en Cancelar y botones invertidos.
 */
export async function confirmar(o: SweetAlertOptions): Promise<SweetAlertResult> {
  // SweetAlert se descarga solo la primera vez que se pide una confirmación (no pesa en la carga inicial)
  const [{ default: Swal }] = await Promise.all([import('sweetalert2'), import('sweetalert2/dist/sweetalert2.min.css')]);
  return Swal.fire({
    icon: 'warning',
    showCancelButton: true,
    cancelButtonText: 'Cancelar',
    focusCancel: true,
    reverseButtons: true,
    customClass: { popup: 'ck-swal', confirmButton: 'ck-swal__ok', cancelButton: 'ck-swal__no' },
    ...o,
  });
}
