/**
 * Tonos comunes de las piezas del kit (docs/criterios-homogeneidad.md §2). El semántico va como punto, ícono o tinte
 * suave; la letra queda neutra. El acento nunca pinta letra ni ícono (R7).
 */
export type Tono = 'neutro' | 'ok' | 'aviso' | 'peligro' | 'info';

/** Punto de color (estado, leyenda). */
export const PUNTO: Record<Tono, string> = {
  neutro: 'bg-muted-foreground',
  ok: 'bg-ok',
  aviso: 'bg-aviso',
  peligro: 'bg-destructive',
  info: 'bg-info',
};

/** Tinte suave de fondo con borde a juego (pastilla, aviso, caja de ícono). */
export const SUAVE: Record<Tono, string> = {
  neutro: 'border-border bg-muted',
  ok: 'border-ok/25 bg-ok/10',
  aviso: 'border-aviso/30 bg-aviso/10',
  peligro: 'border-destructive/25 bg-destructive/10',
  info: 'border-info/25 bg-info/10',
};

/** Ícono o texto semántico legible (4.5:1) en claro y oscuro. */
export const TEXTO: Record<Tono, string> = {
  neutro: 'text-muted-foreground',
  ok: 'text-ok-texto',
  aviso: 'text-aviso-texto',
  peligro: 'text-destructive-texto',
  info: 'text-info-texto',
};

/** Ícono por defecto de cada tono (avisos y notas). */
export const ICONO_TONO: Record<Tono, string> = {
  neutro: 'info',
  ok: 'circle-check',
  aviso: 'triangle-alert',
  peligro: 'circle-alert',
  info: 'info',
};

/** Anillo de foco común: el que traen las primitivas de shadcn. */
export const FOCO = 'outline-none focus-visible:ring-3 focus-visible:ring-ring/50';

/** Deshabilitado común. */
export const APAGADO = 'disabled:cursor-not-allowed disabled:opacity-50';
