import { useId, type ReactNode } from 'react';
import { Autocompletar, type PropsAutocompletar } from '@/kit/Autocompletar';
import { CajaBusqueda } from '@/kit/Lista';
import { Envoltura, descrita, type Marco } from './Campos';

/**
 * Buscador con su etiqueta (twm-docmed-emitir, 25-dic-2026): el `Autocompletar` del kit con lupa (u otro `icono`, o una
 * bandera), etiqueta visible, ayuda y error, como los demás campos.
 */
export function CampoBuscar<T>({
  etiqueta,
  ayuda,
  error,
  obligatorio,
  className,
  icono,
  id,
  ...resto
}: Marco & PropsAutocompletar<T> & { icono?: ReactNode }) {
  const auto = useId();
  const i = id ?? auto;
  const m = { etiqueta, ayuda, error, obligatorio };
  return (
    <Envoltura id={i} {...m} className={className}>
      <CajaBusqueda clase="flex-none" icono={icono}>
        <Autocompletar<T>
          {...resto}
          id={i}
          required={obligatorio}
          aria-invalid={error ? true : undefined}
          aria-describedby={descrita(i, m)}
        />
      </CajaBusqueda>
    </Envoltura>
  );
}
