import { useState } from 'react';
import { Aviso } from '@/components/ecognia/Bloques';
import { Boton, BotonIcono } from '@/kit';
import { ponerNavegacion, useNavegacion } from '@/marco/navegacion';

/**
 * «¿Quieres volver al menú lateral?» (Carlos, 30-dic-2026): con la vista aplicaciones como forma de navegar, /apps
 * ofrece arriba volver a la vista normal de un toque. Se puede ocultar; el regreso sigue en el encabezado y en
 * Personalizar › Menú.
 */
const OCULTO = 'crm:aviso-volver-lateral';

export function VolverLateral() {
  const enApps = useNavegacion() === 'apps';
  const [oculto, setOculto] = useState(() => localStorage.getItem(OCULTO) === '1');
  if (!enApps || oculto) return null;
  const ocultar = () => {
    localStorage.setItem(OCULTO, '1');
    setOculto(true);
  };
  return (
    <Aviso
      icono="panel-left"
      titulo="¿Quieres volver al menú lateral?"
      accion={
        <>
          <Boton variante="primary" icono="panel-left" onClick={() => ponerNavegacion('lateral')}>
            Volver a la vista normal
          </Boton>
          <BotonIcono icono="x" etiqueta="Ocultar este aviso" onClick={ocultar} />
        </>
      }
    >
      Es la vista de siempre: los módulos a la izquierda, a un toque desde cualquier pantalla.
    </Aviso>
  );
}
