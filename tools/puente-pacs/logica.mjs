// pacs-d2 · lógica pura del puente PACS (docs/plan-pacs-equipos.md, aprobado por Carlos el 22-dic-2026).
// Sin red ni disco: se prueba en apps/api/test/pacs-d2-puente.test.ts. La usa puente.mjs.
import { createHash } from 'node:crypto';

/**
 * Muchos ecógrafos piden la lista de trabajo solo «de hoy» (filtran por ScheduledProcedureStepStartDate). Un estudio
 * solicitado ayer y aún pendiente se presenta con la fecha de hoy (y hora 000000) para que el técnico lo vea.
 * `hoy` en AAAAMMDD, hora local de la clínica. La huella cambia al cambiar el día, así que se rehace sola.
 */
export const paraHoy = (item, hoy) => (item.fecha && item.fecha < hoy ? { ...item, fecha: hoy, hora: '000000' } : item);

/** AAAAMMDD de hoy en la zona de la clínica. */
export const hoyDicom = (zona = 'America/Santo_Domingo', d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d).replaceAll('-', '');

/** Huella de un renglón de la lista de trabajo: si cambia (otro equipo, otra hora…), se rehace en Orthanc. */
export const huella = (item) => createHash('sha256').update(JSON.stringify(item)).digest('hex').slice(0, 16);

/**
 * Cuerpo de POST /worklists/create del plugin Worklists de Orthanc para un renglón de Ecognia.
 * PatientID = ID de Ecognia (D2) y AccessionNumber = número del estudio: así vuelve dentro de cada imagen.
 * ScheduledStationAETitle solo si el estudio tiene equipo; si no, lo ve cualquier equipo de esa modalidad.
 */
export function tagsLista(item) {
  const paso = {
    Modality: item.modalidad,
    ScheduledProcedureStepStartDate: item.fecha,
    ScheduledProcedureStepStartTime: item.hora,
    ScheduledProcedureStepDescription: item.procedimiento || 'Estudio',
    ScheduledProcedureStepID: item.accession,
  };
  if (item.ae_title) paso.ScheduledStationAETitle = item.ae_title;
  return {
    Tags: {
      SpecificCharacterSet: 'ISO_IR 100',
      PatientID: item.paciente_id,
      PatientName: item.paciente_nombre,
      PatientBirthDate: item.fecha_nacimiento,
      PatientSex: item.sexo,
      AccessionNumber: item.accession,
      RequestedProcedureID: item.accession,
      RequestedProcedureDescription: item.procedimiento || 'Estudio',
      RequestedProcedurePriority: item.urgente ? 'STAT' : 'ROUTINE',
      ScheduledProcedureStepSequence: [paso],
    },
  };
}

/**
 * Qué crear y qué borrar en Orthanc para que su lista sea igual a la de Ecognia.
 * `actuales`: { [accession]: { id, huella } } (lo que el puente creó antes). Devuelve también el mapa nuevo sin lo borrado.
 */
export function diferenciaLista(items, actuales) {
  const crear = [], borrar = [], quedan = {};
  const nuevos = new Map(items.map((i) => [i.accession, i]));
  for (const [acc, w] of Object.entries(actuales)) {
    const i = nuevos.get(acc);
    if (!i || huella(i) !== w.huella) borrar.push({ accession: acc, id: w.id });
    else quedan[acc] = w;
  }
  for (const i of items) if (!quedan[i.accession]) crear.push(i);
  return { crear, borrar, quedan };
}

const texto = (v) => (v == null ? '' : String(v).trim());
const entero = (v) => { const n = Number.parseInt(texto(v), 10); return Number.isFinite(n) && n >= 0 ? n : null; };

/**
 * Los datos que Ecognia pide junto a cada imagen (datosDicomSchema de shared), a partir de las etiquetas
 * simplificadas de Orthanc y del AE Title del equipo que la mandó (metadato RemoteAET).
 */
export function datosDeInstancia(tags, remoteAet) {
  return {
    sop_uid: texto(tags.SOPInstanceUID),
    study_uid: texto(tags.StudyInstanceUID) || null,
    series_uid: texto(tags.SeriesInstanceUID) || null,
    numero_serie: entero(tags.SeriesNumber),
    numero_instancia: entero(tags.InstanceNumber),
    accession: texto(tags.AccessionNumber).slice(0, 64),
    paciente_id: texto(tags.PatientID).slice(0, 64),
    paciente_nombre: texto(tags.PatientName).slice(0, 200),
    fecha_nacimiento: texto(tags.PatientBirthDate).slice(0, 8),
    sexo: texto(tags.PatientSex).slice(0, 16),
    modalidad: texto(tags.Modality).slice(0, 16),
    estacion_ae: texto(remoteAet).slice(0, 16),
    fecha_estudio: texto(tags.StudyDate).slice(0, 8),
    es_cine: esCine(tags),
  };
}

/** Un clip del ecógrafo es una instancia de varios cuadros (NumberOfFrames > 1). En d2 va su primer cuadro (D5: MP4 en d3). */
export const esCine = (tags) => (entero(tags.NumberOfFrames) ?? 1) > 1;

