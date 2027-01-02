import { tipoPapelera } from '@ecovita/shared';
import { Boton, Modal } from '@/kit';
import type { EstadoPapelera } from './usePapelera';

/** Después de un lote: lo que no volvió o no se borró, y por qué. Las citas que solo chocan por la hora pueden volver como sobrecupo. */
export function ModalFallidos({ p }: { p: EstadoPapelera }) {
  const { lista: l, de } = p.fallidos, citas = l.filter((f) => f.sobrecupo), cerrar = p.cerrarFallidos;
  const nombre = (f: (typeof l)[number]) => f.titulo ?? tipoPapelera(f.tipo)?.nombre ?? 'Elemento';
  return (
    <Modal abierto={l.length > 0} onCerrar={cerrar} sinAvisoCambios icono="triangle-alert" titulo={de === 'borrar' ? (l.length === 1 ? 'Un elemento no se borró' : `${l.length} elementos no se borraron`)
        : l.length === 1 ? 'Un elemento no volvió' : `${l.length} elementos no volvieron`}
      subtitulo={de === 'borrar' ? 'Este es el motivo de cada uno.' : 'Siguen en la papelera.'}
      pie={<><Boton variante="ghost" onClick={cerrar}>Cerrar</Boton>
        {citas.length > 0 && <Boton variante="primary" icono="calendar-plus" className="h-auto min-h-9 min-w-0 shrink py-2 whitespace-normal pointer-coarse:min-h-12" disabled={p.ocupado}
          onClick={() => void p.restaurar(citas.map((f) => ({ ...f, titulo: nombre(f) })), true)}>{citas.length === 1 ? 'Restaurar la cita como sobrecupo' : `Restaurar ${citas.length} citas como sobrecupo`}</Boton>}</>}>
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {l.map((f) => <li key={`${f.tipo}:${f.id}`} className="flex flex-col gap-1 text-sm wrap-anywhere"><b className="font-semibold">{nombre(f)}</b><span className="text-muted-foreground">{f.motivo}</span></li>)}
      </ul>
    </Modal>
  );
}
