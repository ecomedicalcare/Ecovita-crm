import { BotonEnlace } from '@/kit';
import { Card } from '@/components/ui/card';
import { Bandeja } from '../configuracion/eco/Bandeja';
import { Canales as Cuentas } from '../configuracion/eco/Canales';

/** Comunicación › Canales: las cuentas de Meta, cómo trabaja la bandeja y dónde están los avisos que salen solos. */
export function Canales() {
  return (
    <>
      <Cuentas />
      <Bandeja />
      <Card className="flex-row flex-wrap items-center justify-between gap-4 p-6 max-sm:p-4" role="region" aria-label="Recordatorios, correo y SMS">
        <div className="flex min-w-0 flex-1 basis-56 flex-col gap-2">
          <h3 className="m-0 text-base font-semibold">Recordatorios, correo y SMS</h3>
          <p className="m-0 text-sm text-muted-foreground">Los avisos de citas que Ecognia envía solo se configuran aparte.</p>
        </div>
        <BotonEnlace className="max-sm:w-full pointer-coarse:min-h-12" href="/configuracion/hub">Abrir recordatorios</BotonEnlace>
      </Card>
    </>
  );
}
