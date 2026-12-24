/**
 * Secciones de un módulo abierto desde Apps (app-4b, Carlos 12-dic-2026, docs/plan-vista-app.md): en el celular las
 * pestañas de la página pasan a una rejilla de íconos con el color del módulo (`ico-app`, --app que pone el marco en
 * <main data-app>), la etiqueta debajo y la activa marcada. En tablet y escritorio no cambia nada (todo va con max-md:).
 * Solo la barra principal de la página: no las de tarjetas, paneles ni modales, y solo si todas las pestañas llevan ícono.
 */
export function esSecciones(bar: HTMLElement, conIconos: boolean): boolean {
  const main = bar.closest<HTMLElement>('main[data-app]');
  if (!main || !conIconos) return false;
  if (bar.closest('.ck-card, .ck-modal, .ck-drawer, [role=tabpanel]')) return false;
  return main.querySelector('.ck-goo') === bar;
}

/**
 * Las secciones van justo debajo del encabezado de la página, antes de cifras y gráficas (app-7, plan-vista-app.md): cada
 * página ya las pone ahí en su JSX (P1). Marca el bloque que las contiene, su contenedor y el encabezado, para que el marco
 * (Marco.tsx) esconda en el celular el título y el ícono que ya muestra su barra. Devuelve cómo quitar las marcas.
 */
export function marcarOrden(bar: HTMLElement): () => void {
  const cab = bar.closest('main')?.querySelector<HTMLElement>('.ck-header');
  if (!cab) return () => {};
  let raiz: HTMLElement = bar;
  while (raiz.parentElement && !raiz.parentElement.contains(cab)) raiz = raiz.parentElement;
  const padre = raiz.parentElement;
  const hijoCab = padre && [...padre.children].find((h) => h.contains(cab));
  if (!padre || !(hijoCab instanceof HTMLElement)) return () => {};
  padre.dataset.secPadre = '';
  raiz.dataset.secRaiz = '';
  hijoCab.dataset.secCab = '';
  // El ícono grande del título también lo muestra ya la barra de arriba; marcado aquí porque su clase lleva «__».
  const icos = [...hijoCab.querySelectorAll<HTMLElement>('.cfg-header__ico, .ck-title__ico')];
  icos.forEach((i) => (i.dataset.secIco = ''));
  return () => {
    icos.forEach((i) => delete i.dataset.secIco);
    delete padre.dataset.secPadre;
    delete raiz.dataset.secRaiz;
    delete hijoCab.dataset.secCab;
  };
}

/** Barra: sin caja, sin pegarse arriba (taparía media pantalla), sin pastilla líquida ni flechas en el celular. */
export const BARRA_SECCIONES =
  'max-md:static max-md:w-full max-md:border-0! max-md:bg-transparent! max-md:p-0 max-md:shadow-none max-md:[&_.crm-sh]:hidden';
/** Rejilla (la capa de la pastilla líquida, el único span hijo, se oculta) de 4 columnas (2 en menos de 300 px, para que el ícono de 56 px y el nombre quepan enteros): 8 px entre columnas y 16 entre filas, como Apps. */
export const NAV_SECCIONES = 'max-md:grid max-md:items-start max-md:grid-cols-4 max-md:gap-x-2 max-md:gap-y-4 max-md:overflow-visible max-md:p-0 max-xs:grid-cols-2 max-md:[&>span]:hidden';
/** Cada sección: ícono arriba y nombre debajo (baja de línea, nunca se corta; sin relleno a los lados y más pequeño en menos de 300 px para que quepa entero) y el número pegado al ícono, con las medidas de la celda
 * de Apps (modulos/apps/Rejilla.tsx). */
export const TAB_SECCIONES =
  'max-md:min-h-28 max-md:flex-col max-md:justify-start max-md:gap-2 max-md:rounded-lg max-md:px-0 max-md:py-2 max-md:break-words max-md:text-xs max-xs:text-2xs max-md:leading-tight max-md:font-medium max-md:whitespace-normal max-md:text-center max-md:text-muted-foreground! max-md:[&.is-active]:text-foreground! max-md:[&.is-active]:font-bold max-md:[&>span:last-of-type]:absolute max-md:[&>span:last-of-type]:top-0 max-md:[&>span:last-of-type]:right-1/2 max-md:[&>span:last-of-type]:translate-x-8 max-md:[&>span:last-of-type]:h-6 max-md:[&>span:last-of-type]:min-w-6 max-md:[&>span:last-of-type]:px-1 max-md:[&>span:last-of-type]:ring-2 max-md:[&>span:last-of-type]:ring-background max-md:[&>span:last-of-type]:bg-destructive! max-md:[&>span:last-of-type]:text-destructive-foreground!';
/** Pastilla del ícono con el color del módulo, del tamaño de Apps (56 px); la activa lleva un anillo y letra en negrita. */
export const ICONO_SECCIONES =
  'max-md:ico-app max-md:size-14 max-md:rounded-2xl max-md:[&_svg]:size-6 max-md:in-[.is-active]:ring-2 max-md:in-[.is-active]:ring-foreground/25 max-md:in-[.is-active]:ring-offset-2 max-md:in-[.is-active]:ring-offset-background';

/**
 * Clases que pone el marco en <main> (app-7): solo en el celular, el título grande de una página con secciones queda solo
 * para lectores de pantalla (las secciones ya van bajo el encabezado en el JSX de cada página, P1 del 13-dic-2026: aquí ya
 * no se reordena nada), porque la barra de arriba ya muestra el ícono y el nombre del
 * módulo (F4). En la página raíz de cada módulo, tenga o no secciones, su h1 también queda solo para lectores (P3,
 * Carlos 13-dic-2026: un solo título en todo el celular). Si el contenedor no era `ck-apilado`, pasa a columna con 16 px entre bloques y sin márgenes sueltos (con `!`, porque el CSS viejo de cada página no tiene capa).
 */
export const ORDEN_CELULAR =
  'max-md:[&_[data-sec-padre]]:flex max-md:[&_[data-sec-padre]]:flex-col max-md:[&_[data-sec-padre]:not(.ck-apilado)]:gap-4 max-md:[&_[data-sec-padre]:not(.ck-apilado)>*]:my-0! max-md:[&_[data-sec-cab]]:mb-0! max-md:[&_[data-sec-cab]_.ck-header]:mb-0! max-md:[&_[data-sec-cab]_h1]:sr-only max-md:[&_[data-sec-ico]]:hidden! max-md:[&[data-raiz]_.ck-header_h1.ck-title]:sr-only';

/**
 * Rejilla con más de 8 secciones (app-7 P5, Carlos 13-dic-2026): se ven 7 y la octava celda es «Más», que abre el resto en
 * el menú del kit. La activa siempre queda a la vista: si está entre las escondidas, toma el lugar de la séptima.
 */
export const MAX_SECCIONES = 8;
export function repartir<T extends { valor: string }>(pestanas: T[], activa: string, secciones: boolean): { visibles: T[]; resto: T[] } {
  if (!secciones || pestanas.length <= MAX_SECCIONES) return { visibles: pestanas, resto: [] };
  const visibles = pestanas.slice(0, MAX_SECCIONES - 1);
  const act = pestanas.find((p) => p.valor === activa);
  if (act && !visibles.includes(act)) visibles[visibles.length - 1] = act;
  return { visibles, resto: pestanas.filter((p) => !visibles.includes(p)) };
}
