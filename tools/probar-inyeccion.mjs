// Prueba de inyección SQL (auditoría 25-nov-2026): cada endpoint GET de la API con cargas de inyección en todos los filtros.
// Solo contra la API LOCAL con datos ficticios: `node tools/probar-inyeccion.mjs` (API=… USUARIO=… CLAVE=… opcionales).
// Marca como sospechoso un 500, una respuesta de más de 3,8 s (pg_sleep) o un mensaje de error de PostgreSQL.
import fs from 'node:fs'; import path from 'node:path';
const RAIZ = new URL('../apps/api/src/app/api', import.meta.url).pathname, BASE = process.env.API ?? 'http://localhost:4000';
const tok = (await (await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario: process.env.USUARIO ?? 'prueba', password: process.env.CLAVE ?? 'Prueba-2026' }) })).json()).accessToken;
const eps = [];
for (const m of fs.readdirSync(RAIZ)) {
  const f = path.join(RAIZ, m, '[accion]', 'route.ts');
  if (!fs.existsSync(f)) continue;
  const s = fs.readFileSync(f, 'utf8'), g = s.indexOf('export const GET'); if (g < 0) continue;
  const bloque = s.slice(g, s.indexOf('export const POST') > g ? s.indexOf('export const POST') : undefined);
  for (const k of new Set([...bloque.matchAll(/[{,]\s*([a-z_]+): (?:async )?\(/g)].map((x) => x[1]))) eps.push(`/api/${m}/${k}`);
  for (const k of new Set([...bloque.matchAll(/accion === '([a-z_]+)'/g)].map((x) => x[1]))) eps.push(`/api/${m}/${k}`);
}
const P = ["' OR '1'='1", "1;SELECT pg_sleep(4)--", "'||(SELECT pg_sleep(4))||'", "1) OR (1=1", "x' AND 1=CAST((SELECT version()) AS int)--"];
const PARAMS = ['id', 'q', 'vista', 'hasta', 'p', 'desde', 'page', 'sexo', 'periodo', 'origen', 'fecha', 'estado', 'categoria', 'canal', 'tipo', 'modo', 'ids', 'empresa', 'cuenta', 'corte', 'cat', 'usuario', 'orden', 'buscar', 'medico', 'moneda', 'diario', 'banco'];
const malos = []; let n = 0;
for (const e of [...new Set(eps)]) for (const pl of P) {
  const u = `${BASE}${e}?${PARAMS.map((k) => `${k}=${encodeURIComponent(pl)}`).join('&')}`, t0 = Date.now();
  let st = 0, txt = '';
  try { const r = await fetch(u, { headers: { Authorization: `Bearer ${tok}` }, signal: AbortSignal.timeout(30000) }); st = r.status; txt = (await r.text()).slice(0, 400); } catch (x) { st = -1; txt = String(x); }
  const ms = Date.now() - t0; n++;
  if (st >= 500 || ms > 3800 || /syntax error|PostgreSQL|pg_sleep|invalid input syntax|PostgreSQL 1\d/.test(txt)) malos.push({ e, pl, st, ms, txt: txt.slice(0, 160) });
}
console.log(`endpoints ${new Set(eps).size}, peticiones ${n}, sospechosos ${malos.length}`);
for (const m of malos) console.log(JSON.stringify(m));
