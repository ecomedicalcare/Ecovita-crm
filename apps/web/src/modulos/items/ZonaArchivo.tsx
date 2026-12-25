import type { ReactNode } from 'react';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { SUB } from './clases';

/** Zona para soltar o elegir un archivo (imagen del ítem, Excel de cambios): toda la caja es el botón. */
export function ZonaArchivo({ icono, titulo, detalle, acepta, elegir }: { icono: string; titulo: ReactNode; detalle: ReactNode; acepta: string; elegir: (f: File | undefined) => void }) {
  return (
    <label className="relative flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed border-border p-4 focus-within:ring-3 focus-within:ring-ring/50 hover:border-primary/50"
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); elegir(e.dataTransfer.files[0]); }}>
      <input type="file" className="absolute inset-0 cursor-pointer opacity-0" accept={acepta} onChange={(e) => elegir(e.target.files?.[0])} />
      <CajaIcono icono={icono} tono="info" tamano="lg" /><span className="grid min-w-0"><b className="wrap-anywhere">{titulo}</b><small className={SUB}>{detalle}</small></span>
    </label>
  );
}
