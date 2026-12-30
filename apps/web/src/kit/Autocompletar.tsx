import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';

/**
 * Autocompletar con teclado = CK.ac(input, box, {buscar, pintar, elegir}) del CRM (.ck-ac):
 * busca desde 2 letras con 250 ms de espera, descarta respuestas viejas, ↑ ↓ Enter Esc, clic,
 * se cierra al hacer clic fuera y puede mostrar un mensaje cuando no hay resultados.
 */
export interface PropsAutocompletar<T> extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onSelect'> {
  buscar: (q: string) => Promise<T[]>;
  pintar: (item: T) => ReactNode;
  elegir: (item: T) => void;
  vacio?: (q: string) => ReactNode;
  minimo?: number;
  espera?: number;
  /** Modo controlado: el texto lo lleva el formulario (al elegir, el formulario pone el nombre elegido). */
  texto?: string;
  onTexto?: (s: string) => void;
}

export function Autocompletar<T>({ buscar, pintar, elegir, vacio, minimo = 2, espera = 250, className = 'ck-input', texto, onTexto, ...input }: PropsAutocompletar<T>) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<T[]>([]);
  const [hl, setHl] = useState(-1);
  const [abierto, setAbierto] = useState(false);
  const req = useRef(0);
  const espero = useRef(0);
  const caja = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  // buscar/vacio suelen llegar como funciones en línea: con refs no se vuelve a buscar (ni a abrir la lista) en cada render.
  const fn = useRef({ buscar, vacio });
  fn.current = { buscar, vacio };

  // El formulario vació el campo (ya agregó lo escrito): la búsqueda pendiente no debe abrir la lista ni dejar una opción
  // marcada, o el siguiente Enter agrega algo que nadie eligió (un diagnóstico, por ejemplo).
  useEffect(() => {
    if (texto === '') setQ('');
  }, [texto]);

  useEffect(() => {
    const t = q.trim();
    if (t.length < minimo) {
      req.current++;
      setItems([]);
      setAbierto(false);
      return;
    }
    const id = espero.current = window.setTimeout(async () => {
      const n = ++req.current;
      try {
        const r = (await fn.current.buscar(t)) ?? [];
        if (n !== req.current) return;
        setItems(r);
        setHl(r.length ? 0 : -1);
        setAbierto(r.length > 0 || !!fn.current.vacio);
      } catch {
        setItems([]);
        setAbierto(false);
      }
    }, espera);
    return () => window.clearTimeout(id);
  }, [q, minimo, espera]);

  // Abierta, la lista sale de su bloque: si este se dibuja diferido (bloques-diferidos / filas-diferidas) se recortaría
  useEffect(() => {
    const bloque = caja.current?.closest('.bloques-diferidos > *, .filas-diferidas > *');
    if (!abierto || !bloque) return;
    bloque.setAttribute('data-sin-diferir', '');
    return () => bloque.removeAttribute('data-sin-diferir');
  }, [abierto]);

  useEffect(() => {
    const fuera = (e: MouseEvent) => {
      if (!caja.current?.contains(e.target as Node) && e.target !== campo.current) setAbierto(false);
    };
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, []);

  const tomar = (i: number) => {
    const it = items[i];
    // Lo que se seguía buscando ya no cuenta: reabría la lista y otro Enter cambiaba lo elegido
    window.clearTimeout(espero.current);
    req.current++;
    setAbierto(false);
    setItems([]);
    if (it !== undefined) elegir(it);
  };

  return (
    <>
      <input
        ref={campo}
        className={className}
        value={texto ?? q}
        autoComplete="off"
        role="combobox"
        aria-expanded={abierto}
        {...input}
        onChange={(e) => { setQ(e.target.value); onTexto?.(e.target.value); }}
        onFocus={() => items.length && setAbierto(true)}
        onKeyDown={(e) => {
          if (!abierto) return;
          if (e.key === 'ArrowDown') (e.preventDefault(), setHl((h) => Math.min(items.length - 1, h + 1)));
          else if (e.key === 'ArrowUp') (e.preventDefault(), setHl((h) => Math.max(0, h - 1)));
          else if (e.key === 'Enter' && hl >= 0 && items[hl] !== undefined) (e.preventDefault(), tomar(hl));
          else if (e.key === 'Escape') (e.stopPropagation(), setAbierto(false));
        }}
      />
      <div ref={caja} className="ck-ac" role="listbox" hidden={!abierto}>
        {items.length
          ? items.map((it, i) => (
              <div
                key={i}
                className={`ck-ac__item ${i === hl ? 'is-hl' : ''}`}
                role="option"
                aria-selected={i === hl}
                onMouseDown={(e) => (e.preventDefault(), tomar(i))}
              >
                {pintar(it)}
              </div>
            ))
          : vacio && <div className="ck-ac__empty">{vacio(q)}</div>}
      </div>
    </>
  );
}
