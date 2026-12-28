/**
 * Columnas isométricas de BarrasEstado (se carga solo cuando alguien elige 3D). SVG puro, sin WebGL: frente = acento,
 * lado más oscuro y tapa más clara con color-mix (tokens de estilos/tokens-graficas.css), así sirve con cualquier paleta de Personalizar,
 * se imprime y se exporta. Detrás, la columna fantasma del período anterior.
 */
import { GEO } from './BarrasEstado';
import * as C from './clases';

export function Prisma({ x, y, h, giro, fantasma, w = GEO.ANCHO, dx = GEO.DX, dy = GEO.DY }:
  { x: number; y: number; h: number; giro: boolean; fantasma?: boolean; w?: number; dx?: number; dy?: number }) {
  const s = giro ? -1 : 1, lx = giro ? x : x + w;
  const tapa = `M${x} ${y - h} L${x + w} ${y - h} L${x + w + dx * s} ${y - h - dy} L${x + dx * s} ${y - h - dy} Z`;
  const lado = `M${lx} ${y - h} L${lx + dx * s} ${y - h - dy} L${lx + dx * s} ${y - dy} L${lx} ${y} Z`;
  return (
    <g className={C.PRISMA}>
      <path className={C.prismaLado(!!fantasma)} d={lado} />
      <rect className={C.prismaFrente(!!fantasma)} x={x} y={y - h} width={w} height={h} />
      <path className={C.prismaTapa(!!fantasma)} d={tapa} />
    </g>
  );
}

export default function Columnas3D({ x, piso, h, hp, giro, w = GEO.ANCHO, dx = GEO.DX, dy = GEO.DY }:
  { x: number; piso: number; h: number; hp: number; giro: boolean; w?: number; dx?: number; dy?: number }) {
  return (
    <>
      {hp > 0 && <Prisma x={x + dx * 0.9} y={piso - dy * 0.9} h={hp} giro={giro} w={w} dx={dx} dy={dy} fantasma />}
      {h > 0 && <Prisma x={x} y={piso} h={h} giro={giro} w={w} dx={dx} dy={dy} />}
    </>
  );
}
