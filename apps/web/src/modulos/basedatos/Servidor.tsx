import { Tarjeta } from '@/kit';
import { Pares } from '@/components/ecognia/Bloques';
import { Titulo } from './Titulo';
import type { Servidor as DatosServidor } from './tipos';

/** Con qué Node corre Ecognia en el hosting y desde qué carpeta: el panel de SmarterASP no lo dice. */
export function Servidor({ s }: { s: DatosServidor }) {
  // Las rutas de Windows no tienen espacios donde partir: se parten solas en el celular, con ancho tope para no apretar su etiqueta
  const ruta = (v: string) => <span className="ml-auto block max-w-44 break-all xxs:max-w-16 sm:max-w-none">{v}</span>;
  return (
    <Tarjeta aria-label="Servidor">
      <Titulo icono="monitor" titulo="Servidor" sub="El programa que mantiene Ecognia en marcha." />
      <Pares items={[{ clave: 'Node.js', valor: s.node }, { clave: 'Programa', valor: ruta(s.programa) }, { clave: 'Carpeta del sitio', valor: ruta(s.carpeta) }]} />
    </Tarjeta>
  );
}
