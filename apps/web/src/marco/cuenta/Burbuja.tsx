import { useState } from 'react';
import { urlArchivo } from '@/lib/archivos';

/** Iniciales: primera letra de las dos primeras palabras (con tildes bien), o «U». */
export const inicialesDe = (nombre: string) =>
  nombre.trim().split(/\s+/).slice(0, 2).map((p) => Array.from(p)[0] ?? '').join('').toUpperCase() || 'U';

/** Burbuja del usuario: foto (si carga) o iniciales, con el punto «en línea». */
export function Burbuja({ nombre, foto, punto = true }: { nombre: string; foto: string; punto?: boolean }) {
  const [rota, setRota] = useState(false);
  return (
    <span className="eco-burbuja-wrap">
      <span className="eco-burbuja" aria-hidden="true">
        {inicialesDe(nombre)}
        {foto && !rota && <img src={urlArchivo(foto) ?? undefined} alt="" onError={() => setRota(true)} />}
      </span>
      {punto && <span className="eco-burbuja__punto" aria-hidden="true" />}
    </span>
  );
}
