import { useState } from 'react';
import { urlArchivo } from '@/lib/archivos';
import { cn } from '@/lib/utils';

/** Iniciales: primera letra de las dos primeras palabras (con tildes bien), o «U». */
export const inicialesDe = (nombre: string) =>
  nombre.trim().split(/\s+/).slice(0, 2).map((p) => Array.from(p)[0] ?? '').join('').toUpperCase() || 'U';

/** Burbuja del usuario: foto (si carga) o iniciales, con el punto «en línea». `tamano`: clases de tamaño y letra. */
export function Burbuja({ nombre, foto, punto = true, tamano = 'size-9 text-sm' }: { nombre: string; foto: string; punto?: boolean; tamano?: string }) {
  const [rota, setRota] = useState(false);
  return (
    <span className="eco-burbuja-wrap relative inline-grid">
      <span
        className={cn(
          'eco-burbuja relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-linear-135 from-primary to-acc-800 leading-none font-bold tracking-wide text-primary-foreground shadow-md ring-2 ring-card',
          tamano,
        )}
        aria-hidden="true"
      >
        {inicialesDe(nombre)}
        {foto && !rota && <img className="absolute inset-0 size-full object-cover" src={urlArchivo(foto) ?? undefined} alt="" onError={() => setRota(true)} />}
      </span>
      {punto && <span className="eco-burbuja__punto absolute -right-px -bottom-px size-2.75 rounded-full bg-ok ring-2 ring-card" aria-hidden="true" />}
    </span>
  );
}
