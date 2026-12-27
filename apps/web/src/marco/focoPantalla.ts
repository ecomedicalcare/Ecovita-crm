/**
 * Foco al cambiar de pantalla (auditoría de interfaz 27-dic, EST-006 / HOM-003). En una app de una sola página el foco
 * se quedaba en el enlace del menú o en la página entera y el lector de pantalla no decía nada. Ahora, al abrir otra
 * pantalla, el foco pasa a su título (h1): el lector lo anuncia y el teclado sigue desde ahí.
 * No se lo quita a un campo ni a un modal: solo actúa si el foco estaba en la página, el menú, la cabecera o la barra.
 */
const NAVEGACION = '.crm-sidebar, header, nav';
const INTENTOS = 60; // ~1 s: la pantalla puede estar bajando todavía

export function enfocarPantalla() {
  let n = 0;
  const intentar = () => {
    const h1 = document.querySelector<HTMLElement>('main h1');
    if (!h1) {
      if (++n < INTENTOS) requestAnimationFrame(intentar);
      return;
    }
    const activo = document.activeElement;
    if (activo && activo !== document.body && !activo.closest(NAVEGACION)) return;
    if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
    h1.focus({ preventScroll: true });
  };
  requestAnimationFrame(intentar);
}
