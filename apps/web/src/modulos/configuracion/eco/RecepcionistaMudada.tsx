import { BotonEnlace } from '@/kit';
import { Card } from '@/components/ui/card';
import { Vacio } from '@/components/ecognia/Vacio';

/** Comunicación, ronda 2 (1-ene-2027): la recepcionista y los canales viven en Comunicación; aquí queda el camino para quien los busque donde estaban. */
export const RecepcionistaMudada = () => (
  <Card className="p-6 max-sm:p-4"><Vacio icono="headset" titulo="La recepcionista está en Comunicación" detalle="Ahí se enciende, se prueba y se conectan WhatsApp, Instagram y Messenger, junto a las conversaciones."
    accion={<div className="flex flex-wrap justify-center gap-2 max-sm:w-full max-sm:*:w-full pointer-coarse:*:min-h-12">
      <BotonEnlace variante="primary" href="/comunicacion?s=recepcionista">Abrir Recepcionista</BotonEnlace>
      <BotonEnlace href="/comunicacion?s=canales">Abrir Canales</BotonEnlace>
    </div>} /></Card>
);
