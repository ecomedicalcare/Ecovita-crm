/**
 * Pulso financiero (pulso_get del CRM, contabilidad.php): la franja de cifras grandes de Contabilidad, Tesorería y Ventas.
 * La API arma cada celda (cifra, a dónde lleva y sus datos en pastillas) y la web solo la pinta con `PulsoDinero` del kit.
 */
export type TonoPulso = 'ok' | 'warn' | 'danger' | '';
export interface DatoPulso { texto: string; tono?: TonoPulso; icono?: string }
export interface CeldaPulso { clave: string; etiqueta: string; icono: string; valor: number; ruta: string; datos: DatoPulso[] }
