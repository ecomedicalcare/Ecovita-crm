import { Boton } from '@/kit';
import { Progress } from '@/components/ui/progress';
import type { useOido } from './oido/useOido';

/** eco-13 · Antes de bajar lo que entiende la voz se pregunta: son datos del celular de la persona. Después, cuánto va. */
export function BarraOido({ oido }: { oido: ReturnType<typeof useOido> }) {
  if (oido.carga.bajando) return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2">
      <p className="m-0 text-center text-sm">Descargando lo que entiende tu voz: {Math.round(oido.carga.van * 100)} %. Puedes seguir escribiendo.</p>
      <Progress aria-label="Descarga" value={oido.carga.van * 100} />
    </div>
  );
  if (oido.fase !== 'bajar') return null;
  return (
    <div role="group" aria-label="Hablarle por voz" className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 rounded-xl border border-menta/40 bg-noche-2/80 p-4 text-center text-sm">
      <p className="m-0">Para entenderte sin que tu voz salga de este equipo, se descargan {oido.mb} MB una sola vez. En el celular, mejor con wifi.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Boton tamano="sm" variante="ghost" className="pointer-coarse:min-h-12" onClick={oido.cancelar}>Ahora no</Boton>
        <Boton tamano="sm" variante="soft" icono="download" autoFocus className="pointer-coarse:min-h-12" onClick={() => void oido.bajar()}>Descargar</Boton>
      </div>
    </div>
  );
}
