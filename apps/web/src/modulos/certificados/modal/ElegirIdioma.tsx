import type { IdiomaInfoCert } from '@ecovita/shared';
import { Bandera } from '@/kit';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';

/** Selector de idioma con su bandera (pedido de Carlos): opciones del kit que se ajustan solas si hay muchos idiomas. */
interface Props { valor: string; idiomas: IdiomaInfoCert[]; onCambiar: (c: string) => void; etiqueta?: string }
export function ElegirIdioma({ valor, idiomas, onCambiar, etiqueta = 'Idioma' }: Props) {
  return (
    <GrupoOpciones etiqueta={etiqueta} className="flex flex-wrap">
      {idiomas.map((x) => (
        <Opcion key={x.codigo} seleccionado={x.codigo === valor} title={x.nombre_es} onClick={() => onCambiar(x.codigo)}>
          <span className="flex items-center gap-2"><Bandera pais={x.bandera} /> {x.nombre}</span>
        </Opcion>))}
    </GrupoOpciones>
  );
}
