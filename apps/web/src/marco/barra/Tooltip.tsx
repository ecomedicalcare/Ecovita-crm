import { useEffect, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';

/**
 * Tooltip flotante del menú colapsado, con el contador («Agenda · 3 citas pendientes hoy») = sidebar.js › setupTooltips:
 * por delegación sobre .crm-nav-item y .crm-btn-create (también los favoritos); se oculta al hacer scroll en el menú
 * o al cambiar el estado del menú. Solo con mouse o foco: en táctil el menú colapsado no existe (es un panel).
 */
interface Tip {
  texto: string;
  extra: string;
  tono: string;
  top: number;
  left: number;
}
const SEL = '.crm-nav-item, .crm-btn-create';

export function TooltipMenu({ aside, activo, version }: { aside: RefObject<HTMLElement | null>; activo: boolean; version: number }) {
  const [tip, setTip] = useState<Tip | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => setVisible(false), [version]);

  useEffect(() => {
    const sb = aside.current;
    if (!sb) return;
    const mostrar = (el: HTMLElement) => {
      if (!activo) return;
      let texto = el.dataset.tip ?? '';
      let extra = '';
      const b = el.querySelector<HTMLElement>('.badge-count');
      if (!texto) {
        texto = el.querySelector('.text')?.textContent?.trim() ?? el.getAttribute('aria-label') ?? '';
        extra = b ? (b.getAttribute('title') ?? b.textContent?.trim() ?? '') : '';
      }
      if (!texto) return;
      const r = el.getBoundingClientRect();
      const s = sb.getBoundingClientRect();
      setTip({ texto, extra, tono: b ? (/badge-count--(\w+)/.exec(b.className)?.[1] ?? '') : '', top: r.top + r.height / 2, left: s.right + 10 });
      requestAnimationFrame(() => setVisible(true));
    };
    const ocultar = () => setVisible(false);
    const over = (e: MouseEvent) => {
      const el = (e.target as Element).closest<HTMLElement>(SEL);
      if (el && sb.contains(el)) mostrar(el);
    };
    const out = (e: MouseEvent) => {
      const el = (e.target as Element).closest<HTMLElement>(SEL);
      if (el && !el.contains(e.relatedTarget as Node)) ocultar();
    };
    const foco = (e: FocusEvent) => {
      const el = (e.target as Element).closest<HTMLElement>(SEL);
      if (el) mostrar(el);
    };
    const nav = sb.querySelector('.crm-nav');
    sb.addEventListener('mouseover', over);
    sb.addEventListener('mouseout', out);
    sb.addEventListener('focusin', foco);
    sb.addEventListener('focusout', ocultar);
    nav?.addEventListener('scroll', ocultar, { passive: true });
    return () => {
      sb.removeEventListener('mouseover', over);
      sb.removeEventListener('mouseout', out);
      sb.removeEventListener('focusin', foco);
      sb.removeEventListener('focusout', ocultar);
      nav?.removeEventListener('scroll', ocultar);
    };
  }, [aside, activo]);

  if (!tip) return null;
  return createPortal(
    <div
      className={`crm-sidebar-tooltip${visible && activo ? ' is-visible' : ''}`}
      role="tooltip"
      data-tono={tip.tono}
      style={{ top: tip.top, left: tip.left }}
    >
      <b>{tip.texto}</b>
      {tip.extra && <span>{tip.extra}</span>}
    </div>,
    document.body,
  );
}
