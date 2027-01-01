/** eco-3 · Encuentra en la pantalla lo que un paso señala: por su papel y su nombre accesible, solo si se ve. */
const NATIVOS: Record<string, string> = {
  button: 'button,[role=button]', a: 'a[href]', input: 'input,[role=combobox],[role=searchbox]', section: 'section,[role=region]', region: '[role=region],section',
  nav: 'nav', search: '[role=search],search', h2: 'h2', h3: 'h3', tablist: '[role=tablist]', radiogroup: '[role=radiogroup]', group: '[role=group]',
};
const limpio = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();
function nombre(e: Element): string {
  const porId = e.getAttribute('aria-labelledby')?.split(' ').map((i) => document.getElementById(i)?.textContent ?? '').join(' ');
  return limpio(e.getAttribute('aria-label') || porId || (e as HTMLInputElement).labels?.[0]?.textContent || e.getAttribute('placeholder') || e.textContent || '');
}
export function seVe(e: Element): boolean {
  const r = e.getBoundingClientRect(), x = r.left + scrollX;
  return r.width > 2 && r.height > 2 && x + r.width > 4 && x < innerWidth - 4 && getComputedStyle(e).visibility !== 'hidden';
}

/** Primero dentro del módulo: la cabecera también tiene un «Buscar…». `enMarco`, para lo que está en el menú y la cabecera. */
export function buscar(busca: string, enMarco = false): HTMLElement | null {
  for (const una of busca.split('|')) {
    if (una === 'main') return document.querySelector('main');
    if (una.startsWith('#')) { const e = document.querySelector<HTMLElement>(una); if (e && seVe(e)) return e; continue; }
    const corte = una.indexOf(':'), papel = una.slice(0, corte), dice = limpio(una.slice(corte + 1));
    // Un título señala su tarjeta entera, no solo la línea
    const todos = [...document.querySelectorAll<HTMLElement>(NATIVOS[papel] ?? papel)].filter((x) => !x.closest('[data-eco-recorrido]') && nombre(x).startsWith(dice) && seVe(x));
    const e = (enMarco ? undefined : todos.find((x) => x.closest('main'))) ?? todos[0];
    if (e) return /^h\d$/.test(papel) ? (e.closest<HTMLElement>('section,article,[data-slot=card],.ck-card') ?? e) : e;
  }
  return null;
}
