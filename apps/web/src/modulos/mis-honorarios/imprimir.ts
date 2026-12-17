import { imprimirDoc } from '../agenda/imprimir';
import { htmlConstancia, htmlLiq, htmlPagoLiq } from '../nomina/honorarios/imprimirLiq';
import { impresionConstancia, impresionLiq, impresionPago } from './api';

/** Los mismos impresos que entrega la administración (hon-3a, hon-3b2, hon-4a2), pedidos al portal del médico. */
export const imprimirMiLiq = async (id: number) => imprimirDoc(htmlLiq(await impresionLiq(id)));
export const imprimirMiPago = async (id: number) => imprimirDoc(htmlPagoLiq(await impresionPago(id)));
export const imprimirMiConstancia = async (anio: number) => imprimirDoc(htmlConstancia(await impresionConstancia(anio)));
