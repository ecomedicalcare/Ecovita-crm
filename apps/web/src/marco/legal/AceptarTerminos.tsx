import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const ENLACE = 'text-foreground underline underline-offset-2';

/**
 * Términos de uso con versión nueva: no se sigue sin aceptarlos (clickwrap). La salida es cerrar sesión, nunca un
 * botón que cierre la ventana sin responder. Los textos se abren en otra pestaña para no perder lo que se estaba haciendo.
 */
export function AceptarTerminos({ error, onAceptar, onSalir }: { error: string; onAceptar: () => void; onSalir: () => void }) {
  return (
    <AlertDialog open>
      {/* Sobre los modales del kit (z-9700) y el menú (9800), bajo los avisos (10100): puede aparecer con un modal abierto */}
      <AlertDialogContent className="z-9900" claseFondo="z-9900" onEscapeKeyDown={(e) => e.preventDefault()}>
        <AlertDialogHeader>
          <AlertDialogTitle>Términos de uso y privacidad</AlertDialogTitle>
          <AlertDialogDescription className="leading-relaxed">
            Para seguir usando Ecognia, lee y acepta los{' '}
            <a className={ENLACE} href="/privacidad#terminos" target="_blank" rel="noopener">Términos de uso</a> y la{' '}
            <a className={ENLACE} href="/privacidad#privacidad" target="_blank" rel="noopener">Política de privacidad</a>.
            Ecognia solo usa{' '}
            <a className={ENLACE} href="/privacidad#cookies" target="_blank" rel="noopener">cookies necesarias</a>.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p role="alert" className="m-0 text-sm text-destructive-texto">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onSalir}>Cerrar sesión</AlertDialogCancel>
          <AlertDialogAction onClick={(e) => { e.preventDefault(); onAceptar(); }}>Acepto los términos</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
