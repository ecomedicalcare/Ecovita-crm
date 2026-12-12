import { createElement } from 'react';
import { toast as sonner } from 'sonner';
import { Icono } from '@/kit';

/**
 * Aviso corto del header (modo claro u oscuro, «está en desarrollo»): ícono + texto, se va a los 2,6 s. Va por los
 * mismos avisos del kit (Sonner), arriba al centro, para no tapar la barra del celular ni el lugar del asistente de IA
 * (Carlos, 12-dic-2026). Solo el nombre va resaltado.
 */
export function avisoHeader(icono: string, texto: string, opciones: { resaltado?: string; tono?: 'warn' } = {}) {
  const color = opciones.tono === 'warn' ? 'text-aviso-texto' : 'text-info-texto';
  const msg = opciones.resaltado ? createElement('span', null, createElement('strong', null, opciones.resaltado), ` ${texto}`) : texto;
  sonner(msg, { id: 'aviso-cab', duration: 2600, icon: createElement(Icono, { n: icono, className: `size-4 ${color}` }) });
}
