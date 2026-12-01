import { useSyncExternalStore, type ReactNode } from 'react';
import { MotionConfig } from 'motion/react';

/*
 * Envoltura de `motion` (docs/plan-css-propio.md §2.4). Toda animación de `motion` va dentro de <Movimiento>:
 * respeta «reducir movimiento» del sistema y el de Personalizar (<html data-motion="off">).
 * Se importa en la pantalla que anima, nunca en la carga inicial (presupuesto de 300 KB de JS).
 */
const observar = (avisar: () => void) => {
  const obs = new MutationObserver(avisar);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
  return () => obs.disconnect();
};
const apagado = () => document.documentElement.dataset.motion === 'off';

export function Movimiento({ children }: { children: ReactNode }) {
  const sinMovimiento = useSyncExternalStore(observar, apagado, () => false);
  return <MotionConfig reducedMotion={sinMovimiento ? 'always' : 'user'}>{children}</MotionConfig>;
}
