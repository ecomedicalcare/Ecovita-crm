import { Button } from '@/components/ui/button';
import { LogoGoogle, LogoMicrosoft } from '@/components/ecognia/LogosMarca';

/**
 * acc-2/acc-3 · «Continuar con Google» y «Continuar con Microsoft». Son enlaces normales a la API (redirección, sin
 * scripts de terceros por la CSP). Cada uno aparece solo si el servidor tiene sus claves.
 */
const BOTON = 'h-12 rounded-xl text-sm font-bold text-foreground';

export function BotonesExternos({ externos }: { externos?: { google: boolean; microsoft: boolean } }) {
  return (
    <>
      {externos?.google && (
        <Button asChild variant="outline" className={BOTON}>
          <a href="/api/auth/google" data-google>
            <LogoGoogle />
            Continuar con Google
          </a>
        </Button>
      )}
      {externos?.microsoft && (
        <Button asChild variant="outline" className={BOTON}>
          <a href="/api/auth/microsoft" data-microsoft>
            <LogoMicrosoft />
            Continuar con Microsoft
          </a>
        </Button>
      )}
    </>
  );
}
