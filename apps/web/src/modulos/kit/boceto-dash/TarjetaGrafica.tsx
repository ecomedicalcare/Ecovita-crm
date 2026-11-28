import { useState, type ReactNode } from 'react';
import { Alternar, BotonIcono, Icono } from '@/kit';

/**
 * Tarjeta de gráfica del boceto: título, `Alternar` 2D · 3D dentro de la tarjeta (sin barra a lo ancho), «Girar» solo en
 * 3D y el menú ⋯ (ampliar, ver como tabla, descargar imagen, como el PHP). La elección 2D/3D se recuerda por usuario y
 * por gráfica en el navegador (aquí, en memoria).
 */
export function TarjetaGrafica({ titulo, sub, icono, children, extra }: {
  titulo: string; sub: string; icono: string; extra?: ReactNode;
  children: (modo: '2d' | '3d', giro: boolean) => ReactNode;
}) {
  const [modo, setModo] = useState<'2d' | '3d'>('2d');
  const [giro, setGiro] = useState(false);
  return (
    <article className="ck-card bd-tarjeta">
      <header className="bd-tarjeta__cab">
        <span className="bd-tarjeta__ico"><Icono n={icono} /></span>
        <div className="bd-tarjeta__tit">
          <h3>{titulo}</h3>
          <p>{sub}</p>
        </div>
        <div className="bd-tarjeta__her">
          {extra}
          <Alternar etiqueta="Vista de la gráfica" valor={modo} onCambiar={(v) => setModo(v as '2d' | '3d')}
            opciones={[{ valor: '2d', etiqueta: '2D' }, { valor: '3d', etiqueta: '3D' }]} />
          {modo === '3d' && <BotonIcono icono="rotate-cw" etiqueta="Girar la vista 3D" onClick={() => setGiro((g) => !g)} />}
          <BotonIcono icono="ellipsis" etiqueta="Más opciones de la gráfica" />
        </div>
      </header>
      {children(modo, giro)}
    </article>
  );
}
