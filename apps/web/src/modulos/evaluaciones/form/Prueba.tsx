import type { OpcionEstado } from '@/kit';
import { Boton, Icono, Interruptor } from '@/kit';
import { APOYO } from '../clases';

/** Piezas chicas que comparten varias secciones: las respuestas con su tono y el «Se realizó» de cada prueba. */
export const SI_NIEGA: readonly OpcionEstado<'si' | 'no'>[] = [{ valor: 'si', etiqueta: 'Sí', icono: 'check', tono: 'aviso' }, { valor: 'no', etiqueta: 'Niega', icono: 'x', tono: 'neutro' }];
export const SI_NO: readonly OpcionEstado<'si' | 'no'>[] = [{ valor: 'si', etiqueta: 'Sí', icono: 'check', tono: 'aviso' }, { valor: 'no', etiqueta: 'No', icono: 'x', tono: 'neutro' }];

export const SeRealizo = ({ hecha, ro, poner }: { hecha: boolean; ro: boolean; poner: (x: boolean) => void }) =>
  <Interruptor etiqueta="Se realizó" checked={hecha} disabled={ro} onChange={(e) => poner(e.target.checked)} />;

/** La prueba no se hizo: lo dice y ofrece registrarla. */
export function SinPrueba({ que, ro, registrar }: { que: string; ro: boolean; registrar: () => void }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
      <p className={APOYO}><Icono n="circle-slash" /> No se realizó {que} en esta evaluación.</p>
      {!ro && <Boton variante="soft" tamano="sm" icono="plus" onClick={registrar}>Registrar {que}</Boton>}
    </div>
  );
}
