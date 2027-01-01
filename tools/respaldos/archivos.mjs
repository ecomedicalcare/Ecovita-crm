// Devuelve a su sitio los archivos copiados en OneDrive (res-2). Cada .eco trae dentro su ruta verdadera en la primera
// línea; se escribe primero como .tmp y solo toma su nombre si el sello y el tamaño cuadran.
import fs from 'node:fs';
import path from 'node:path';
import { Writable } from 'node:stream';
import { abrir } from './sobre.mjs';

/** Parte lo que llega en la primera línea (JSON) y el resto, que va al archivo `tmp`. */
function partir(tmp) {
  let cab = Buffer.alloc(0), datos = null, fd = null, bytes = 0;
  const flujo = new Writable({
    write(b, _e, ok) {
      try {
        if (!datos) {
          cab = Buffer.concat([cab, b]);
          const i = cab.indexOf(10);
          if (i < 0) { if (cab.length > 65536) throw new Error('No es un archivo de la copia de Ecognia.'); return ok(); }
          datos = JSON.parse(cab.subarray(0, i).toString('utf8'));
          if (datos.archivo !== 1 || typeof datos.ruta !== 'string') throw new Error('No es un archivo de la copia de Ecognia (¿es un respaldo de la base?).');
          fd = fs.openSync(tmp, 'w', 0o600);
          b = cab.subarray(i + 1);
        }
        for (let n = 0; n < b.length;) n += fs.writeSync(fd, b, n);
        bytes += b.length;
        ok();
      } catch (e) { ok(e); }
    },
  });
  return { flujo, fin: () => { if (fd !== null) fs.closeSync(fd); return { datos, bytes }; } };
}

const todos = (c) => fs.readdirSync(c, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? todos(path.join(c, d.name)) : d.name.endsWith('.eco') ? [path.join(c, d.name)] : []));

/** `origen`: la carpeta «archivos» bajada de OneDrive. `destino`: la carpeta privada (ARCHIVOS_DIR). No pisa lo que ya exista. */
export async function devolver({ origen, destino, privada, avisar }) {
  const base = path.resolve(destino), r = { devueltos: 0, estaban: 0, fallidos: 0 };
  fs.mkdirSync(base, { recursive: true });
  for (const f of todos(origen)) {
    const tmp = path.join(base, `.devolver-${process.pid}.tmp`), p = partir(tmp);
    let cerrado = null;
    try {
      await abrir(f, privada, p.flujo);
      const { datos, bytes } = (cerrado = p.fin());
      if (!datos) throw new Error('El archivo está vacío.');
      if (bytes !== datos.bytes) throw new Error(`Debe medir ${datos.bytes} bytes y mide ${bytes}.`);
      const meta = path.resolve(base, datos.ruta);
      if (!meta.startsWith(base + path.sep)) throw new Error('La ruta sale de la carpeta.');
      if (fs.existsSync(meta)) { r.estaban++; continue; }
      fs.mkdirSync(path.dirname(meta), { recursive: true });
      fs.renameSync(tmp, meta);
      const t = (datos.modificado + 0.5) / 1000; // medio milisegundo: sin él, el redondeo lo deja uno antes
      fs.utimesSync(meta, t, t); // con su misma fecha, la copia no lo sube otra vez
      r.devueltos++;
    } catch (e) {
      r.fallidos++;
      avisar(`✗ ${path.basename(f)}: ${e.message}`);
    } finally {
      if (!cerrado) p.fin();
      fs.rmSync(tmp, { force: true });
    }
  }
  return r;
}
