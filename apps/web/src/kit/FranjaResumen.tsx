import { useState, type ReactNode } from 'react';
import { Boton } from './Boton';
import { Cifras, CifrasGrandes, type Cifra } from './Cifras';
import { Panel } from './Panel';
import { TarjetasCifra } from '@/components/ecognia/TarjetaCifra';

/**
 * Cifras con su «Resumen» (plantilla de página, opción A de Carlos, 9-dic-2026): arriba solo las pastillas con las
 * cifras clave, y las gráficas, medidores y listas del antiguo «Pulso» pasan a un panel lateral que abre el botón
 * «Resumen». Así la lista sube y no se pierde nada. El panel abre con las cifras grandes (las 4 primeras o `destacadas`),
 * luego la gráfica principal a lo ancho con su 2D·3D y debajo las tarjetas de dos en dos (`.ck-resumen`).
 */
export function FranjaResumen({ cifras, destacadas, etiqueta, titulo, meta, tarjetas, cabecera, pestanas, children }: {
  cifras: Cifra[]; destacadas?: Cifra[]; etiqueta?: string; titulo: ReactNode; meta?: ReactNode;
  /** Tarjetas de cifra en vez de pastillas (Carlos, 9-dic-2026). */
  tarjetas?: boolean;
  /** Arriba del panel, en vez de las cifras grandes: la pieza propia del módulo (su identidad). */
  cabecera?: ReactNode | ((cerrar: () => void) => ReactNode);
  /** Las pestañas de la página: el botón «Resumen» va en su misma línea, a la derecha (Carlos, 9-dic-2026). Van antes de
   *  las cifras: encabezado → secciones → filtros → contenido (app-7 P1, Carlos 13-dic-2026). */
  pestanas?: ReactNode;
  children: ReactNode | ((cerrar: () => void) => ReactNode);
}) {
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => setAbierto(false);
  const boton = <Boton variante="ghost" icono="sparkles" className="flex-none self-center max-md:mt-1 max-md:self-start" aria-haspopup="dialog" aria-expanded={abierto}
    onClick={() => setAbierto(true)}><span className="max-md:sr-only">Resumen</span></Boton>;
  return (
    <>
      {pestanas && <div className="flex min-w-0 items-center gap-2 max-md:items-start"><div className="min-w-0 flex-1">{pestanas}</div>{boton}</div>}
      {tarjetas ? <TarjetasCifra cifras={cifras} etiqueta={etiqueta} extra={pestanas ? undefined : boton} />
        : <Cifras cifras={cifras} etiqueta={etiqueta} extra={pestanas ? undefined : boton} />}
      <Panel abierto={abierto} onCerrar={cerrar} antetitulo="Resumen" iconoAntetitulo="sparkles" nombre={titulo} meta={meta} ancho>
        <div className="ck-resumen"><div className="ck-resumen__rejilla">{(typeof cabecera === 'function' ? cabecera(cerrar) : cabecera) ?? <CifrasGrandes cifras={destacadas ?? cifras.slice(0, 4)} />}{typeof children === 'function' ? children(cerrar) : children}</div></div>
      </Panel>
    </>
  );
}
