import { useState, type ReactNode } from 'react';
import { Autocompletar } from '@/kit';

/**
 * Buscador que se vacía al elegir (CIE-10, diagnósticos secundarios, Vademécum). Con `alEnter`, Enter sin una opción
 * resaltada agrega lo escrito a mano (como el CRM: «No está en el Vademécum. Pulsa Enter para agregar…»).
 */
interface Props<T> {
  id?: string;
  etiqueta: string;
  placeholder: string;
  buscar: (q: string) => Promise<T[]>;
  pintar: (x: T) => ReactNode;
  vacio?: (q: string) => ReactNode;
  elegir: (x: T) => void;
  alEnter?: (texto: string) => void;
}
export function Busca<T>({ id, etiqueta, placeholder, buscar, pintar, vacio, elegir, alEnter }: Props<T>) {
  const [t, setT] = useState('');
  return (
    <Autocompletar<T>
      id={id} type="search" aria-label={etiqueta} placeholder={placeholder} buscar={buscar} pintar={pintar} vacio={vacio}
      texto={t} onTexto={setT} elegir={(x) => { elegir(x); setT(''); }}
      onKeyDownCapture={(e) => {
        if (e.key !== 'Enter' || !alEnter || !t.trim()) return;
        const lista = e.currentTarget.nextElementSibling as HTMLElement | null;
        if (lista && !lista.hidden && lista.querySelector('.ck-ac__item.is-hl')) return;
        e.preventDefault();
        alEnter(t.trim());
        setT('');
      }}
    />
  );
}
