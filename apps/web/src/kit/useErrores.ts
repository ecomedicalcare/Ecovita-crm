import { useRef, useState } from 'react';
import { toast } from './avisos';
import { sinMovimiento } from './formato';

type Revision<T> =
  | { success: true; data: T }
  | { success: false; error: { issues: readonly { path: readonly PropertyKey[]; message: string }[] } };

/** Primer mensaje de cada campo (la clave es el primer tramo de la ruta del esquema: `monto`, `empleado_id`…). */
function porCampo(issues: readonly { path: readonly PropertyKey[]; message: string }[]) {
  const m: Record<string, string> = {};
  for (const i of issues) {
    const k = String(i.path[0] ?? '');
    if (!(k in m)) m[k] = i.message;
  }
  return m;
}

/**
 * Errores bajo cada campo con la regla de shared (M3, FRM-002/004). `revisar` arma y valida los datos con el mismo
 * esquema Zod que usa la API:
 *   - `para('monto')` va en `CampoControl {...e.para('monto')}`: da el error de ese campo y lo vuelve a revisar al salir
 *     de él (y al escribir, si ya tenía error).
 *   - `validar()` al guardar: muestra todos los errores, lleva el foco al primero y devuelve los datos o null.
 *   - `limpiar()` al abrir el modal de nuevo.
 * Un error que no es de ningún campo visible sale con `general` (va en un Aviso). Sin `revisar`, `validar(esquema.safeParse(…))`
 * revisa al guardar y cada error se quita al corregir su campo.
 */
export function useErrores<T = unknown>(revisar?: () => Revision<T>) {
  const [errores, setErrores] = useState<Record<string, string>>({});
  const tocados = useRef(new Set<string>());
  const conAviso = useRef(false);
  const fn = useRef(revisar);
  fn.current = revisar;
  const ver = (todos: boolean, dada?: Revision<T>) => {
    const r = dada ?? fn.current!();
    const m = r.success ? {} : porCampo(r.error.issues);
    setErrores(todos ? m : Object.fromEntries(Object.entries(m).filter(([k]) => tocados.current.has(k))));
    return r;
  };
  const para = (k: string) => ({
    error: errores[k] ?? null,
    onSalir: () => {
      if (!fn.current) return;
      tocados.current.add(k);
      // Espera a que el valor nuevo llegue al estado del formulario antes de revisar
      requestAnimationFrame(() => ver(false));
    },
    // Sin `revisar` (el esquema se arma al guardar): al corregir el campo, su error se quita
    onCambio: () => {
      if (fn.current) { tocados.current.add(k); requestAnimationFrame(() => ver(false)); return; }
      setErrores((m) => { const { [k]: _, ...resto } = m; return resto; });
    },
  });
  /** Al guardar. Con `dada` (el resultado de `safeParse` armado en ese momento) no hace falta `revisar`. */
  const validar = <D = T>(dada?: Revision<D>): D | null => {
    const r = ver(true, dada as unknown as Revision<T>) as unknown as Revision<D>;
    if (r.success) return r.data;
    for (const k of Object.keys(porCampo(r.error.issues))) tocados.current.add(k);
    requestAnimationFrame(() => {
      const zona = document.activeElement?.closest('[role="dialog"]') ?? document;
      const el = zona.querySelector<HTMLElement>('[aria-invalid="true"]');
      // Un error sin campo a la vista y sin Aviso propio (`general`) sale en un toast, para que nunca quede oculto
      if (!el && !conAviso.current) toast('error', r.error.issues[0]?.message ?? 'Revisa los datos.');
      el?.focus();
      el?.scrollIntoView({ block: 'center', behavior: sinMovimiento() ? 'auto' : 'smooth' });
    });
    return null;
  };
  /** Un paso de un asistente: revisa solo `claves` (con `revisar`), muestra sus errores y dice si están bien. */
  const revisarCampos = (claves: readonly string[]) => {
    const r = fn.current!();
    const m = r.success ? {} : porCampo(r.error.issues);
    for (const k of claves) tocados.current.add(k);
    const malos = Object.entries(m).filter(([k]) => tocados.current.has(k));
    setErrores(Object.fromEntries(malos));
    const enPaso = malos.some(([k]) => claves.includes(k));
    if (enPaso) requestAnimationFrame(() => document.activeElement?.closest('[role="dialog"]')?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    return !enPaso;
  };
  const limpiar = () => {
    tocados.current.clear();
    setErrores({});
  };
  /** Mensaje de las claves que no tienen campo en pantalla (`visibles` = las que sí). */
  const general = (visibles: readonly string[]) => {
    conAviso.current = true;
    return generalDe(visibles);
  };
  const generalDe = (visibles: readonly string[]) => Object.entries(errores).find(([k]) => !visibles.includes(k))?.[1] ?? null;
  return { para, validar, revisarCampos, limpiar, general, errores };
}
