import { PRONUNCIACION, type Pronunciacion as Par } from '@ecovita/shared';
import { Boton, BotonIcono, Campo } from '@/kit';

/** eco-9 · Cómo se dice cada sigla: vale para las tres voces. */
export function Pronunciacion({ lista, onCambiar }: { lista: Par[]; onCambiar: (l: Par[]) => void }) {
  const cambiar = (i: number, x: Partial<Par>) => onCambiar(lista.map((p, j) => (j === i ? { ...p, ...x } : p)));
  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 text-sm text-muted-foreground">A la izquierda, como se escribe; a la derecha, como quieres que se oiga.</p>
      <ul aria-label="Siglas y cómo se dicen" className="m-0 grid list-none grid-cols-1 gap-x-6 gap-y-2 p-0 lg:grid-cols-2">
        {lista.map((p, i) => (
          <li key={i} className="flex items-center gap-2">
            <Campo id={`sigla-escrito-${i}`} className="w-1/3 flex-none" claseEntrada="max-sm:px-2 pointer-coarse:min-h-12" aria-label={`Sigla ${i + 1}`} value={p.escrito} maxLength={30} onChange={(e) => cambiar(i, { escrito: e.target.value })} />
            <Campo id={`sigla-dicho-${i}`} className="min-w-0 flex-1" claseEntrada="max-sm:px-2 pointer-coarse:min-h-12" aria-label={`Cómo se dice ${p.escrito || `la sigla ${i + 1}`}`} value={p.dicho} maxLength={60} onChange={(e) => cambiar(i, { dicho: e.target.value })} />
            <BotonIcono icono="x" etiqueta={`Quitar ${p.escrito || `la sigla ${i + 1}`}`} className="pointer-coarse:size-12" onClick={() => onCambiar(lista.filter((_, j) => j !== i))} />
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Boton tamano="sm" icono="plus" className="pointer-coarse:min-h-12" disabled={lista.length >= 40} onClick={() => onCambiar([...lista, { escrito: '', dicho: '' }])}>Agregar sigla</Boton>
        <Boton tamano="sm" variante="ghost" icono="rotate-ccw" className="pointer-coarse:min-h-12" onClick={() => onCambiar(PRONUNCIACION.map((p) => ({ ...p })))}>Volver a las de fábrica</Boton>
      </div>
    </div>
  );
}
