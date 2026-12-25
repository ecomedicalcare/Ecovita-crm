import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { DocumentoHonorario } from '@ecovita/shared';
import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Aviso } from '@/components/ecognia/Bloques';
import { ErrorValidacion, PaginaValidacion, VIDRIO } from '@/components/ecognia/Validacion';
import { urlLogoPublico } from '@/lib/archivos';
import { cn } from '@/lib/utils';
import { imprimirDoc } from '../../agenda/imprimir';
import { abrirHonorarioPublico } from './api';
import { htmlConstancia, htmlLiq, htmlPagoLiq } from './imprimirLiq';

const PIE = 'flex flex-wrap justify-end gap-2 border-t border-border pt-4 *:max-xs:flex-1';

/**
 * /honorario?t=… (hon-3b2): el médico abre su liquidación, su comprobante de pago o su constancia anual (hon-4a2) con el enlace del correo, sin sesión.
 * Igual que el volante de nómina: el enlace sirve una vez y vence en 7 días, y se gasta al tocar el botón (no al cargar
 * la página, para que los revisores de enlaces del correo no lo usen). Después puede imprimirlo o guardarlo en PDF.
 */
export default function PaginaHonorario() {
  const [q] = useSearchParams();
  const t = q.get('t') ?? '';
  const [d, setD] = useState<DocumentoHonorario | null>(null);
  const [error, setError] = useState('');
  const [abriendo, setAbriendo] = useState(false);
  const abrir = async () => {
    setAbriendo(true);
    setError('');
    try { setD(await abrirHonorarioPublico(t)); } catch (x) { setError((x as Error).message); } finally { setAbriendo(false); }
  };
  const k = d?.datos.clinica;
  const centro = k ? { nombre: k.nombre, logo: urlLogoPublico(k.logo), rnc: k.rnc, telefono: k.telefono, direccion: k.direccion } : null;
  const html = !d ? '' : d.doc === 'pago' ? htmlPagoLiq(d.datos, true) : d.doc === 'constancia' ? htmlConstancia(d.datos, true) : htmlLiq(d.datos, true);
  const nombre = d?.doc === 'pago' ? 'Comprobante de pago' : d?.doc === 'constancia' ? 'Constancia de retención' : 'Liquidación de honorarios';
  return (
    <PaginaValidacion titulo={`Honorarios · ${k?.nombre || 'Ecognia'}`} centro={centro} sub="Honorarios médicos" provista="Honorarios de">
      {!t ? (
        <ErrorValidacion titulo="Falta el enlace" mensaje="Abra el botón del correo que le enviamos."
          ayuda="Si no lo encuentra, pida a la administración de la clínica que se lo envíe otra vez." />
      ) : !d ? (
        <section className={cn(VIDRIO, 'grid gap-6 p-6 max-sm:p-4')}>
          <div className="grid gap-2">
            <h1 className="m-0 text-lg font-bold tracking-tight">Sus honorarios</h1>
            <p className="m-0 text-sm text-muted-foreground">El enlace es personal y sirve una sola vez. Al abrirlo podrá imprimirlo o guardarlo en PDF.</p>
          </div>
          {error && <Aviso tono="peligro" titulo="No se pudo abrir">{error}</Aviso>}
          <div className={PIE}>
            <Button size="lg" className="h-12" onClick={() => void abrir()} disabled={abriendo}>
              {abriendo ? <Spinner /> : <Icono n="file-check" />} Ver mis honorarios
            </Button>
          </div>
        </section>
      ) : (
        <section className={cn(VIDRIO, 'grid gap-6 p-6 max-sm:p-4')}>
          <iframe title={nombre} sandbox="" srcDoc={html} className="aspect-3/4 w-full rounded-md border border-border bg-white" />
          <p className="m-0 text-sm text-muted-foreground">Este enlace ya se usó: guarde el documento ahora si lo necesita después.</p>
          <div className={PIE}>
            <Button size="lg" className="h-12" onClick={() => imprimirDoc(html)}><Icono n="printer" /> Imprimir o guardar en PDF</Button>
          </div>
        </section>
      )}
    </PaginaValidacion>
  );
}
