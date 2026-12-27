import { useState } from 'react';
import { tienePermiso } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Alternar, Apilado, Boton } from '@/kit';
import { Cierre } from './Cierre';
import { Horarios } from './Horarios';
import { Hoy } from './Hoy';
import { Marcas } from './Marcas';
import { ModalTableta } from './ModalTableta';

/** Nómina › Ponche (pon-2a): la pestaña elige el conjunto y el Alternar la vista: quién llegó hoy, las marcas, el cierre de la
 * asistencia (pon-4a) y los horarios. Quien gestiona el ponche crea aquí el enlace de la tableta (pon-5). */
const VISTAS = [{ valor: 'hoy', etiqueta: 'Hoy' }, { valor: 'marcas', etiqueta: 'Marcas' }, { valor: 'cierre', etiqueta: 'Cierre' }, { valor: 'horarios', etiqueta: 'Horarios' }];

export function Ponche() {
  const { usuario } = useAuth();
  const [v, setV] = useState('hoy');
  const [tableta, setTableta] = useState(false);
  const gestiona = tienePermiso(usuario?.permisos ?? [], usuario?.rol, 'puede_gestionar_ponche');
  return (
    <Apilado>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Alternar etiqueta="Vista del ponche" opciones={VISTAS} valor={v} onCambiar={setV} />
        {gestiona && <Boton icono="tablet" onClick={() => setTableta(true)}>Enlace para la tableta</Boton>}
      </div>
      {v === 'hoy' && <Hoy />}
      {v === 'marcas' && <Marcas />}
      {v === 'cierre' && <Cierre />}
      {v === 'horarios' && <Horarios />}
      {tableta && <ModalTableta onCerrar={() => setTableta(false)} />}
    </Apilado>
  );
}
