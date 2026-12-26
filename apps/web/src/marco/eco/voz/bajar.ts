/**
 * eco-9 · Baja un modelo en trozos y lo guarda en la caché del navegador, para no volver a bajarlo. Lo usan la voz (`/voz/`) y el
 * oído (`/oido/`), cada uno en su caja: así cambiar uno no obliga a bajar el otro.
 */
interface Indice { version: string; archivos: Record<string, { peso: number; trozos: number }> }

export function almacen(raiz: string, caja: string) {
  let indice: Promise<Indice> | null = null;
  const ver = () => (indice ??= fetch(`${raiz}indice.json`).then((r) => { if (!r.ok) throw new Error('sin índice'); return r.json() as Promise<Indice>; }).catch((e) => { indice = null; throw e; }));
  const abrir = (version: string) => ('caches' in self ? caches.open(`${caja}${version}`).catch(() => null) : Promise.resolve(null));
  const urls = (nombre: string, trozos: number) => Array.from({ length: trozos }, (_, i) => `${raiz}${nombre}.${i}.bin`);

  /** `llego` cuenta los bytes según llegan. */
  async function traer(url: string, version: string, llego?: (n: number) => void): Promise<Uint8Array<ArrayBuffer>> {
    const c = await abrir(version), hay = await c?.match(url);
    if (hay) { const b = new Uint8Array(await hay.arrayBuffer()); llego?.(b.length); return b; }
    const r = await fetch(url);
    if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`);
    const partes: Uint8Array<ArrayBuffer>[] = [], lector = r.body.getReader();
    for (let x = await lector.read(); !x.done; x = await lector.read()) { partes.push(x.value); llego?.(x.value.length); }
    const b = new Uint8Array(await new Blob(partes).arrayBuffer());
    await c?.put(url, new Response(b)).catch(() => undefined);
    return b;
  }

  return {
    async leer(nombre: string, llego?: (n: number) => void): Promise<Uint8Array<ArrayBuffer>> {
      const { version, archivos } = await ver(), a = archivos[nombre];
      if (!a) throw new Error(`falta ${nombre}`);
      const todo = new Uint8Array(a.peso), partes = await Promise.all(urls(nombre, a.trozos).map((u) => traer(u, version, llego)));
      let en = 0;
      for (const p of partes) { todo.set(p, en); en += p.length; }
      if (en !== a.peso) throw new Error(`${nombre} incompleto`);
      return todo;
    },
    /** Borra lo de versiones anteriores. */
    async limpiar() {
      if (!('caches' in self)) return;
      const { version } = await ver();
      for (const k of await caches.keys()) if (k.startsWith(caja) && k !== `${caja}${version}`) await caches.delete(k);
    },
    /** Cuánto pesa en total y si ya está todo en este equipo. */
    async estado(): Promise<{ peso: number; listo: boolean }> {
      const { version, archivos } = await ver(), c = await abrir(version), l = Object.entries(archivos);
      const hay = c ? await Promise.all(l.flatMap(([n, a]) => urls(n, a.trozos)).map((u) => c.match(u))) : [undefined];
      return { peso: l.reduce((n, [, a]) => n + a.peso, 0), listo: hay.every(Boolean) };
    },
  };
}
