import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { VolanteDatos } from '@ecovita/shared';
import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Aviso } from '@/components/ecognia/Bloques';
import { ErrorValidacion, PaginaValidacion, VIDRIO } from '@/components/ecognia/Validacion';
import { urlLogoPublico } from '@/lib/archivos';
import { cn } from '@/lib/utils';
import { imprimirDoc } from '../../agenda/imprimir';
import { abrirVolantePublico } from '../api';
import { htmlVolante } from '../quincenas/imprimirVolante';

const PIE = 'flex flex-wrap justify-end gap-2 border-t border-border pt-4 *:max-xs:flex-1';

/**
 * /volante?t=… (nom-4, D3): el empleado abre su volante de pago con el enlace del correo, sin sesión. El enlace sirve
 * una vez y vence en 7 días; se gasta al tocar «Ver mi volante» (no al cargar la página, para que los revisores de
 * enlaces del correo no lo usen). Después puede imprimirlo o guardarlo en PDF.
 */
export default function PaginaVolante() {
  const [q] = useSearchParams();
  const t = q.get('t') ?? '';
  const [d, setD] = useState<VolanteDatos | null>(null);
  const [error, setError] = useState('');
  const [abriendo, setAbriendo] = useState(false);
  const abrir = async () => {
    setAbriendo(true);
    setError('');
    try {
      setD(await abrirVolantePublico(t));
    } catch (x) {
      setError((x as Error).message);
    } finally {
      setAbriendo(false);
    }
  };
  const k = d?.clinica;
  const centro = k
    ? { nombre: k.nombre, logo: urlLogoPublico(k.logo), rnc: k.rnc, telefono: k.telefono, direccion: k.direccion }
    : null;
  return (
    <PaginaValidacion
      titulo={`Volante de pago · ${k?.nombre || 'Ecognia'}`}
      centro={centro}
      sub="Volante de pago"
      provista="Nómina de"
    >
      {!t ? (
        <ErrorValidacion
          titulo="Falta el enlace de su volante"
          mensaje="Abra el botón «Ver mi volante» del correo que le enviamos."
          ayuda="Si no lo encuentra, pida a Recursos Humanos que se lo envíe otra vez."
        />
      ) : !d ? (
        <section className={cn(VIDRIO, 'grid gap-6 p-6 max-sm:p-4')}>
          <div className="grid gap-2">
            <h1 className="m-0 text-lg font-bold tracking-tight">Su volante de pago</h1>
            <p className="m-0 text-sm text-muted-foreground">
              El enlace es personal y sirve una sola vez. Al abrirlo podrá imprimirlo o guardarlo en PDF.
            </p>
          </div>
          {error && (
            <Aviso tono="peligro" titulo="No se pudo abrir">
              {error}
            </Aviso>
          )}
          <div className={PIE}>
            <Button size="lg" className="h-12" onClick={() => void abrir()} disabled={abriendo}>
              {abriendo ? <Spinner /> : <Icono n="receipt-text" />} Ver mi volante
            </Button>
          </div>
        </section>
      ) : (
        <section className={cn(VIDRIO, 'grid gap-6 p-6 max-sm:p-4')}>
          <iframe
            title="Volante de pago"
            sandbox=""
            srcDoc={htmlVolante(d, true)}
            className="aspect-3/4 w-full rounded-md border border-border bg-white"
          />
          <p className="m-0 text-sm text-muted-foreground">
            Este enlace ya se usó: guarde su volante ahora si lo necesita después.
          </p>
          <div className={PIE}>
            <Button size="lg" className="h-12" onClick={() => imprimirDoc(htmlVolante(d, true))}>
              <Icono n="printer" /> Imprimir o guardar en PDF
            </Button>
          </div>
        </section>
      )}
    </PaginaValidacion>
  );
}
