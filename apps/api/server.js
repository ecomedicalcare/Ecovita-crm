// Servidor de producción para iisnode (SmarterASP / IIS).
// iisnode entrega en process.env.PORT un "named pipe" (\\.\pipe\...), no un número:
// por eso se usa un servidor http propio en vez de `next start`.
const { createServer } = require('node:http');
const next = require('next');
// cap-1 (docs/plan-capacidad.md, LAT-006/REN-306): el JSON de la API salía sin comprimir (la Agenda de un día con 200
// citas eran 209 KB; comprobado con curl --compressed). Next quita el Content-Encoding que ponga una ruta y solo
// comprime con `next start`, no con un servidor propio como este. Aquí se usa la misma pieza que usa Next (compression,
// gzip a partir de 1 KB); zlib corre en los hilos de libuv, fuera del hilo de JavaScript. Las rutas de la API ponen el
// Content-Type como lista (['application/json']) y el filtro de compression solo entiende texto: se deja en texto.
const compresion = require('next/dist/compiled/compression');
const comprimir = compresion({
  filter: (req, res) => {
    const tipo = res.getHeader('content-type');
    if (Array.isArray(tipo)) res.setHeader('content-type', String(tipo[0] ?? ''));
    return compresion.filter(req, res);
  },
});

const app = next({ dev: false, dir: __dirname });
const handle = app.getRequestHandler();
const port = process.env.PORT || 4000;

app
  .prepare()
  .then(() => {
    createServer((req, res) => comprimir(req, res, () => handle(req, res))).listen(port, () => {
      console.log(`[api] escuchando en ${port}`);
    });
  })
  .catch((err) => {
    console.error('[api] no pudo arrancar', err);
    process.exit(1);
  });
