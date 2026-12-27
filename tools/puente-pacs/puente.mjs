#!/usr/bin/env node
// pacs-d2 · el puente PACS de la clínica (docs/plan-pacs-equipos.md, aprobado por Carlos el 22-dic-2026).
// Corre junto a Orthanc en el mini PC (docker-compose.yml) y solo hace conexiones de SALIDA hacia Ecognia:
//   1. Lista de trabajo: cada LISTA_SEG pide /api/pacs/puente/lista-trabajo y la copia al plugin Worklists de Orthanc.
//   2. Imágenes: lee /changes de Orthanc; cada estudio «estable» (60 s sin imágenes nuevas) se manda imagen por imagen a
//      /api/pacs/puente/recibir, ya convertida a PNG sin pérdida (N1, D4). Ecognia une por número de estudio E ID.
//   3. Latido: cada 60 s manda versión, cola y errores a /api/pacs/puente/estado.
// Lo que falla se reintenta con espera creciente; el estado sobrevive a un reinicio (CARPETA_ESTADO/estado.json).
// Nunca guarda datos de pacientes fuera de Orthanc: el estado solo lleva ids de Orthanc y números de estudio.
import { spawn } from 'node:child_process';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { argsFfmpeg, cuadrosDe, datosDeInstancia, definitiva, diferenciaLista, esCine, esImagen, esSR, fpsDe, medidasDeSR, esperaReintento, hoyDicom, huella, loteSubidos, paraHoy, tagsLista } from './logica.mjs';
import { encolarNube, primeraVez, subirNube } from './nube.mjs';

const VERSION = 'pacs-d6b';
const env = (k, d = '') => (process.env[k] ?? d).trim();
const CFG = {
  ecognia: env('ECOGNIA_URL').replace(/\/+$/, ''), clave: env('PUENTE_CLAVE'),
  orthanc: env('ORTHANC_URL', 'http://orthanc:8042').replace(/\/+$/, ''),
  orthancAuth: env('ORTHANC_USUARIO') ? `Basic ${Buffer.from(`${env('ORTHANC_USUARIO')}:${env('ORTHANC_CLAVE')}`).toString('base64')}` : '',
  carpeta: env('CARPETA_ESTADO', './estado-puente'), listaSeg: Number(env('LISTA_SEG', '15')) || 15, cambiosSeg: Number(env('CAMBIOS_SEG', '10')) || 10,
};
if (!CFG.ecognia) { console.error('Falta ECOGNIA_URL (ver ejemplo.env).'); process.exit(1); }

const ARCHIVO = path.join(CFG.carpeta, 'estado.json');
let estado = { seq: 0, listas: {}, cola: [], nube: [], subidos: [], nubeUrl: null };
const errores = [];
const anotar = (m) => { const t = `${new Date().toISOString()} ${m}`; console.error(t); errores.push(m.slice(0, 300)); if (errores.length > 20) errores.shift(); };

async function cargar() {
  await mkdir(CFG.carpeta, { recursive: true });
  try { estado = { ...estado, ...JSON.parse(await readFile(ARCHIVO, 'utf8')) }; } catch { /* primera vez */ }
}

/**
 * pacs-d3: la clave del puente. Si no viene en PUENTE_CLAVE, se lee de CARPETA_ESTADO/clave.txt; si tampoco está, se
 * canjea el código de 10 minutos (PUENTE_CODIGO, generado en Ecognia › Configuración › PACS) y se guarda ahí.
 */
