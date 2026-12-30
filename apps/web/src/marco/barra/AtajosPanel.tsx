import { cn } from '@/lib/utils';
import { Fragment } from 'react';
import { Modal } from '@/kit/Modal';
import type { Atajo } from '../catalogo';

/** Panel de la lista de atajos; se carga al abrirlo por primera vez (la carga inicial está en su tope de 300 KB). */
const esMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** Lista de atajos en el Modal del kit (CMP-004, 28-dic-2026): antes era una ventana a mano y el foco se escapaba con Tab. */
export function Panel({ atajos, abierto, cerrar }: { atajos: Atajo[]; abierto: boolean; cerrar: () => void }) {
  const ctrl = esMac ? '⌘' : 'Ctrl';
  const fila = (teclas: string[], texto: string) => (
    <>
      <dt className="flex gap-0.75">
        {teclas.map((t) => (
          <kbd key={t} className={TECLA}>
            {t}
          </kbd>
        ))}
      </dt>
      <dd className="m-0">{texto}</dd>
    </>
  );
  return (
    <Modal abierto={abierto} onCerrar={cerrar} sinAvisoCambios tamano="sm" icono="keyboard" titulo="Atajos de teclado"
      subtitulo="Funcionan en cualquier módulo, menos cuando estás escribiendo en un campo.">
      <div className="flex flex-col gap-2">
        <h3 className={SECCION}>Generales</h3>
        <dl className={LISTA}>
          {fila([ctrl, 'K'], 'Buscar un módulo o una acción')}
          {fila(['/'], 'Ir al buscador de la página')}
          {fila(['['], 'Colapsar o expandir el menú')}
          {fila(['?'], 'Ver esta lista')}
          {fila(['Esc'], 'Cerrar un menú, el buscador o una ventana')}
        </dl>
        {atajos.length > 0 && (
          <>
            <h3 className={cn(SECCION, 'mt-2')}>Ir a un módulo · pulsa G y luego la letra</h3>
            <dl className={LISTA}>
              {atajos.map((a) => (
                <Fragment key={a.k}>{fila(['G', a.k], a.l)}</Fragment>
              ))}
            </dl>
          </>
        )}
      </div>
    </Modal>
  );
}

const SECCION = 'm-0 text-2xs font-bold tracking-widest uppercase text-muted-foreground';
const LISTA = 'm-0 grid grid-cols-tecla-texto items-center gap-x-3.5 gap-y-1.75 text-sm';

/** Tecla dibujada del panel de atajos (fase B4): borde del vidrio, más grueso abajo. */
const TECLA = 'rounded-md border border-b-2 border-barra-vidrio-borde bg-barra-campo px-1.5 py-px font-mono text-2xs font-semibold whitespace-nowrap';

