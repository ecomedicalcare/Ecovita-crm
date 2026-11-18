import type { PlantillaIm, PlantillaImGuardar } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import { BASE, SIMBOLOS_FIJOS, olvidarTipos } from '../docmed/tipos';
import { txt } from '../docmed/util';

/**
 * «Plantillas rápidas» (Configuraciones › Indicación médica, RONDA 52 del CRM): cada plantilla es un tipo de documento.
 * Su color pinta el PDF y el módulo, su símbolo y título salen en la hoja y sus líneas son las fichas que se tocan al
 * emitir. Receta y General son del sistema (solo color, símbolo y título); las de fábrica no se borran; las propias sí
 * (aquí con deleted_at: los documentos ya emitidos no cambian).
 */
type Fila = Record<string, unknown>;
/** Texto y emoji de fábrica (im_plantillas_semilla de includes/indicaciones_helpers.php). */
const SEMILLA: Record<string, { icono: string; texto: string; orden: number }> = {
  laboratorio: { icono: '🧪', orden: 1, texto: 'PRUEBAS DE LABORATORIO:\n- Hemograma completo (BHC)\n- Glicemia en ayunas\n- Hemoglobina glicosilada (HbA1c)\n- Perfil lipídico completo (Colesterol total, HDL, LDL, Triglicéridos)\n- Creatinina sérica\n- BUN (Nitrógeno ureico)\n- Ácido úrico\n- TGO / TGP (Transaminasas)\n- TSH (Hormona estimulante de la tiroides)\n- Examen general de orina' },
  imagen: { icono: '📷', orden: 2, texto: 'ESTUDIOS DE IMAGEN:\n- Radiografía de tórax PA y lateral\n- Sonografía Tiroides\n- Sonomamografía\n- Sonografía Abdominal\n- Sonografía Pelvica\n- Sonografía Obstetrica\n- Sonografía Transvaginal\n- Sonografía Testicular\n- Sonografía Prostática Transrectal\n- Ecocardiograma transtorácico\n- Ultrasonido pélvico\n- Mamografía bilateral' },
  interconsulta: { icono: '👨‍⚕️', orden: 3, texto: 'INTERCONSULTA:\nSolicito evaluación por especialista en:\n- Especialidad: ___________________________\n- Motivo de consulta: ___________________________\n- Diagnóstico presuntivo: ___________________________\n- Urgencia: Rutina / Urgente' },
  reposo: { icono: '🛏️', orden: 4, texto: 'INDICACIÓN DE REPOSO:\n- El paciente requiere reposo médico por ___ días\n- Período: desde ___/___/___ hasta ___/___/___\n- Restricción de actividades físicas: Sí / No\n- Dieta blanda durante el período de reposo' },
  dieta: { icono: '🥗', orden: 5, texto: 'INDICACIONES DIETÉTICAS:\n- Dieta: __________________________\n- Restricciones: __________________________\n- Líquidos: __________________________\n- Observaciones nutricionales: __________________________' },
};
const HEX = /^#[0-9a-f]{6}$/i;
const clave = (v: unknown) => String(v ?? '').toLowerCase().replace(/[^a-z0-9_]/g, '');

function armar(r: Fila, k: string): PlantillaIm {
  const b = BASE[k], sis = SIMBOLOS_FIJOS.includes(k), s = SEMILLA[k];
  const def = b ? { color: b.color, simbolo: b.simbolo, titulo: b.titulo, texto: sis ? '' : s?.texto ?? '', icono: s?.icono ?? '📋' } : null;
  const color = String(r.color ?? ''), simbolo = String(r.simbolo ?? '').trim(), titulo = String(r.titulo ?? '').trim();
  return {
    id: Number(r.id) || 0, clave: k, tipo: sis ? 'sistema' : b ? 'base' : 'propia', nombre: b ? b.label : String(r.nombre ?? ''),
    icono: String(r.icono ?? def?.icono ?? '📋') || '📋', ico: b?.ico ?? 'clipboard-list', texto: sis ? '' : r.texto == null ? def?.texto ?? '' : String(r.texto),
    orden: Number(r.orden) || 0, activo: sis ? true : r.activo == null ? true : r.activo === true || Number(r.activo) === 1,
    color: HEX.test(color) ? color.toLowerCase() : b?.color ?? '#0d9488', simbolo: simbolo.slice(0, 3) || (b?.simbolo ?? 'Ix'),
    titulo: titulo.slice(0, 80) || (b?.titulo ?? `Indicación Médica — ${r.nombre ?? ''}`), prefijo: b?.prefijo ?? 'IM', ambito: b?.ambito ?? (r.ambito === 'ordenes' ? 'ordenes' : 'recetas'), def,
  };
}

