import { contar, leerTexto, type EstadoIaEval, type Extraido } from '@ecovita/shared';
import { extractText, getDocumentProxy } from 'unpdf';
import { leerArchivo } from '@/lib/archivos';
import { uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfgNum, recargarConfig } from '../acceso/config';
import { exigir, err, log, puede, type Quien } from './comun';
import { filaArchivo } from './archivos';
import { conTope, topeMes } from '../ia/uso';
import { configIaDocumentos, llamarIa, tokensDocumento } from './ia';

/**
 * «Extraer datos» de un estudio adjunto. Local: el texto del PDF (unpdf, en el servidor) leído con las reglas de
 * evaluacion-lectura.ts; las fotos quedan para la IA o la lectura de imágenes de pacientes-5. «Extraer con IA» (opcional,
 * apagada de fábrica): manda solo el documento al proveedor configurado. Nada se guarda: el médico revisa y confirma.
 */
export async function extraerLocal(q: Quien, id: number, p: Peticion): Promise<Extraido> {
  exigir(puede(q, 'puede_crear_evaluaciones'), 'No tienes permiso para extraer datos.');
  const a = await filaArchivo(id);
  if (a.ext !== 'pdf') return { categoria: a.categoria, fuente: 'local', encontrados: 0, aviso: 'La lectura local por ahora es para PDF con texto. Con una foto usa «Extraer con IA» o escribe los valores.' };
  let texto = '';
  try {
    const doc = await getDocumentProxy(new Uint8Array(await leerArchivo(a.ruta)));
    texto = (await extractText(doc, { mergePages: true })).text;
  } catch {
    throw err('No se pudo leer el PDF.', 422, 'pdf');
  }
  const r = leerTexto(a.categoria, texto);
  if (!texto.trim()) r.aviso = 'El PDF no tiene texto (es una imagen escaneada). Usa «Extraer con IA» o escribe los valores.';
  else if (!r.encontrados) r.aviso = 'No se reconocieron valores en este reporte. Revisa que la categoría del archivo sea la correcta.';
  await log(q, 'extraer_estudio_eval', `Lectura local de «${a.nombre}» (${a.categoria}): ${r.encontrados} dato(s)`, p, a.evalId);
  return r;
}

export async function estadoIa(q: Quien): Promise<EstadoIaEval> {
  const c = await configIaDocumentos();
  return { permitida: c.activa, lista: c.activa && !!c.clave, proveedor: c.proveedor, puedeConfigurar: puede(q, 'puede_configurar_sistema') };
}

export async function extraerIa(q: Quien, id: number, p: Peticion): Promise<Extraido> {
  exigir(puede(q, 'puede_crear_evaluaciones'), 'No tienes permiso para extraer datos.');
  const c = await configIaDocumentos();
  if (!c.activa) throw err('La lectura con IA externa está apagada en Configuraciones.', 403, 'ia_apagada');
  if (!c.clave) throw err('Falta la clave del proveedor de IA en Configuraciones.', 409, 'ia_sin_clave');
  const tope = await cfgNum('eval_ia_tope_dia', 50, 1, 1000);
  const hoy = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM sistema.auditoria WHERE accion = 'extraer_ia_eval' AND creado_en >= date_trunc('day', now())`);
  if ((hoy?.n ?? 0) >= tope) throw err(`Se alcanzó el tope diario de ${tope} lecturas con IA.`, 429, 'ia_tope');
  const lleno = `Se alcanzó el tope diario de ${tope} lecturas con IA.`;
  const a = await filaArchivo(id);
  if (a.categoria === 'otro') throw err('Elige la categoría del estudio (audiometría, espirometría, laboratorio o rayos X).', 400);
  const b = await leerArchivo(a.ruta);
  if (b.length > 20 * 1024 * 1024) throw err('El archivo es muy grande para la IA.', 413, 'archivo');
  const { r: { datos: r }, c: usada } = await conTope({ uid: q.uid, modulo: 'eval', c, sirve: ['claude', 'gemini'], topes: { mes: await topeMes('eval'), diaTodos: tope, dice: { dia: async () => lleno } },
    techo: () => ({ entrada: tokensDocumento(a.ext, b) + 1000, salida: 8000, busquedas: 0 }), hacer: (k) => llamarIa(k, a.categoria, b, a.ext) });
  r.encontrados = contar(r);
  await log(q, 'extraer_ia_eval', `Lectura con IA (${usada.proveedor} · ${usada.modelo}) de «${a.nombre}» (${a.categoria}): ${r.encontrados} dato(s)`, p, a.evalId);
  return r;
}

/** Interruptor de Configuración › Evaluación médica › Lectura de documentos (solo quien configura el sistema). */
export async function ponerIa(q: Quien, activa: boolean, p: Peticion): Promise<EstadoIaEval> {
  exigir(puede(q, 'puede_configurar_sistema'), 'Solo quien configura el sistema puede cambiar esto.');
  await uno(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_por) VALUES ('eval_ia_activa', :v, 'bool', 'ia', :u)
    ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor, actualizado_en = now(), actualizado_por = EXCLUDED.actualizado_por`, { v: activa ? '1' : '0', u: q.uid });
  recargarConfig();
  await log(q, 'config_ia_eval', `Lectura con IA externa en Evaluación médica: ${activa ? 'permitida' : 'apagada'}`, p);
  return estadoIa(q);
}
