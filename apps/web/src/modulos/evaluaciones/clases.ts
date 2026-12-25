/** Clases repetidas de Evaluación médica (Parte B, M1, 25-dic-2026; R1–R14). */
// Iniciales del paciente: las mismas de Empresas y Nómina (una sola definición).
export { INICIALES } from '../empresas/clases';
/** Ícono suelto en la columna Estado: tiene nota de evolución o consentimiento firmado. */
export const MARCA_MINI = 'grid size-6 flex-none place-items-center rounded-md bg-muted text-muted-foreground [&_svg]:size-3.5';
/** Texto de apoyo con su ícono. */
export const APOYO = 'm-0 flex items-start gap-2 text-sm text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none';
/** Fila de una lista corta con borde (tipos de estudio de la Agenda, empresas del envío). */
export const FILA_CAJA = 'flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-border bg-card p-4';
/** Paciente elegido y su resumen. */
export const ELEGIDO = 'flex min-w-0 flex-wrap items-center gap-4 rounded-lg border border-primary bg-muted p-4';
