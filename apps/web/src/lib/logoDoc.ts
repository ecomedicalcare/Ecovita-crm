import {
  IDENTIDAD_DEF,
  estiloLogo,
  type DatosMarco,
  type GrupoLogo,
  type IdentidadDocs,
  type PapelLogo,
} from '@ecovita/shared';
import { leerConsulta } from './consulta';

/**
 * El logo de la clínica en los impresos (logo-3, docs/propuesta-logo-clinica.md §2.2.4–5). Una sola regla para todos:
 * sale si su grupo está encendido en Mi empresa › Identidad en documentos, con el ancho y el alto configurados hasta
 * el tope del papel, en la posición elegida y, en los tickets térmicos, en blanco y negro si así se pidió. Los datos
 * llegan con el marco (GET /api/marco), que ya está cargado cuando alguien imprime; si no, valen los de fábrica.
 */
export const identidad = (): IdentidadDocs =>
  leerConsulta<DatosMarco>('/api/marco')?.clinica.identidad ?? IDENTIDAD_DEF;

/** ¿Sale el logo en este grupo de documentos? */
export const logoEnGrupo = (g: GrupoLogo) => identidad().grupos[g];

const att = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const LADO = { izquierda: 'left', centro: 'center', derecha: 'right' } as const;

/** `<img>` del logo para un impreso en HTML, o '' si su grupo está apagado o no hay logo. */
export function imgLogo(src: string | null | undefined, grupo: GrupoLogo, papel: PapelLogo, extra = ''): string {
  const i = identidad();
  if (!src || !i.grupos[grupo]) return '';
  const bn = (papel === 't80' || papel === 't58') && i.bn ? ';filter:grayscale(1) contrast(1.2)' : '';
  return `<img src="${att(src)}" alt="" style="${estiloLogo(i, papel)}${bn}${extra ? `;${extra}` : ''}">`;
}

/** Bloque del logo en su propia fila (tickets, recibos): alineado según la posición elegida. */
export function filaLogo(img: string, margen = '0 0 1.5mm'): string {
  if (!img) return '';
  const lado = LADO[identidad().alinear];
  return `<div style="text-align:${lado};margin:${margen};line-height:0">${img}</div>`;
}

/**
 * Membrete de tres columnas (logo · datos de la clínica · número del documento): dónde va el logo según la posición.
 * Izquierda = primera celda (como siempre); derecha = última celda; centro = una fila propia, centrada, arriba.
 */
export function partesMembrete(img: string, pie = 'padding-bottom:6px'): { arriba: string; izq: string; der: string } {
  if (!img) return { arriba: '', izq: '', der: '' };
  const celda = (lado: string) => `<td style="width:1%;vertical-align:middle;${pie};padding-${lado}:10px">${img}</td>`;
  const al = identidad().alinear;
  return al === 'centro'
    ? { arriba: `<div style="text-align:center;margin-bottom:4px">${img}</div>`, izq: '', der: '' }
    : al === 'derecha'
      ? { arriba: '', izq: '', der: celda('left') }
      : { arriba: '', izq: celda('right'), der: '' };
}

/** Atajo: las partes del membrete con el logo de un grupo, ya medido para el papel. */
export const membreteLogo = (src: string | null | undefined, grupo: GrupoLogo, papel: PapelLogo = 'carta') =>
  partesMembrete(imgLogo(src, grupo, papel));
