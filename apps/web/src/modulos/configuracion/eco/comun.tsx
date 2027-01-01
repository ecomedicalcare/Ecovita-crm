import { useState } from 'react';
import { Paginacion, toast } from '@/kit';

export async function hacer(f: Promise<string>) {
  try { toast('ok', await f); } catch (e) { toast('error', (e as Error).message); }
}

/** La API manda como mucho 100 pendientes y 200 frases: se paginan aquí. */
const POR_PAGINA = 15;
export function usePaginas<T>(lista: T[]) {
  const [p, setP] = useState(1), paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA)), pag = Math.min(p, paginas), ini = (pag - 1) * POR_PAGINA;
  const filas = lista.slice(ini, ini + POR_PAGINA);
  return { filas, pie: paginas > 1 && <Paginacion pagina={pag} paginas={paginas} total={lista.length} desde={ini + 1} hasta={ini + filas.length} onIr={setP} /> };
}
/** Lo que se gasta en la IA va en dólares, como lo cobra el proveedor. */
export const usd = (n: number) => `US$${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
