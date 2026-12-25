import { useEffect, useState, type CSSProperties } from 'react';
import { ETIQUETAS_PACIENTE } from '@ecovita/shared';
import { Icono, toast } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { invalidar } from '@/lib/consulta';
import { etiquetas as guardar } from '../api';
import { FOCO } from '../clases';

/** Etiquetas rápidas de la ficha: chips de color y un selector (Popover del kit) para ponerlas o quitarlas. */
export function Etiquetas({ id, lista, editar }: { id: number; lista: string[]; editar: boolean }) {
  const [sel, setSel] = useState(lista);
  useEffect(() => setSel(lista), [lista]);
  const alternar = async (k: string) => {
    const nueva = sel.includes(k) ? sel.filter((x) => x !== k) : [...sel, k];
    setSel(nueva);
    try {
      const r = await guardar(id, nueva);
      if (!r.success) (toast('error', r.error), setSel(sel));
      else invalidar('/api/pacientes');
    } catch {
      toast('error', 'No se pudo conectar con el servidor.');
      setSel(sel);
    }
  };
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {sel.map((k) => {
        const e = ETIQUETAS_PACIENTE[k];
        return e ? (
          <span key={k} style={{ ['--c' as string]: e[2] } as CSSProperties}
            className="sombra-etiqueta inline-flex items-center gap-1.5 rounded-full bg-c px-2.5 py-1 text-xs font-extrabold text-white"><Icono n={e[1]} /> {e[0]}</span>
        ) : null;
      })}
      {editar && (
        <Popover>
          <PopoverTrigger className={`inline-flex min-h-8 pointer-coarse:min-h-12 cursor-pointer items-center gap-2 rounded-full border border-dashed border-foreground/45 bg-transparent px-4 py-2 text-xs font-bold text-foreground hover:border-primary hover:text-primary ${FOCO}`}>
            <Icono n={sel.length ? 'pencil' : 'tag'} /> {sel.length ? 'Etiquetas' : 'Agregar etiqueta'}
          </PopoverTrigger>
          <PopoverContent align="start" aria-label="Etiquetas del paciente" collisionPadding={8} className="w-screen max-w-sm rounded-2xl border-border bg-card p-4 text-foreground">
            <b className="block">Etiquetas del paciente</b>
            <small className="mt-0.5 mb-2 block text-xs text-muted-foreground">Se ven en la lista y en su ficha. Toca para poner o quitar.</small>
            <div className="flex flex-wrap gap-2">
              {Object.entries(ETIQUETAS_PACIENTE).map(([k, [t, ico, c]]) => (
                <Chip key={k} color={c} icono={ico} seleccionado={sel.includes(k)} onClick={() => void alternar(k)}>{t}</Chip>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
