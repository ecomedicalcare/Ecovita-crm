import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Boton, Icono, Tarjeta } from '@/kit';
import { cn } from '@/lib/utils';
import { Conteo } from '@/components/ecognia/Insignias';
import { FILA_MIA, FILA_MIA_D, FILA_MIA_E, FILA_MIA_T, TARJETA, TARJETA_CAB, TARJETA_ICO, TARJETA_TIT, VACIO } from './clases';

/** Tarjeta de los paneles por persona (médico, con-5, y Recepción, con-7): ícono, título con su total, nota y el enlace a la lista completa. */
export function TarjetaMia({ icono, titulo, nota, total, ver, children }: { icono: string; titulo: string; nota: string; total?: number; ver?: { a: string; texto: string }; children: ReactNode }) {
  const ir = useNavigate();
  return (
    <Tarjeta libre como="article" clase={TARJETA}>
      <header className={TARJETA_CAB}>
        <span className={TARJETA_ICO}><Icono n={icono} /></span>
        <div className={cn(TARJETA_TIT, 'basis-32')}><h2 className="m-0 flex items-center gap-2 text-base font-bold text-foreground">{titulo}{!!total && <Conteo>{total >= 200 ? '200+' : total}</Conteo>}</h2><p>{nota}</p></div>
        {ver && <Boton variante="ghost" tamano="sm" icono="arrow-right" onClick={() => ir(ver.a)}>{ver.texto}</Boton>}
      </header>
      {children}
    </Tarjeta>
  );
}

/** `conBotones`: en el celular el botón baja de línea, y con más aire entre filas se ve de quién es. */
export const Filas = ({ conBotones, children }: { conBotones?: boolean; children: ReactNode }) => <ul className={cn('m-0 -ms-2 grid list-none gap-2 p-0', conBotones && 'max-sm:gap-6')}>{children}</ul>;
export const SinFilas = ({ icono, children }: { icono: string; children: ReactNode }) => <p className={VACIO}><Icono n={icono} />{children}</p>;

/** Fila: momento a la izquierda, qué es en medio y el estado a la derecha. Con `a` es un enlace; `accion` va aparte. */
export function FilaMia({ cuando, sub, titulo, detalle, estado, a, accion }: { cuando: string; sub?: string; titulo: ReactNode; detalle?: ReactNode; estado?: ReactNode; a?: string; accion?: ReactNode }) {
  const cuerpo = <>
    <b>{cuando}{sub && <small>{sub}</small>}</b>
    <span className={FILA_MIA_D}>
      <span className={FILA_MIA_T}><strong>{titulo}</strong>{detalle && <small>{detalle}</small>}</span>
      {estado && <span className={FILA_MIA_E}>{estado}</span>}
    </span>
  </>;
  return (
    <li className="flex min-w-0 flex-wrap items-center justify-end gap-2">
      {a ? <Link to={a} className={cn(FILA_MIA, 'no-underline hover:bg-muted')}>{cuerpo}</Link> : <div className={FILA_MIA}>{cuerpo}</div>}
      {accion}
    </li>
  );
}
