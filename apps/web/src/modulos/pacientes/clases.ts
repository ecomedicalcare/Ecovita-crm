import { cn } from '@/lib/utils';
import { FOCO } from '@/components/ecognia/tonos';

/**
 * Clases de Pacientes (Parte B, M1, 25-dic-2026): antes eran kit/estilos/ecovita/pacientes*.css. El color por sexo sale
 * de `data-sexo` con la utilidad `color-sexo` (estilos/tokens-pacientes.css): from-sexo, border-sexo/40…
 */

/** Texto apagado: segunda línea de una celda, notas. */
export const APAGADO = 'text-xs text-muted-foreground';
/** Teléfono o correo de la fila. */
export const CONTACTO = 'flex max-w-full min-w-0 items-center gap-2 text-xs leading-5 text-foreground no-underline [&>svg]:size-3.5 [&>svg]:flex-none';
export const ENLACE = cn('rounded-sm hover:text-primary hover:underline', FOCO);

/** Historia clínica: con expediente (verde), por crear (borde punteado) o sin permiso (gris). */
const HC = 'inline-flex max-w-full items-center gap-2 self-start rounded-full border px-2 py-0.5 text-xs font-semibold no-underline pointer-coarse:min-h-12 pointer-coarse:px-4 [&>svg]:size-3.5 [&>svg]:flex-none';
export const HC_ABIERTA = cn(HC, 'border-ok/25 bg-ok/10 text-ok-texto');
export const HC_CREAR = cn(HC, 'border-dashed border-marca/40 bg-marca-suave text-foreground hover:bg-marca/20', FOCO);
export const HC_SIN = cn(HC, 'border-transparent bg-muted text-muted-foreground');

/** Fila que se toca dentro del panel «Resumen» (pendientes, expedientes incompletos). */
export const PENDIENTE = 'flex w-full min-w-0 items-center gap-2 rounded-md border p-2 text-left text-sm text-foreground pointer-coarse:min-h-12';
export const PENDIENTE_BOTON = cn(PENDIENTE, 'cursor-pointer transition-colors hover:border-borde-fuerte', FOCO);

/** Tarjeta de la vista «Tarjetas»: centrada, con el tinte del sexo arriba. */
export const tarjeta = (elegida: boolean) =>
  cn(
    'color-sexo grid min-w-0 content-start justify-items-center gap-2 bg-linear-to-b from-sexo/8 to-transparent to-50% p-4 text-center transition animable:hover:-translate-y-1 hover:shadow-card-hover',
    elegida ? 'border-primary ring-3 ring-ring/20' : 'hover:border-sexo/40',
  );
export const DATO_TARJETA = 'min-w-0 text-xs font-semibold text-foreground';
