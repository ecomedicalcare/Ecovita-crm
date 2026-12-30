/**
 * Catálogo oficial de movimiento de Ecognia (docs/plan-auditoria-estilo-movimiento.md, ronda mov-1).
 * Es la lista cerrada de efectos del CRM: cada pantalla usa uno de estos y ningún módulo inventa el suyo (MOV-11).
 * Duraciones: --ck-dur-control 150 ms, --ck-dur-panel 250 ms, --ck-dur-entrada 280 ms (estilos/tokens-linea.css).
 * Curva: --ck-ease (y --ck-spring solo para el «rebote» corto de una pieza que se elige). Con Movimiento apagado o
 * «reducir movimiento» del sistema todos quedan en un fundido instantáneo (sinMovimiento() en JS).
 * La muestra viva está en /kit › Movimiento.
 */
export interface EfectoMovimiento {
  nombre: string;
  /** Dónde vive en el kit (clase, pieza o función). */
  pieza: string;
  /** Duración: token o milisegundos fijos y por qué. */
  duracion: string;
  propiedad: string;
  /** Qué pasa con Movimiento apagado o «reducir movimiento». */
  reducido: string;
}

export const CATALOGO_MOVIMIENTO: readonly EfectoMovimiento[] = [
  { nombre: 'Aparición de pantalla', pieza: '.eco-aparece (marco/Aparicion.tsx)', duracion: 'entrada (280 ms)', propiedad: 'opacity + transform (sube 10 px)', reducido: 'aparece sin animar' },
  { nombre: 'Escalonado', pieza: '--eco-i en .eco-aparece', duracion: '30 ms entre piezas, tope de 5', propiedad: 'el mismo de la aparición', reducido: 'todo a la vez' },
  { nombre: 'Volver a una pantalla vista', pieza: '.eco-vuelve', duracion: 'panel (250 ms)', propiedad: 'opacity + transform (4 px)', reducido: 'sin animar' },
  { nombre: 'Modal', pieza: 'Modal (.ck-modal)', duracion: 'panel (250 ms) con rebote; en el celular sube como hoja en 280 ms', propiedad: 'opacity del fondo + transform', reducido: 'aparece sin animar' },
  { nombre: 'Hoja lateral', pieza: 'Panel (.ck-drawer)', duracion: 'panel (250 ms)', propiedad: 'transform (desliza)', reducido: 'aparece sin deslizar' },
  { nombre: 'Menú y popover', pieza: 'Menu, menús ⋯ (Radix)', duracion: 'control (150 ms)', propiedad: 'opacity + scale', reducido: 'sin animar' },
  { nombre: 'Aviso (toast)', pieza: 'toast() (kit/avisos.tsx, Sonner)', duracion: 'la de Sonner (≈ 400 ms; se lleva a panel en mov-4)', propiedad: 'opacity + transform', reducido: 'sin animar' },
  { nombre: 'Pestañas', pieza: 'PestanasGoo (kit/goo)', duracion: 'panel; filtro líquido solo mientras se mueve', propiedad: 'transform de la pastilla', reducido: 'la pastilla salta sin líquido' },
  { nombre: 'Interruptor de 2 o 3 opciones', pieza: 'Alternar', duracion: 'panel (350 ms con rebote)', propiedad: 'transform + ancho del indicador', reducido: 'salta sin animar' },
  { nombre: 'Botón, chip y fila', pieza: 'ck-btn, ck-chip, ck-filas', duracion: 'control (150 ms)', propiedad: 'color, fondo, borde, sombra y 1 px de subida', reducido: 'cambia de color sin subir' },
  { nombre: 'Esqueleto de carga', pieza: 'Cargando, EsqueletoModulo', duracion: 'un solo brillo de 1,8 s que cruza el esqueleto (solo mientras carga)', propiedad: 'background-position', reducido: 'quieto' },
  { nombre: 'Cifra y gráfica', pieza: 'Cifras, kit/graficas', duracion: 'entrada de Chart.js según Personalizar › Gráficos', propiedad: 'dibujo del lienzo', reducido: 'aparece completa' },
  { nombre: 'Cambio de tema', pieza: 'alternarTemaGota()', duracion: '640 ms (gesto único, pedido de Carlos)', propiedad: 'clip-path con View Transition', reducido: 'cambio directo' },
  { nombre: 'Entrada al CRM', pieza: 'lib/telon.ts', duracion: '≈ 1,1 s (una vez por sesión)', propiedad: 'transform + opacity', reducido: 'sin telón' },
];
