import { useMemo } from 'react';
import { CLAVES_RECORRIDO, type ClaveRecorrido, type PanelRecorridos } from '@ecovita/shared';
import { Boton, Celda, Tabla } from '@/kit';
import { CeldaAcciones, CeldaPrincipal, Fila, Lista } from '@/kit/Lista';
import { Insignia } from '@/components/ecognia/Insignias';
import { usePaginas } from '../comun';
import { paraQuien, tituloDe } from './comun';

/** Los 37 recorridos: para quién son obligatorios, cuántos los terminaron y si les sirvieron. */
export function ListaRecorridos({ d, onEditar }: { d: PanelRecorridos; onEditar: (k: ClaveRecorrido) => void }) {
  const cuentas = useMemo(() => {
    const m = new Map<ClaveRecorrido, { tocan: number; hechos: number; si: number; no: number }>();
    for (const p of d.personas) for (const r of p.recorridos) {
      const c = m.get(r.clave) ?? { tocan: 0, hechos: 0, si: 0, no: 0 };
      c.tocan++; if (r.estado === 'terminado') c.hechos++; if (r.sirvio) c.si++; if (r.sirvio === false) c.no++;
      m.set(r.clave, c);
    }
    return m;
  }, [d.personas]);
  const { filas, pie } = usePaginas<ClaveRecorrido>([...CLAVES_RECORRIDO]);
  return (
    <section aria-labelledby="rec-lista" className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h3 id="rec-lista" className="m-0 text-base font-semibold">Los recorridos</h3>
        <p className="m-0 text-sm text-muted-foreground">Decide cuáles son obligatorios y para quién, cambia lo que explican o apágalos.</p>
      </div>
      <Lista etiqueta="Los recorridos">
        <Tabla etiqueta="Los recorridos" cols="minmax(10rem,1.6fr) minmax(8rem,1.2fr) minmax(7rem,.8fr) minmax(7rem,.8fr) 7rem 6rem" cabeceras={['Recorrido', 'Obligatorio para', 'Lo terminaron', '¿Les sirvió?', 'Estado']} paginacion={pie}>
          {filas.map((k) => {
            const c = cuentas.get(k), apagado = d.ajustes.apagados.includes(k), cambios = Object.keys(d.ajustes.textos[k] ?? {}).length;
            return (
              <Fila key={k}>
                <CeldaPrincipal nombre={tituloDe(k)} detalle={cambios ? (cambios === 1 ? '1 explicación tuya' : `${cambios} explicaciones tuyas`) : undefined} />
                <Celda etiqueta="Obligatorio para">{paraQuien(d.ajustes.obligatorios[k])}</Celda>
                <Celda etiqueta="Lo terminaron"><span className="tabular-nums">{c ? `${c.hechos} de ${c.tocan}` : 'Sin datos'}</span></Celda>
                <Celda etiqueta="¿Les sirvió?"><span className="tabular-nums">{c && c.si + c.no ? `${c.si} sí · ${c.no} no` : 'Sin datos'}</span></Celda>
                <Celda etiqueta="Estado"><Insignia tono={apagado ? 'neutro' : 'ok'}>{apagado ? 'Apagado' : 'Activo'}</Insignia></Celda>
                <CeldaAcciones><Boton tamano="sm" aria-label={`Editar el recorrido ${tituloDe(k)}`} onClick={() => onEditar(k)}>Editar</Boton></CeldaAcciones>
              </Fila>
            );
          })}
        </Tabla>
      </Lista>
    </section>
  );
}
