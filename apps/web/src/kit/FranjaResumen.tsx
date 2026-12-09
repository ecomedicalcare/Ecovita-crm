import { useState, type ReactNode } from 'react';
import { Boton } from './Boton';
import { Cifras, CifrasGrandes, type Cifra } from './Cifras';
import { Panel } from './Panel';

/**
 * Cifras con su «Resumen» (plantilla de página, opción A de Carlos, 9-dic-2026): arriba solo las pastillas con las
 * cifras clave, y las gráficas, medidores y listas del antiguo «Pulso» pasan a un panel lateral que abre el botón
 * «Resumen». Así la lista sube y no se pierde nada. El panel abre con las cifras grandes (las 4 primeras o `destacadas`),
 * luego la gráfica principal a lo ancho con su 2D·3D y debajo las tarjetas de dos en dos (`.ck-resumen`).
 */
export function FranjaResumen({ cifras, destacadas, etiqueta, titulo, meta, children }:
  { cifras: Cifra[]; destacadas?: Cifra[]; etiqueta?: string; titulo: ReactNode; meta?: ReactNode; children: ReactNode | ((cerrar: () => void) => ReactNode) }) {
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => setAbierto(false);
  return (
    <>
      <Cifras cifras={cifras} etiqueta={etiqueta}
        extra={<Boton variante="ghost" icono="sparkles" aria-haspopup="dialog" aria-expanded={abierto} onClick={() => setAbierto(true)}>Resumen</Boton>} />
      <Panel abierto={abierto} onCerrar={cerrar} antetitulo="Resumen" iconoAntetitulo="sparkles" nombre={titulo} meta={meta} ancho>
        <div className="ck-resumen"><div className="ck-resumen__rejilla"><CifrasGrandes cifras={destacadas ?? cifras.slice(0, 4)} />{typeof children === 'function' ? children(cerrar) : children}</div></div>
      </Panel>
    </>
  );
}