async function obtenerClave() {
  const archivo = path.join(CFG.carpeta, 'clave.txt');
  if (CFG.clave) return;
  try { CFG.clave = (await readFile(archivo, 'utf8')).trim(); if (CFG.clave) return; } catch { /* sin clave guardada */ }
  const codigo = env('PUENTE_CODIGO');
  if (!codigo) { console.error('Falta el código de vinculación (PUENTE_CODIGO) o la clave (PUENTE_CLAVE): ver ejemplo.env.'); process.exit(1); }
  const r = await fetch(`${CFG.ecognia}/api/pacs/puente/vincular`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ codigo, version: VERSION }), signal: AbortSignal.timeout(30_000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.clave) { console.error(`No se pudo vincular: ${j.error ?? j.mensaje ?? `HTTP ${r.status}`}. Genera otro código en Ecognia.`); process.exit(1); }
  await writeFile(archivo, j.clave, { mode: 0o600 });
  CFG.clave = j.clave;
  console.log(`Puente vinculado como «${j.nombre}» (la clave vence el ${j.vence_el}).`);
}
async function guardar() {
  const tmp = `${ARCHIVO}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;
  await writeFile(tmp, JSON.stringify(estado));
  await rename(tmp, ARCHIVO); // escritura atómica: un corte de luz no deja el estado a medias
}

const orthanc = (ruta, init = {}) => fetch(`${CFG.orthanc}${ruta}`, { ...init, headers: { ...(CFG.orthancAuth ? { Authorization: CFG.orthancAuth } : {}), ...(init.headers ?? {}) }, signal: AbortSignal.timeout(60_000) });
const ecognia = (ruta, init = {}) => fetch(`${CFG.ecognia}/api/pacs/puente/${ruta}`, { ...init, headers: { Authorization: `Bearer ${CFG.clave}`, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(120_000) });
const jsonDe = async (r, que) => { if (!r.ok) throw new Error(`${que}: HTTP ${r.status}`); return r.json(); };

/** 1. Copia la lista de trabajo de Ecognia a Orthanc (crea lo nuevo, borra lo que ya no está o cambió). */
async function sincronizarLista() {
  const hoy = hoyDicom(env('ZONA', 'America/Santo_Domingo'));
  const items = (await jsonDe(await ecognia('lista-trabajo'), 'Lista de trabajo de Ecognia')).items.map((i) => paraHoy(i, hoy));
  const { crear, borrar, quedan } = diferenciaLista(items, estado.listas);
  for (const b of borrar) {
    const r = await orthanc(`/worklists/${encodeURIComponent(b.id)}`, { method: 'DELETE' });
    if (!r.ok && r.status !== 404) { anotar(`No se pudo quitar de la lista ${b.accession}: HTTP ${r.status}`); quedan[b.accession] = estado.listas[b.accession]; }
  }
  for (const i of crear) {
    const r = await orthanc('/worklists/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(tagsLista(i)) });
    if (!r.ok) { anotar(`No se pudo poner en la lista ${i.accession}: HTTP ${r.status}`); continue; }
    quedan[i.accession] = { id: (await r.json()).ID, huella: huella(i) };
  }
  estado.listas = quedan;
}

/** 2a. Lee los cambios de Orthanc y pone en cola cada imagen de los estudios estables. */
async function revisarCambios() {
  for (let vuelta = 0; vuelta < 20; vuelta++) {
    const c = await jsonDe(await orthanc(`/changes?since=${estado.seq}&limit=100`), 'Cambios de Orthanc');
    for (const ch of c.Changes ?? []) {
      if (ch.ChangeType !== 'StableStudy') continue;
      const inst = await jsonDe(await orthanc(`/studies/${ch.ID}/instances`), 'Imágenes del estudio');
      const ya = new Set(estado.cola.map((x) => x.id));
      for (const i of inst) if (!ya.has(i.ID)) estado.cola.push({ id: i.ID, intentos: 0, proximo: 0 });
      encolarNube(estado, inst.map((i) => i.ID)); // pacs-d6b: el original también va a la nube
    }
    estado.seq = c.Last ?? estado.seq;
    if (c.Done) break;
  }
}

/** La imagen en PNG sin pérdida (primer cuadro si es un clip). */
async function png(id) {
  const r = await orthanc(`/instances/${id}/frames/0/rendered`, { headers: { Accept: 'image/png' } });
  const r2 = r.ok ? r : await orthanc(`/instances/${id}/preview`, { headers: { Accept: 'image/png' } });
  if (!r2.ok) throw new Error(`No se pudo convertir la imagen ${id}: HTTP ${r2.status}`);
  return Buffer.from(await r2.arrayBuffer());
}

/**
 * pacs-d3b (D5): el clip en MP4. Pide a Orthanc cada cuadro en PNG y se los pasa a ffmpeg. Si ffmpeg no está o falla,
 * se manda solo el primer cuadro (como en pacs-d2) y se anota el error.
 */
async function mp4(id, tags) {
  const salida = path.join(CFG.carpeta, `clip-${id}.mp4`);
  try {
    const ff = spawn('ffmpeg', argsFfmpeg(fpsDe(tags), salida), { stdio: ['pipe', 'ignore', 'pipe'] });
    let err = '';
    ff.stderr.on('data', (d) => { err += d; });
    const fin = new Promise((ok, mal) => { ff.on('error', mal); ff.on('close', (c) => (c === 0 ? ok() : mal(new Error(`ffmpeg: ${err.slice(0, 200) || c}`)))); });
    for (let n = 0; n < cuadrosDe(tags); n++) {
      const r = await orthanc(`/instances/${id}/frames/${n}/rendered`, { headers: { Accept: 'image/png' } });
      if (!r.ok) break;
      if (!ff.stdin.write(Buffer.from(await r.arrayBuffer()))) await new Promise((ok) => ff.stdin.once('drain', ok));
    }
    ff.stdin.end();
    await fin;
    return await readFile(salida);
  } catch (e) { anotar(`Clip ${id} sin video: ${e.message}`); return null; }
  finally { await rm(salida, { force: true }); }
}

/** 2b. Manda a Ecognia lo que está en cola y le toca. */
async function procesarCola() {
  const ahora = Date.now(), siguen = [];
  for (const x of estado.cola) {
    if (x.proximo > ahora) { siguen.push(x); continue; }
    try {
      const tags = await jsonDe(await orthanc(`/instances/${x.id}/simplified-tags`), 'Etiquetas de la imagen');
      const ae = await orthanc(`/instances/${x.id}/metadata/RemoteAET`).then((r) => (r.ok ? r.text() : ''));
      if (esSR(tags)) { // pacs-d3c: las medidas del equipo
        const medidas = medidasDeSR(tags);
        if (!medidas.length) continue;
        const r = await ecognia('medidas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...datosDeInstancia(tags, ae), medidas }) });
        if (definitiva(r.status)) { if (!r.ok) anotar(`Ecognia rechazó las medidas ${x.id}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`); continue; }
        throw new Error(`Ecognia respondió HTTP ${r.status}`);
      }
      if (!esImagen(tags)) continue; // presentaciones, PDF…: no son imágenes
      const fd = new FormData();
      fd.append('imagen', new Blob([await png(x.id)], { type: 'image/png' }), 'imagen.png');
      fd.append('datos', JSON.stringify(datosDeInstancia(tags, ae)));
      const v = esCine(tags) ? await mp4(x.id, tags) : null;
      if (v) fd.append('video', new Blob([v], { type: 'video/mp4' }), 'clip.mp4');
      const r = await ecognia('recibir', { method: 'POST', body: fd });
      if (definitiva(r.status)) { if (!r.ok) anotar(`Ecognia rechazó la imagen ${x.id}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`); continue; }
      throw new Error(`Ecognia respondió HTTP ${r.status}`);
    } catch (e) {
      x.intentos += 1; x.proximo = Date.now() + esperaReintento(x.intentos);
      anotar(`Imagen ${x.id} (intento ${x.intentos}): ${e.message}`);
      siguen.push(x);
    }
  }
  estado.cola = siguen;
}

/** 3. Latido: versión, cola y los errores desde el último aviso. */
async function latido() {
  const { lote, resto } = loteSubidos(estado.subidos);
  const r = await ecognia('estado', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ version: VERSION, cola: estado.cola.length, errores: errores.splice(0), cola_nube: estado.nube.length, en_nube: lote }) });
  if (!r.ok) { console.error(`Latido rechazado: HTTP ${r.status}`); return; }
  estado.subidos = resto;
  // pacs-d6b: Ecognia dice si hay visor en la nube y dónde
  await primeraVez(estado, orthanc, (await r.json().catch(() => ({}))).nube);
}

const cada = (seg, nombre, fn) => {
  let ocupado = false;
  const paso = async () => {
    if (ocupado) return;
    ocupado = true;
    try { await fn(); await guardar(); } catch (e) { anotar(`${nombre}: ${e.message}`); } finally { ocupado = false; }
  };
  void paso();
  setInterval(paso, seg * 1000);
};

await cargar();
await obtenerClave();
console.log(`Puente PACS ${VERSION} → ${CFG.ecognia} · Orthanc ${CFG.orthanc}`);
cada(CFG.listaSeg, 'Lista de trabajo', sincronizarLista);
cada(CFG.cambiosSeg, 'Imágenes', async () => { await revisarCambios(); await procesarCola(); });
cada(60, 'Latido', latido);
cada(CFG.cambiosSeg, 'Nube', () => subirNube(estado, orthanc, CFG.clave, anotar));
