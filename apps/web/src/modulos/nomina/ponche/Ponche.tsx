import { useState } from 'react';
import { Alternar } from '@/kit';
import { Horarios } from './Horarios';
import { Hoy } from './Hoy';
import { Marcas } from './Marcas';

/** Nómina › Ponche (pon-2a): la pestaña elige el conjunto y el Alternar la vista: quién llegó hoy, las marcas y los horarios. */
const VISTAS = [{ valor: 'hoy', etiqueta: 'Hoy' }, { valor: 'marcas', etiqueta: 'Marcas' }, { valor: 'horarios', etiqueta: 'Horarios' }];

export function Ponche() {
  const [v, setV] = useState('hoy');
  return (
    <div className="ck-apilado">
      <Alternar className="self-start" etiqueta="Vista del ponche" opciones={VISTAS} valor={v} onCambiar={setV} />
      {v === 'hoy' && <Hoy />}
      {v === 'marcas' && <Marcas />}
      {v === 'horarios' && <Horarios />}
    </div>
  );
}
