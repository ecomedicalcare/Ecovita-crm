// pacs-d6b · el puente sube cada original DICOM al visor avanzado en la nube (plan
// https://claude.ai/artifact/JbgMWFmwP4gmNh8GZjNaP1). Solo cuando Ecognia le dice en el latido la dirección del visor
// (VISOR_URL): sin eso no hace nada. Sube con la misma clave del puente; el servidor le pregunta a Ecognia si vale.
// La primera vez que conoce la dirección sube también lo que ya tenía guardado. Lo subido se reporta en el latido.
import { esperaReintento, respuestaNube } from './logica.mjs';

const POR_VUELTA = 50; // originales por vuelta, para no tapar la subida de internet de la clínica

/** Pone en la cola los originales de un estudio estable (o todos, la primera vez). */
export function encolarNube(estado, ids) {
  if (!estado.nubeUrl) return;
  const ya = new Set(estado.nube.map((x) => x.id));
  for (const id of ids) if (!ya.has(id)) estado.nube.push({ id, intentos: 0, proximo: 0 });
}

/** Al conocer la dirección del visor por primera vez, encola todo lo que el Orthanc local ya tiene. */
export async function primeraVez(estado, orthanc, url) {
  const cambio = (url ?? null) !== (estado.nubeUrl ?? null);
  estado.nubeUrl = url ?? null;
  if (!cambio || !url) return;
  const r = await orthanc('/instances');
  if (r.ok) encolarNube(estado, await r.json());
}

export async function subirNube(estado, orthanc, clave, anotar) {
  if (!estado.nubeUrl) return;
  const ahora = Date.now(), siguen = [];
  let hechos = 0;
  for (const x of estado.nube) {
    if (x.proximo > ahora || hechos >= POR_VUELTA) { siguen.push(x); continue; }
    hechos += 1;
    try {
      const t = await orthanc(`/instances/${x.id}/simplified-tags`);
      if (t.status === 404) continue; // ya no está en el Orthanc local
      if (!t.ok) throw new Error(`Orthanc local: HTTP ${t.status}`);
      const tags = await t.json();
      const f = await orthanc(`/instances/${x.id}/file`);
      if (!f.ok) throw new Error(`Orthanc local: HTTP ${f.status}`);
      const r = await fetch(`${estado.nubeUrl}/instances`, { method: 'POST', body: Buffer.from(await f.arrayBuffer()),
        headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/dicom' }, signal: AbortSignal.timeout(300_000) });
      const que = respuestaNube(r.status);
      if (que === 'ok') { estado.subidos.push({ sop: tags.SOPInstanceUID, study: tags.StudyInstanceUID }); continue; }
      if (que === 'descartar') { anotar(`La nube rechazó el original ${x.id}: HTTP ${r.status}`); continue; }
      throw new Error(`la nube respondió HTTP ${r.status}`);
    } catch (e) {
      x.intentos += 1; x.proximo = Date.now() + esperaReintento(x.intentos);
      anotar(`Original ${x.id} a la nube (intento ${x.intentos}): ${e.message}`);
      siguen.push(x);
    }
  }
  estado.nube = siguen;
}
