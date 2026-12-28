import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Boton, type VarianteBoton } from '../Boton';
import { Icono } from '../Icono';
import { Modal } from '../Modal';
import type { IconoConfirmar, OpcionesConfirmar, ResultadoConfirmar } from './tipos';

const ICONO: Record<IconoConfirmar, { n: string; tono: string }> = {
  warning: { n: 'triangle-alert', tono: 'bg-aviso/15 text-aviso' },
  error: { n: 'circle-x', tono: 'bg-destructive/12 text-destructive-texto' },
  success: { n: 'circle-check', tono: 'bg-ok/15 text-ok' },
  info: { n: 'info', tono: 'bg-info/12 text-info' },
  question: { n: 'circle-help', tono: 'bg-primary/12 text-foreground' },
};

/** El color que pedía cada llamada a SweetAlert, convertido a una variante del botón del kit. */
function varianteDe(color?: string): VarianteBoton {
  const c = (color ?? '').toLowerCase();
  // S7 (TOK-015): mejor el nombre de la variante que un color fijo; los hex viejos siguen funcionando
  if (c === 'danger' || c === 'ok') return c;
  if (['#dc2626', '#e11d48', '#ef4444', '#b91c1c', '#d33'].includes(c)) return 'danger';
  if (['#059669', '#16a34a', '#10b981'].includes(c)) return 'ok';
  return 'primary';
}

/** Ventana de confirmación del kit, sobre Modal (foco atrapado, Escape, capas y hoja en el celular). El foco inicial va con
 * data-autofocus, que el Modal busca al abrir: «Cancelar» en lo destructivo (ACC-002, 28-dic-2026). */
export function Confirmacion({ opciones: o, onFin }: { opciones: OpcionesConfirmar; onFin: (r: ResultadoConfirmar) => void }) {
  const [abierto, setAbierto] = useState(true);
  const [valor, setValor] = useState(o.input === 'checkbox' ? String(Number(o.inputValue ?? 0) ? 1 : 0) : String(o.inputValue ?? ''));
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const cuerpo = useRef<HTMLDivElement>(null);
  const hecho = useRef(false);
  const id = useId();

  const fin = (r: ResultadoConfirmar) => {
    if (hecho.current) return;
    hecho.current = true;
    setAbierto(false);
    onFin(r);
  };
  const valorFinal = () => (o.input === 'checkbox' ? Number(valor) : valor);
  const descartar = (dismiss: ResultadoConfirmar['dismiss']) => fin({ isConfirmed: false, isDenied: false, isDismissed: true, dismiss });

  const confirmarla = async () => {
    if (ocupado) return;
    setOcupado(true);
    try {
      if (o.input && o.inputValidator) {
        const msg = await o.inputValidator(valor);
        if (msg) return setError(msg);
      }
      let v: unknown = o.input ? valorFinal() : true;
      if (o.preConfirm) {
        const r = await o.preConfirm(valor);
        if (r === false) return;
        if (r !== undefined) v = r;
      }
      fin({ isConfirmed: true, isDenied: false, isDismissed: false, value: v });
    } finally {
      setOcupado(false);
    }
  };
  const negar = () => fin({ isConfirmed: false, isDenied: true, isDismissed: false, value: o.returnInputValueOnDeny ? valorFinal() : false });

  useEffect(() => {
    const ventana = cuerpo.current?.closest<HTMLElement>('.ck-modal');
    if (ventana) o.didOpen?.(ventana);
    if (!o.timer) return;
    const t = window.setTimeout(() => descartar('timer'), o.timer);
    return () => window.clearTimeout(t);
    // Solo al abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enter = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && o.input !== 'textarea') {
      e.preventDefault();
      void confirmarla();
    }
  };
  const ico = o.icon ? ICONO[o.icon] : null;
  const idCampo = `${id}-campo`;
  const idError = `${id}-error`;
  const campoProps = {
    id: idCampo,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? idError : undefined,
    placeholder: o.inputPlaceholder,
    ...o.inputAttributes,
  };
  const cambiar = (v: string) => (setValor(v), setError(null));
  const conCampo = !!o.input && o.input !== 'checkbox';

  const botones = [
    o.showCancelButton && (
      <Boton key="no" variante="ghost" data-autofocus={o.focusCancel && !conCampo ? '' : undefined} onClick={() => descartar('cancel')}>
        {o.cancelButtonText}
      </Boton>
    ),
    o.showDenyButton && (
      <Boton key="negar" variante={o.denyButtonColor ? varianteDe(o.denyButtonColor) : 'danger-ghost'} onClick={negar}>
        {o.denyButtonText ?? 'No'}
      </Boton>
    ),
    o.showConfirmButton !== false && (
      <Boton key="si" variante={varianteDe(o.confirmButtonColor)} ocupado={ocupado} data-autofocus={!o.focusCancel && !conCampo ? '' : undefined} onClick={() => void confirmarla()}>
        {o.confirmButtonText ?? 'Aceptar'}
      </Boton>
    ),
  ].filter(Boolean);

  return (
    <Modal alerta sinAvisoCambios idDescripcion={o.text || o.html ? `${id}-texto` : undefined} abierto={abierto} onCerrar={() => descartar('esc')} titulo={o.title ?? ''} tamano="sm" pie={botones.length ? <div className="ck-modal__foot-r">{o.reverseButtons === false ? botones.reverse() : botones}</div> : undefined}>
      <div ref={cuerpo} className="flex flex-col items-center gap-3 text-center">
        {ico && (
          <span className={`grid size-12 place-items-center rounded-full text-2xl ${ico.tono}`} aria-hidden="true">
            <Icono n={ico.n} />
          </span>
        )}
        {o.text && <p id={`${id}-texto`} className="m-0 text-sm text-muted-foreground">{o.text}</p>}
        {/* HTML armado por el código del módulo, como en SweetAlert */}
        {o.html && <div id={o.text ? undefined : `${id}-texto`} className="w-full text-sm text-muted-foreground" dangerouslySetInnerHTML={{ __html: o.html }} />}
        {o.input && (
          <div className="ck-field w-full text-left">
            {o.inputLabel && (
              <label className="ck-label" htmlFor={idCampo}>
                {o.inputLabel}
              </label>
            )}
            {o.input === 'checkbox' ? (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" {...campoProps} placeholder={undefined} checked={valor === '1'} onChange={(e) => cambiar(e.target.checked ? '1' : '0')} />
                {o.inputPlaceholder}
              </label>
            ) : o.input === 'textarea' ? (
              <textarea className="ck-textarea" data-autofocus="" {...campoProps} value={valor} onChange={(e) => cambiar(e.target.value)} />
            ) : o.input === 'select' ? (
              <select className="ck-select w-full" data-autofocus="" {...campoProps} value={valor} onChange={(e) => cambiar(e.target.value)} onKeyDown={enter}>
                {o.inputPlaceholder && <option value="">{o.inputPlaceholder}</option>}
                {Object.entries(o.inputOptions ?? {}).map(([k, t]) => (
                  <option key={k} value={k}>
                    {t}
                  </option>
                ))}
              </select>
            ) : (
              <input className="ck-input" type={o.input} data-autofocus="" {...campoProps} value={valor} onChange={(e) => cambiar(e.target.value)} onKeyDown={enter} />
            )}
            {error && (
              <p id={idError} role="alert" className="m-0 text-xs font-semibold text-destructive-texto">
                {error}
              </p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
