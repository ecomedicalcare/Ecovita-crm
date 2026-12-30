import { Alternar } from '@/kit';
import { ponerIdioma, useIdioma, type Idioma } from './idioma';

/** ES · EN de la reserva pública (Alternar del kit: 2 opciones, sin contenedor a lo ancho). */
export function CambiarIdioma() {
  const i = useIdioma();
  return (
    <Alternar
      className="w-fit flex-none"
      etiqueta={i === 'en' ? 'Language' : 'Idioma'}
      valor={i}
      onCambiar={(v) => ponerIdioma(v as Idioma)}
      opciones={[
        { valor: 'es', etiqueta: 'ES' },
        { valor: 'en', etiqueta: 'EN' },
      ]}
    />
  );
}
