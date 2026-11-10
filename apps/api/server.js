// Servidor de producción para iisnode (SmarterASP / IIS).
// iisnode entrega en process.env.PORT un "named pipe" (\\.\pipe\...), no un número:
// por eso se usa un servidor http propio en vez de `next start`.
const { createServer } = require('node:http');
const next = require('next');

const app = next({ dev: false, dir: __dirname });
const handle = app.getRequestHandler();
const port = process.env.PORT || 4000;

app
  .prepare()
  .then(() => {
    createServer((req, res) => handle(req, res)).listen(port, () => {
      console.log(`[api] escuchando en ${port}`);
    });
  })
  .catch((err) => {
    console.error('[api] no pudo arrancar', err);
    process.exit(1);
  });