/** Lo que no es imagen (informes SR, presentaciones, PDF encapsulado) no se manda como imagen. */
const SIN_IMAGEN = new Set(['SR', 'PR', 'KO', 'DOC']);
export const esImagen = (tags) => !SIN_IMAGEN.has(texto(tags.Modality).toUpperCase()) && !!texto(tags.SOPInstanceUID);

/** Espera antes de reintentar un envío que falló: 30 s, 1, 2, 4… hasta 30 min. */
export const esperaReintento = (intentos) => Math.min(30 * 60_000, 30_000 * 2 ** Math.max(0, intentos - 1));

/** Si la respuesta de Ecognia es definitiva (no se reintenta): unida, sin asignar, repetida o un 4xx de datos. */
export const definitiva = (status) => status < 500 && status !== 401 && status !== 429 && status !== 408;

/** pacs-d3b: cuadros por segundo del clip (CineRate, RecommendedDisplayFrameRate o FrameTime en ms); 25 si no dice. */
export function fpsDe(tags) {
  const n = (v) => Number.parseFloat(texto(v));
  const f = n(tags.CineRate) || n(tags.RecommendedDisplayFrameRate) || (n(tags.FrameTime) ? 1000 / n(tags.FrameTime) : 0) || 25;
  return Math.min(60, Math.max(1, Math.round(f)));
}
/** Cuántos cuadros se ponen en el MP4: todos hasta 900 (unos 30 s a 30 cps); los clips más largos se recortan. */
export const MAX_CUADROS = 900;
export const cuadrosDe = (tags) => Math.min(MAX_CUADROS, entero(tags.NumberOfFrames) ?? 1);
/** Argumentos de ffmpeg: PNG por la entrada estándar → MP4 H.264 que abre cualquier navegador. */
export const argsFfmpeg = (fps, salida) => ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-',
  '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', salida];

/** pacs-d3c: un DICOM SR (informe estructurado del equipo, con las medidas). */
export const esSR = (tags) => texto(tags.Modality).toUpperCase() === 'SR' || texto(tags.SOPClassUID).startsWith('1.2.840.10008.5.1.4.1.1.88.');
const primero = (v) => (Array.isArray(v) ? v[0] : v) ?? {};
const DERIVADA = /^(mean|media|promedio|average)$/i;
/**
 * Las medidas de un SR (etiquetas simplificadas de Orthanc): cada nodo NUM del árbol ContentSequence con su nombre,
 * código (LOINC), valor, unidad UCUM y el contenedor donde está (feto, lado…). Si una medida se repite en el mismo
 * grupo queda la media que calcula el equipo o, si no hay, la última. Máximo 300.
 */
export function medidasDeSR(tags) {
  const vistas = new Map();
  const recorrer = (items, grupo) => {
    for (const it of Array.isArray(items) ? items : []) {
      const nombre = texto(primero(it.ConceptNameCodeSequence).CodeMeaning), tipo = texto(it.ValueType).toUpperCase();
      if (tipo === 'CONTAINER') { recorrer(it.ContentSequence, nombre || grupo); continue; }
      if (tipo === 'NUM') {
        const mv = primero(it.MeasuredValueSequence), valor = Number.parseFloat(texto(mv.NumericValue));
        if (nombre && Number.isFinite(valor)) {
          const deriv = (Array.isArray(it.ContentSequence) ? it.ContentSequence : []).some((h) => DERIVADA.test(texto(primero(h.ConceptCodeSequence).CodeMeaning)));
          const m = { nombre: nombre.slice(0, 120), codigo: texto(primero(it.ConceptNameCodeSequence).CodeValue).slice(0, 40), valor,
            unidad: texto(primero(mv.MeasurementUnitsCodeSequence).CodeValue).slice(0, 24), grupo: (grupo || '').slice(0, 120) };
          const k = `${m.grupo}|${m.nombre}`, antes = vistas.get(k);
          if (!antes || !antes.deriv || deriv) vistas.set(k, { m, deriv });
        }
      }
    }
  };
  recorrer(tags.ContentSequence, '');
  return [...vistas.values()].map((x) => x.m).slice(0, 300);
}

/**
 * pacs-d6b: qué hacer según lo que contesta el servidor de la nube al subir un original. 200: subió (Orthanc también
 * contesta 200 si ya lo tenía). 400/415: el archivo no es DICOM válido, no vale la pena insistir. Lo demás (403 mientras
 * la clave no vale, 5xx, sin red): se reintenta con la espera creciente de siempre.
 */
export const respuestaNube = (status) => (status === 200 ? 'ok' : status === 400 || status === 415 ? 'descartar' : 'reintentar');

/** pacs-d6b: lo que se reporta a Ecognia en un latido (hasta 1000) y lo que queda para el siguiente. */
export const loteSubidos = (subidos, max = 1000) => ({ lote: subidos.slice(0, max), resto: subidos.slice(max) });
