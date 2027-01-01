// OneDrive y el permiso de Microsoft de mentira, para probar la copia de los respaldos (res-2) sin salir de la máquina.
// Lo usan apps/api/test/res-2-onedrive.test.ts y e2e/flujos/78-onedrive.spec.ts. Solo escucha en 127.0.0.1.
import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import http from 'node:http';

/** quickXorHash escrito aparte y despacio (con enteros grandes), para no comprobar el código con el mismo código. */
export function quickXor(b) {
  const M = (1n << 160n) - 1n;
  let h = 0n;
  b.forEach((x, i) => { const s = BigInt((i * 11) % 160), v = BigInt(x) << s; h ^= (v & M) | (v >> 160n); });
  h ^= BigInt(b.length) << 96n;
  const o = Buffer.alloc(20);
  for (let i = 0; i < 20; i++) o[i] = Number((h >> BigInt(8 * i)) & 255n);
  return o.toString('base64');
}

export async function simularOneDrive({ puerto = 0, tenant, cliente }) {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'e2e', use: 'sig', alg: 'RS256' };
  const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
  const jwt = (c) => { const t = `${b64({ alg: 'RS256', kid: 'e2e', typ: 'JWT' })}.${b64(c)}`; return `${t}.${sign('RSA-SHA256', Buffer.from(t), privateKey).toString('base64url')}`; };
  const s = {
    url: '', archivos: new Map(), sesiones: new Map(), pedidos: [], accesos: new Set(), refresco: 'inicial', nonce: '', oid: 'persona-ficticia', correo: 'admin@ejemplo.test',
    /** Fallas por preparar: cada una se gasta al usarla. { si: (metodo, ruta) => bool, estado, cabeceras, codigo } */
    fallas: [], rechazar: false, alterar: false, sinHuella: false, freno: null, // freno: promesa que detiene las subidas
    cerrar: () => new Promise((ok) => { srv.closeAllConnections(); srv.close(ok); }),
  };
  const item = (ruta, x) => ({ id: x.id, name: ruta.split('/').pop(), size: x.datos.length, file: { hashes: s.sinHuella ? {} : { quickXorHash: quickXor(x.datos) } } });
  const guardar = (ruta, datos) => {
    const x = { id: s.archivos.get(ruta)?.id ?? randomUUID(), datos: s.alterar ? Buffer.concat([datos.subarray(1), Buffer.from([7])]) : datos };
    s.archivos.set(ruta, x);
    return item(ruta, x);
  };
  const srv = http.createServer(async (req, res) => {
    const trozos = [];
    for await (const t of req) trozos.push(t);
    const b = Buffer.concat(trozos), u = new URL(req.url, 'http://x'), ruta = decodeURIComponent(u.pathname), m = req.method;
    s.pedidos.push(`${m} ${ruta}`);
    const r = (estado, j, h = {}) => { res.writeHead(estado, { 'Content-Type': 'application/json', ...h }); res.end(j === undefined ? undefined : JSON.stringify(j)); };
    const mal = (estado, code) => r(estado, { error: { code, message: 'de mentira' } });
    const i = s.fallas.findIndex((f) => f.si(m, ruta));
    if (i >= 0) { const [f] = s.fallas.splice(i, 1); return r(f.estado, { error: { code: f.codigo ?? 'falla' } }, f.cabeceras); }

    if (ruta === `/${tenant}/discovery/v2.0/keys`) return r(200, { keys: [jwk] });
    if (ruta === `/${tenant}/oauth2/v2.0/token`) {
      const p = new URLSearchParams(b.toString());
      if (s.rechazar || p.get('client_id') !== cliente || (p.get('grant_type') === 'refresh_token' && p.get('refresh_token') !== s.refresco)) return r(400, { error: 'invalid_grant' });
      const acceso = randomUUID(), ahora = Math.floor(Date.now() / 1000);
      s.accesos.add(acceso);
      s.refresco = randomUUID();
      return r(200, { access_token: acceso, refresh_token: s.refresco, expires_in: 3600, scope: 'openid profile email https://graph.microsoft.com/Files.ReadWrite.AppFolder',
        id_token: jwt({ iss: `https://login.microsoftonline.com/${tenant}/v2.0`, aud: cliente, tid: tenant, oid: s.oid, nonce: s.nonce, name: 'Administración Ficticia', preferred_username: s.correo, iat: ahora, exp: ahora + 600 }) });
    }
    if (ruta.startsWith('/subida/')) { // la dirección de subida no lleva permiso
      const ses = s.sesiones.get(ruta.slice(8));
      if (req.headers.authorization) return mal(401, 'no_lo_mandes');
      if (!ses) return mal(404, 'itemNotFound');
      if (m === 'GET') return r(200, { nextExpectedRanges: [`${ses.datos.length}-`] });
      const [, de, a, total] = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(req.headers['content-range']).map(Number);
      if (de !== ses.datos.length) return mal(416, 'invalidRange');
      if (a - de + 1 !== b.length || (a + 1 < total && b.length % 327680)) return mal(400, 'invalidRequest');
      ses.datos = Buffer.concat([ses.datos, b]);
      if (ses.datos.length < total) return r(202, { nextExpectedRanges: [`${ses.datos.length}-`] });
      s.sesiones.delete(ruta.slice(8));
      return r(201, guardar(ses.ruta, ses.datos));
    }
    if (!s.accesos.has((req.headers.authorization ?? '').replace('Bearer ', ''))) return mal(401, 'InvalidAuthenticationToken');
    const suya = /^\/me\/drive\/special\/approot:\/(.+):\/(content|createUploadSession|children)$/.exec(ruta);
    if (suya?.[2] === 'content' && m === 'PUT') await s.freno;
    if (suya?.[2] === 'content' && m === 'PUT') return r(201, guardar(suya[1], b));
    if (suya?.[2] === 'createUploadSession' && m === 'POST') {
      const id = randomUUID();
      s.sesiones.set(id, { ruta: suya[1], datos: Buffer.alloc(0) });
      return r(200, { uploadUrl: `${s.url}/subida/${id}` });
    }
    if (suya?.[2] === 'children') {
      const hijos = [...s.archivos].filter(([k]) => k.startsWith(`${suya[1]}/`)).map(([k, x]) => item(k, x));
      if (!hijos.length) return mal(404, 'itemNotFound');
      const de = Number(u.searchParams.get('$skiptoken') ?? 0), fin = de + 2; // páginas chicas a propósito
      return r(200, { value: hijos.slice(de, fin), ...(fin < hijos.length ? { '@odata.nextLink': `${s.url}${u.pathname}?$skiptoken=${fin}` } : {}) });
    }
    const contenido = /^\/me\/drive\/items\/([\w-]+)\/content$/.exec(ruta), cual = contenido && [...s.archivos.values()].find((x) => x.id === contenido[1]);
    if (cual) { res.writeHead(200); return res.end(cual.datos); }
    const uno = /^\/me\/drive\/items\/([\w-]+)$/.exec(ruta), e = uno && [...s.archivos].find(([, x]) => x.id === uno[1]);
    if (uno && !e) return mal(404, 'itemNotFound');
    if (e && m === 'GET') return r(200, item(...e));
    if (e && m === 'DELETE') { s.archivos.delete(e[0]); return r(204); }
    return mal(400, 'noExiste');
  });
  await new Promise((ok) => srv.listen(puerto, '127.0.0.1', ok));
  s.url = `http://127.0.0.1:${srv.address().port}`;
  s.acceso = () => { const a = createHash('sha256').update(randomUUID()).digest('hex'); s.accesos.add(a); return a; };
  return s;
}
