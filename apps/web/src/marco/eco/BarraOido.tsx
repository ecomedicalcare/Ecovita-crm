import { Boton } from '@/kit';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import type { useOido } from './oido/useOido';

/** eco-13 · Antes de bajar lo que entiende la voz se pregunta: son datos del celular de la persona. Después, cuánto va. */
export function BarraOido({ oido, className }: { oido: ReturnType<typeof useOido>; /** Fuera de la noche de Eco, los colores de donde se use. */ className?: string }) {
  if (oido.carga.bajando) return (
    <div className="flex w-full flex-col gap-2">
      <p className="m-0 text-center text-sm">Descargando lo que entiende tu voz: {Math.round(oido.carga.van * 100)} %. Puedes seguir escribiendo.</p>
      <div className="flex items-center gap-2">
        <Progress aria-label="Descarga" value={oido.carga.van * 100} />
        <Boton tamano="sm" variante="ghost" className="flex-none pointer-coarse:min-h-12" onClick={oido.dejarDeBajar}>Cancelar</Boton>
      </div>
    </div>
  );
  if (oido.fase !== 'bajar') return null;
  return (
    <div role="group" aria-label="Hablarle por voz" className={cn('flex w-full flex-col items-center gap-4 rounded-lg border border-menta/40 bg-noche-2 p-6 text-center max-sm:p-4 text-sm', className)}>
      <p className="m-0">Para entenderte sin que tu voz salga de este equipo, se descargan {oido.mb} MB una sola vez. En el celular, mejor con wifi.</p>
      <div className="flex flex-wrap justify-center gap-2 xxs:w-full">
        <Boton tamano="sm" variante="ghost" className="xxs:w-full pointer-coarse:min-h-12" onClick={oido.cancelar}>Ahora no</Boton>
        <Boton tamano="sm" variante="soft" icono="download" autoFocus className="xxs:w-full pointer-coarse:min-h-12" onClick={() => void oido.bajar()}>Descargar</Boton>
      </div>
    </div>
  );
}
