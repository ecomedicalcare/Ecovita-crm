import { archivosDelModo, nombreAdjuntoPacs, type ArchivoEnvioPacs, type ModoImagenesPacs } from '@ecovita/shared';

/**
 * pacs-e1 (I11): qué imágenes van en el envío. Se parte de las permitidas por el modo (las de la versión firmada; ver
 * `firmados`) y, si la pantalla mandó su lista, solo esas. Un id que no esté entre las permitidas no se manda: se
 * devuelve en `ajenos` para que quien llama responda 409 (nunca se cambia por otra en silencio). `quitados`: las del modo
 * que se desmarcaron, para la bitácora.
 */
type Est = { id: number; numero: string; collages: ArchivoEnvioPacs[]; imagenes: ArchivoEnvioPacs[] };
export interface Elegido { estudio: number; archivo: ArchivoEnvioPacs; nombre: string }

export function elegirArchivos(est: Est[], modo: ModoImagenesPacs, pedidos: number[] | null) {
  const clase = modo === 'collages' ? 'collage' : 'img';
  const todos = est.flatMap((e) => archivosDelModo(e, modo).map((a, n) => ({ estudio: e.id, archivo: a, nombre: nombreAdjuntoPacs(e.numero, clase, n + 1, extDe(a.nombre)) })));
  if (!pedidos) return { elegidos: todos, ajenos: [] as number[], quitados: [] as number[] };
  const quiero = new Set(pedidos.filter((x) => Number.isInteger(x) && x > 0));
  return { elegidos: todos.filter((t) => quiero.has(t.archivo.id)), ajenos: [...quiero].filter((x) => !todos.some((t) => t.archivo.id === x)),
    quitados: todos.filter((t) => !quiero.has(t.archivo.id)).map((t) => t.archivo.id) };
}

export const extDe = (n: string) => (/\.([a-z0-9]{2,5})$/i.exec(n)?.[1] ?? 'png').toLowerCase();

/** pacs-m1/e1 (PAC-12): un PDF de verdad empieza con %PDF- y termina con %%EOF (los últimos 1024 bytes). */
export function esPdf(b: Buffer): boolean {
  return b.length > 16 && b.subarray(0, 5).toString('latin1') === '%PDF-' && b.subarray(Math.max(0, b.length - 1024)).toString('latin1').includes('%%EOF');
}
