import type { Horario } from '@ecovita/shared';
import { DIAS_SEMANA } from '@ecovita/shared';
import { Boton, BotonIcono, Campo, Interruptor } from '@/kit';
import { cn } from '@/lib/utils';

/**
 * Editor del horario de atención. Mejora sobre el CRM: cada día admite hasta 3 bloques (p. ej. mañana y tarde)
 * y avisa si se cruzan; el servidor lo vuelve a validar.
 */
export const cruces = (hs: Horario[]) =>
  Object.keys(DIAS_SEMANA).some((d) => {
    const l = hs.filter((h) => h.dia === Number(d)).sort((a, b) => a.inicio.localeCompare(b.inicio));
    return l.some((h, i) => h.fin <= h.inicio || (i > 0 && h.inicio < l[i - 1]!.fin));
  });

export function HorarioEditor({ valor, onCambiar }: { valor: Horario[]; onCambiar: (h: Horario[]) => void }) {
  const set = (dia: number, bloques: Horario[]) => onCambiar([...valor.filter((h) => h.dia !== dia), ...bloques].sort((a, b) => a.dia - b.dia || a.inicio.localeCompare(b.inicio)));
  return (
    <div className="flex flex-col gap-2">
      {Object.entries(DIAS_SEMANA).map(([d, nombre]) => {
        const dia = Number(d);
        const bloques = valor.filter((h) => h.dia === dia);
        const on = bloques.length > 0;
        const malos = bloques.some((h, i) => h.fin <= h.inicio || (i > 0 && h.inicio < bloques[i - 1]!.fin));
        return (
          <div key={d} className={cn('grid grid-cols-1 items-start gap-2 rounded-lg border border-transparent p-2 sm:grid-cols-md-horario sm:gap-4', on && 'bg-muted/60', malos && 'border-destructive/40')}>
            <Interruptor etiqueta={nombre} checked={on} onChange={(e) => set(dia, e.target.checked ? [{ dia, inicio: '08:00', fin: '17:00' }] : [])} />
            <div className="flex flex-col gap-2">
              {bloques.map((b, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2">
                  <Campo type="time" className="w-36" value={b.inicio} aria-label={`${nombre}: desde`} onChange={(e) => set(dia, bloques.map((x, j) => (j === i ? { ...x, inicio: e.target.value } : x)))} />
                  <span className="text-sm text-muted-foreground">a</span>
                  <Campo type="time" className="w-36" value={b.fin} aria-label={`${nombre}: hasta`} onChange={(e) => set(dia, bloques.map((x, j) => (j === i ? { ...x, fin: e.target.value } : x)))} />
                  {bloques.length > 1 && <BotonIcono icono="x" etiqueta="Quitar este bloque" onClick={() => set(dia, bloques.filter((_, j) => j !== i))} />}
                </div>
              ))}
              {on && bloques.length < 3 && (
                <Boton tamano="sm" icono="plus" className="self-start" onClick={() => set(dia, [...bloques, { dia, inicio: bloques[bloques.length - 1]!.fin, fin: '18:00' }])}>Otro bloque</Boton>
              )}
              {malos && <small className="text-xs text-destructive-texto" role="alert">Revisa las horas: se cruzan o terminan antes de empezar.</small>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
