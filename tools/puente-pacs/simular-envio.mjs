#!/usr/bin/env node
// pacs-d1 · equipo simulado: manda a /api/pacs/puente/recibir una imagen PNG ficticia con datos DICOM, como lo hará el
// puente de la clínica (docs/plan-pacs-equipos.md). Solo para desarrollo, con la base ficticia. Nunca datos reales.
//   node tools/puente-pacs/simular-envio.mjs --api http://localhost:3001 --clave ecp_… --numero ECO-2026-000001 --paciente 1
//   (añade --lista para ver la lista de trabajo y --estado para mandar un latido)
import { randomInt } from 'node:crypto';

const arg = (n, d = '') => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] ?? d : d; };
const api = arg('api', 'http://localhost:3001'), clave = arg('clave'), auth = { Authorization: `Bearer ${clave}` };
if (!clave) { console.error('Falta --clave (créala en Configuración › PACS › Puente con datos ficticios).'); process.exit(1); }

if (process.argv.includes('--lista')) {
  const r = await fetch(`${api}/api/pacs/puente/lista-trabajo`, { headers: auth });
  console.log(r.status, JSON.stringify(await r.json(), null, 2));
  process.exit(0);
}
if (process.argv.includes('--estado')) {
  const r = await fetch(`${api}/api/pacs/puente/estado`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ version: 'simulador', cola: 0 }) });
  console.log(r.status, await r.json());
  process.exit(0);
}

// PNG gris de 1×1 (válido): basta para probar la unión; el puente real manda la imagen convertida de Orthanc.
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgAB4iG8MwAAAABJRU5ErkJggg==', 'base64');
const datos = {
  sop_uid: `1.2.826.0.1.3680043.10.999.${Date.now()}.${randomInt(1e6)}`, study_uid: '1.2.826.0.1.3680043.10.999.1', series_uid: '1.2.826.0.1.3680043.10.999.1.1',
  numero_serie: 1, numero_instancia: 1, accession: arg('numero'), paciente_id: arg('paciente'), paciente_nombre: 'PRUEBA^PACIENTE',
  fecha_nacimiento: '19900101', sexo: 'O', modalidad: 'US', estacion_ae: arg('ae', 'ECO1'), fecha_estudio: new Date().toISOString().slice(0, 10).replace(/-/g, ''),
};
const fd = new FormData();
fd.append('imagen', new Blob([png], { type: 'image/png' }), 'simulada.png');
fd.append('datos', JSON.stringify(datos));
const r = await fetch(`${api}/api/pacs/puente/recibir`, { method: 'POST', headers: auth, body: fd });
console.log(r.status, await r.json());
