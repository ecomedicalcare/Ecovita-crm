/**
 * Cambio de pantalla y scroll (pedido de Carlos, 19-nov-2026). El fundido con View Transitions entre módulos se quitó el
 * 27-dic-2026 (Carlos, auditoría de interfaz): era lo que más frenaba el cambio (400–1000 ms con él, 30–360 sin él). Ahora
 * los enlaces navegan solos con React Router y la entrada la hace Aparicion.tsx. Aquí queda la posición del scroll de cada
 * pantalla, para que volver a un módulo lo deje donde estaba, y la altura sostenida al cambiar un filtro.
 */
/** La altura se guarda por pantalla (ruta), no por filtros: los filtros, pestañas y vistas viven en la URL y no son otra pantalla. */
const clave = () => location.pathname;

/* ── posición del scroll por pantalla (solo en esta pestaña) ── */
const posiciones = new Map<string, number>();
export const guardarScroll = () => posiciones.set(clave(), window.scrollY);
/** Al llegar a una pantalla: si ya se visitó vuelve a su altura; si es nueva, arriba. */
export function ponerScroll(alAbrir = false) {
  // Al abrir la app sin posición guardada ya se está arriba: mover el scroll forzaba un recálculo antes de pintar
  if (alAbrir && !posiciones.has(clave())) return;
  const y = posiciones.get(clave()) ?? 0;
  window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
}

export function escucharScroll() {
  // La altura de cada pantalla se anota al desplazarse (en «atrás» la ruta ya cambió cuando llega el aviso)
  let pend = false;
  const alScroll = () => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; guardarScroll(); }); };
  window.addEventListener('scroll', alScroll, { passive: true });
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  return () => window.removeEventListener('scroll', alScroll);
}

/**
 * Al cambiar un filtro, una pestaña o una vista de la misma pantalla, la lista puede quedar más corta y el navegador subiría
 * la página (pedido de Carlos, 21-nov-2026). Se conserva la altura que tenía (el espacio de abajo queda en blanco) hasta que
 * la persona sube lo suficiente o cambia de pantalla; así el botón que tocó se queda donde estaba.
 */
let soltarAltura: (() => void) | null = null;
export function sostenerAltura() {
  const cuerpo = document.body, pantalla = document.querySelector<HTMLElement>('main > *');
  if (!pantalla || window.scrollY < 1) return;
  soltarAltura?.();
  cuerpo.style.minHeight = `${document.documentElement.scrollHeight}px`;
  // alto real: el final de la pantalla (no se estira)
  const real = () => pantalla.getBoundingClientRect().bottom + window.scrollY + 48;
  const revisar = () => { if (window.scrollY + window.innerHeight <= real()) soltarAltura?.(); };
  window.addEventListener('scroll', revisar, { passive: true });
  soltarAltura = () => { cuerpo.style.minHeight = ''; window.removeEventListener('scroll', revisar); soltarAltura = null; };
}
export const soltarAlturaSostenida = () => soltarAltura?.();
