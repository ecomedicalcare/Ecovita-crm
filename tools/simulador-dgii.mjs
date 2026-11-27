#!/usr/bin/env node
/**
 * Simulador local de los servicios e-CF de la DGII (fin-5c1), SOLO para pruebas: el entorno de desarrollo no llega a
 * ecf.dgii.gov.do. Se apunta el asistente (direcciones de la DGII) a http://localhost:4500 y responde como la DGII:
 *   GET  /api/estatusservicios/obtenerestatus                    → estado de los servicios
 *   GET  /{amb}/autenticacion/api/autenticacion/semilla           → SemillaModel (XML)
 *   POST /{amb}/autenticacion/api/autenticacion/validarsemilla    → { token, expira } si viene firmada
 *   POST /{amb}/recepcion/api/FacturasElectronicas                → { trackId } (valida XSD y firma con xmllint)
 *   GET  /{amb}/consultaresultado/api/Consultas/Estado?trackid=   → 1.ª vez «En Proceso», luego Aceptado o Rechazado
 *   POST /{amb}/recepcionfc/api/recepcion/ecf                     → RFCE: { codigo, estado, encf } al momento
 *   POST /{amb}/anulacionrangos/api/operaciones/anularrango       → ANECF (flu-2 / H2): { codigo, estado, mensajes } al momento
 *   GET  /{amb}/consultatrackids/api/trackids/consulta?encf=     → [{ trackId, estado, fechaRecepcion }] de ese e-NCF ([] si no llegó)
 * Uso: node tools/simulador-dgii.mjs [puerto]   (RECHAZAR=1 rechaza todo, para probar ese camino)
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUERTO = Number(process.argv[2]) || 4500, XSD = join(dirname(fileURLToPath(import.meta.url)), 'ecf-xsd'), DIR = mkdtempSync(join(tmpdir(), 'simdgii-'));
const tracks = new Map(), tokens = new Set();
const json = (res, st, o) => { res.writeHead(st, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
const leer = (req) => new Promise((ok) => { const b = []; req.on('data', (c) => b.push(c)); req.on('end', () => ok(Buffer.concat(b))); });
const xmlDe = async (req, cuerpo) => (await new Response(cuerpo, { headers: { 'content-type': req.headers['content-type'] ?? '' } }).formData()).get('xml');

/** Como la DGII: estructura según el XSD de su tipo (el 31 se valida con el 45, mismo esquema) y la firma presente. */
function revisar(xml, raiz) {
  const m = [];
  if (!/<Signature[\s>][\s\S]*<SignatureValue>/.test(xml)) m.push({ codigo: '1', valor: 'El documento no está firmado.' });
  const tipo = (xml.match(/<TipoeCF>(\d+)<\/TipoeCF>/) ?? [])[1];
  if (raiz === 'ECF' || raiz === 'ANECF') {
    const f = join(DIR, `x${Date.now()}.xml`); writeFileSync(f, xml);
    try { execFileSync('xmllint', ['--noout', '--schema', join(XSD, raiz === 'ANECF' ? 'anecf.xsd' : `e-cf-${tipo === '31' ? '45' : tipo}.xsd`), f], { stdio: 'pipe' }); }
    catch (e) { m.push({ codigo: '2', valor: String(e.stderr ?? e.message).split('\n').filter((l) => l.includes('error')).slice(0, 3).join(' | ') || 'No cumple el XSD.' }); }
  }
  if (process.env.RECHAZAR === '1') m.push({ codigo: '99', valor: 'Rechazo simulado (RECHAZAR=1).' });
  return { tipo, encf: (xml.match(/<eNCF>([^<]+)<\/eNCF>/) ?? [])[1] ?? '', m };
}

createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), p = u.pathname.toLowerCase(), auth = (req.headers.authorization ?? '').replace(/^Bearer /, '');
  console.log(new Date().toISOString().slice(11, 19), req.method, u.pathname);
  if (p.endsWith('/obtenerestatus')) return json(res, 200, [{ servicio: 'Recepción', estatus: 'Disponible', ambiente: 'TesteCF' }]);
  if (p.endsWith('/autenticacion/semilla')) { res.writeHead(200, { 'Content-Type': 'application/xml' }); return res.end(`<?xml version="1.0" encoding="utf-8"?><SemillaModel><valor>${Math.random().toString(36).slice(2)}</valor><fecha>${new Date().toISOString()}</fecha></SemillaModel>`); }
  const cuerpo = req.method === 'POST' ? await leer(req) : null;
  if (p.endsWith('/validarsemilla')) {
    const x = String(await (await xmlDe(req, cuerpo))?.text?.() ?? '');
    if (!/<SignatureValue>/.test(x)) return json(res, 400, { error: 'Semilla sin firmar' });
    const t = `tok-${Math.random().toString(36).slice(2)}`; tokens.add(t);
    return json(res, 200, { token: t, expira: new Date(Date.now() + 3600e3).toISOString(), expedido: new Date().toISOString() });
  }
  if (!tokens.has(auth)) return json(res, 401, { error: 'Token inválido' });
  if (p.endsWith('/facturaselectronicas')) {
    const x = await (await xmlDe(req, cuerpo)).text(), r = revisar(x, 'ECF'), id = crypto.randomUUID();
    if (process.env.CORTAR === '1') { tracks.set(id, { ...r, vistas: 0 }); req.socket.destroy(); return; } // simula que la DGII lo recibió y se cortó la conexión
    tracks.set(id, { ...r, vistas: 0 });
    return json(res, 200, { trackId: id, error: '', mensaje: [] });
  }
  if (p.endsWith('/consultas/estado') && u.searchParams.get('trackid')) {
    const t = tracks.get(u.searchParams.get('trackid'));
    if (!t) return json(res, 200, { trackId: u.searchParams.get('trackid'), codigo: 0, estado: 'No encontrado', mensajes: [] });
    t.vistas++;
    if (t.vistas === 1) return json(res, 200, { trackId: u.searchParams.get('trackid'), codigo: 3, estado: 'En Proceso', encf: t.encf, mensajes: [] });
    return json(res, 200, t.m.length ? { codigo: 2, estado: 'Rechazado', encf: t.encf, secuenciaUtilizada: true, mensajes: t.m }
      : { codigo: 1, estado: 'Aceptado', encf: t.encf, secuenciaUtilizada: true, mensajes: [{ codigo: '0', valor: '' }] });
  }
  if (p.endsWith('/recepcionfc/api/recepcion/ecf')) {
    const x = await (await xmlDe(req, cuerpo)).text(), r = revisar(x, 'RFCE');
    return json(res, 200, r.m.length ? { codigo: 2, estado: 'Rechazado', encf: r.encf, secuenciaUtilizada: true, mensajes: r.m } : { codigo: 1, estado: 'Aceptado', encf: r.encf, secuenciaUtilizada: true, mensajes: [] });
  }
  if (p.endsWith('/consultatrackids/api/trackids/consulta')) {
    const encf = u.searchParams.get('encf') ?? '';
    return json(res, 200, [...tracks.entries()].filter(([, t]) => t.encf === encf).map(([trackId]) => ({ trackId, estado: 'En Proceso', fechaRecepcion: new Date().toISOString() })));
  }
  if (p.endsWith('/anulacionrangos/api/operaciones/anularrango')) {
    const x = await (await xmlDe(req, cuerpo)).text(), r = revisar(x, 'ANECF');
    return json(res, 200, r.m.length ? { codigo: 2, estado: 'Rechazado', mensajes: r.m } : { codigo: 1, estado: 'Aceptado', mensajes: [{ codigo: '0', valor: 'Rango anulado.' }] });
  }
  json(res, 404, { error: 'Ruta no simulada' });
}).listen(PUERTO, () => console.log(`Simulador DGII en http://localhost:${PUERTO} (XSD: ${XSD})`));
