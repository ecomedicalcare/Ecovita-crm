import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { SweetAlertOptions, SweetAlertResult } from 'sweetalert2';
import { Icono } from './Icono';

/**
 * Avisos = CK.toast(tipo, msg, {accion, ms}) y CK.confirmar({...}) del CRM.
 * Uso: toast('ok', 'Guardado') desde cualquier parte; <Avisos /> va una sola vez en la app.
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
  window.setTimeout(() => quitar(id), opt.ms ?? (tipo === 'error' ? 7000 : 4200));
}

/** Contenedor de avisos (.ck-toasts). Montar una vez, dentro de la app. */
export function Avisos() {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  useEffect(() => {
    oyentes.add(setAvisos);
    return () => void oyentes.delete(setAvisos);
  }, []);

  return createPortal(
    <div className="ck-toasts" aria-live="polite">
      {avisos.map((a) => (
        <div key={a.id} className={`ck-toast ck-toast--${a.tipo} ${a.fase === 'in' ? 'is-in' : ''} ${a.fase === 'out' ? 'is-out' : ''}`}>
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
        </div>
      ))}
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