/** Las guardadas + las de fábrica que nunca se guardaron (sin id), como $imPl del CRM. */
export async function leerPlantillas(): Promise<PlantillaIm[]> {
  const vistas = new Set<string>(), out: PlantillaIm[] = [];
  const filas = await sel<Fila>(`SELECT * FROM documentos.indicacion_plantillas
    WHERE deleted_at IS NULL ORDER BY orden NULLS LAST, id`).catch(() => [] as Fila[]);
  for (const r of filas) {
    const k = clave(r.clave);
    if (!k || vistas.has(k)) continue;
    vistas.add(k); out.push(armar(r, k));
  }
  for (const k of Object.keys(BASE)) if (!vistas.has(k)) out.push(armar({ orden: SEMILLA[k]?.orden ?? 90 }, k));
  return out;
}

/** Documentos de este mes por tipo (para «N este mes» de cada plantilla). */
export async function usoDelMes(): Promise<Record<string, number>> {
  const r = await sel<{ tipo: string; n: number }>(`SELECT coalesce(tipo, 'general') AS tipo, count(*)::int AS n FROM documentos.indicaciones
    WHERE estado <> 'anulada' AND deleted_at IS NULL AND fecha_emision >= date_trunc('month', current_date) GROUP BY 1`).catch(() => []);
  return Object.fromEntries(r.map((x) => [x.tipo, x.n]));
}

/** Guarda la lista completa (hasta 60), igual que el bloque im_plantillas_json de guardar_indicaciones. */
export async function guardarPlantillas(uid: number, lista: PlantillaImGuardar[]): Promise<{ guardadas: number; eliminadas: number }> {
  let guardadas = 0, eliminadas = 0;
  for (const p of lista.slice(0, 60)) {
    if (!p || typeof p !== 'object') continue;
    const id = Number(p.id) || 0, k = clave(p.clave), sis = SIMBOLOS_FIJOS.includes(k), esBase = !!k && !!BASE[k];
    const color = HEX.test(String(p.color ?? '').trim()) ? String(p.color).trim().toLowerCase() : null;
    const simbolo = txt(p.simbolo, 3) || null, titulo = txt(p.titulo, 80) || null;
    const nombre = esBase ? BASE[k]!.label : txt(p.nombre, 60), icono = txt(p.icono, 10) || '📋';
    const texto = sis ? '' : String(p.texto ?? '').replace(/\r\n/g, '\n').replace(/<[^>]*>/g, '').slice(0, 4000);
    const orden = sis ? 99 : Math.max(0, Math.min(99, Math.round(Number(p.orden) || 0))), activo = sis ? true : !!p.activo;
    if (p.borrar) {
      if (id > 0 && !esBase) { await ej(`UPDATE documentos.indicacion_plantillas SET deleted_at = now(), deleted_by = :u, motivo_borrado = 'Plantillas' WHERE id = :id AND deleted_at IS NULL`, { id, u: uid }); eliminadas++; }
      continue;
    }
    if (!nombre) continue;
    // Dónde va (solo los tipos propios; los de fábrica tienen el suyo fijo)
    const ambito = esBase ? null : p.ambito === 'ordenes' ? 'ordenes' : 'recetas';
    const v = { nombre, icono, texto, orden, activo, color, simbolo, titulo, ambito, u: uid };
    const existe = id > 0 ? id : esBase ? Number((await uno<{ id: number }>(`SELECT id::int FROM documentos.indicacion_plantillas WHERE lower(clave) = :k AND deleted_at IS NULL ORDER BY id LIMIT 1`, { k }))?.id) || 0 : 0;
    if (existe) {
      await ej(`UPDATE documentos.indicacion_plantillas SET nombre = :nombre, icono = :icono, texto = :texto, orden = :orden, activo = :activo, color = :color,
        simbolo = :simbolo, titulo = :titulo, ambito = :ambito WHERE id = :id AND deleted_at IS NULL`, { ...v, id: existe });
    } else {
      // Clave nueva para las propias: nombre + 6 letras al azar (como el CRM, no choca con otra)
      const nueva = esBase ? k : `${nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50)}_${Math.random().toString(16).slice(2, 8)}`;
      await ej(`INSERT INTO documentos.indicacion_plantillas (clave, nombre, icono, texto, orden, activo, color, simbolo, titulo, ambito, creado_por, creado_en)
        VALUES (:k, :nombre, :icono, :texto, :orden, :activo, :color, :simbolo, :titulo, :ambito, :u, now())`, { ...v, k: nueva });
    }
    guardadas++;
  }
  olvidarTipos();
  return { guardadas, eliminadas };
}
