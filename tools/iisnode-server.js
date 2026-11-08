// Arranque del paquete standalone bajo iisnode (SmarterASP / IIS).
// tools/empaquetar-smarterasp.sh lo copia como server.js, en lugar del que genera Next.
// iisnode entrega en process.env.PORT un "named pipe" (\\.\pipe\...), no un número; el server.js de Next
// hace parseInt(PORT) y fallaría. Aquí se escucha directamente en lo que llegue.
const path = require('node:path');
const fs = require('node:fs');
const { createServer } = require('node:http');

const dir = __dirname;
process.env.NODE_ENV = 'production';
process.chdir(dir);

const { config } = JSON.parse(fs.readFileSync(path.join(dir, '.next', 'required-server-files.json'), 'utf8'));
process.env.__NEXT_PRIVATE_STANDALONE_CONFIG = JSON.stringify(config);

const next = require('next');
const app = next({ dev: false, dir, conf: config });
const handle = app.getRequestHandler();
const port = process.env.PORT || 4000;

app
  .prepare()
  .then(() => {
    createServer((req, res) => handle(req, res)).listen(port, () => console.log(`[ecovita] escuchando en ${port}`));
  })
  .catch((err) => {
    console.error('[ecovita] no pudo arrancar', err);
    process.exit(1);
  });
