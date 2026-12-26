import { EXAMEN_EVAL, TEXTOS_EVAL, extraVacio, limpiarExtraEval, type EmpresaEval, type FirmaMedicoEval, type FormEval, type MedicoEval } from '@ecovita/shared';
import { umbrales } from './firma';
import { sel, uno } from '@/lib/pg';
import { cfgBool, cfgNum, cfgTexto } from '../acceso/config';
import { comoDataUri } from '../docmed/archivo';
import { exigirPuertaConOrden, sinPermisoEntrega } from '../clinico/barrera';
import { VERSION, err, nOrNull, puede, s, type Quien } from './comun';
import { motivoLeer, valoresLeer } from './valores';
import { leerHistoria, signosDeConsulta } from './hc/desde-historia';

/**
 * Datos del formulario: ?id= (ver/editar) o ?paciente_id= (nueva). Solo lectura de verdad si
 * está finalizada o anulada (se reabre con «Editar») o si el usuario no puede crear evaluaciones.
 */
type Fila = Record<string, unknown>;
const PAC = `p.id::int, p.nombre, coalesce(p.apellido, '') AS apellido, coalesce(p.cedula, '') AS cedula, coalesce(p.pasaporte, '') AS pasaporte,
  p.fecha_nacimiento::text AS fnac, CASE WHEN p.fecha_nacimiento IS NULL THEN NULL ELSE date_part('year', age(p.fecha_nacimiento))::int END AS edad,
  upper(coalesce(p.sexo, '')) AS sexo, coalesce(p.telefono, '') AS telefono, coalesce(p.email, '') AS email, coalesce(p.direccion, '') AS direccion, p.foto, p.empresa_id::int AS pemp,
  coalesce(p.cargo, '') AS pcargo, coalesce(p.area, '') AS parea`;

export const textoCfg = (t: string, vars: Record<string, string>) => t.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m);

export async function leerForm(q: Quien, id: number, pacienteId: number, editar: boolean): Promise<FormEval> {
  let e: Fila | undefined;
  if (id > 0) {
    e = await uno<Fila>(`SELECT e.*, ${PAC}, e.id::int AS eid, (e.fecha_vencimiento - current_date)::int AS dr, e.fecha_vencimiento::text AS fv, ${VERSION} AS version,
        (SELECT ld.id::int FROM documentos.medico_legales ld WHERE ld.evaluacion_id = e.id AND ld.deleted_at IS NULL ORDER BY ld.id DESC LIMIT 1) AS doc_id,
        (SELECT count(*)::int FROM clinico.notas_evolucion n WHERE n.evaluacion_id = e.id AND n.deleted_at IS NULL) AS notas,
        to_char(e.firmado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS firm_en, (SELECT coalesce(u.nombre, u.usuario) FROM seguridad.usuarios u WHERE u.id = e.firmado_por) AS firm_por,
        (SELECT json_build_object('id', ci.id::int, 'fecha', to_char(ci.fecha AT TIME ZONE 'America/Santo_Domingo', 'DD/MM/YYYY HH12:MI am'), 'estudio', coalesce(ci.estudio, '')) FROM agenda.citas ci WHERE ci.id = e.cita_id) AS cita
      FROM clinico.evaluaciones e JOIN clinico.pacientes p ON p.id = e.paciente_id WHERE e.id = :id`, { id });
    if (!e) throw err('Evaluación no encontrada.', 404, 'no_encontrado');
    if (e.deleted_at) throw err('Esa evaluación está en la papelera. Restáurala desde Papelera para abrirla.', 410, 'papelera');
  } else {
    await exigirPuertaConOrden('la evaluación'); // fin-13 (H2): se avisa al abrir, no después de llenarla
    e = await uno<Fila>(`SELECT ${PAC} FROM clinico.pacientes p WHERE p.id = :id AND coalesce(p.activo, true) AND p.deleted_at IS NULL`, { id: pacienteId });
    if (!e) throw err('Paciente no encontrado. Elige un paciente con «Nueva evaluación».', 404, 'no_encontrado');
  }
  const crear = puede(q, 'puede_crear_evaluaciones');
  if (!id && !crear) throw err('No tienes permiso para crear evaluaciones.', 403, 'sin_permiso');
  const estado = (id ? s(e.estado) || 'borrador' : 'nuevo') as FormEval['estado'];
  // Firmada («Completar y firmar»): ya no se edita; para corregirla se reabre con motivo (firma.ts)
  const soloLectura = !crear || estado === 'anulado' || estado === 'finalizado';
  void editar;

  const [aptSiempre, toxNormal, clinica, exNormal, obsDef, vigDefecto] = await Promise.all([
    cfgBool('eval_aptitud_siempre', false), cfgTexto('eval_tox_normal_texto', 'Negativo'), cfgTexto('clinic_name', 'Ecognia'),
    cfgBool('eval_examen_normal_nuevo', true), cfgTexto('eval_obs_default', 'Paciente luce orientado en tiempo, espacio y persona, sin hallazgos patológicos evidentes al momento de la evaluación.'),
    cfgNum('eval_vigencia_dias_default', 90, 0, 3650),
  ]);
  const t = async (k: keyof typeof TEXTOS_EVAL) => (await cfgTexto(k, TEXTOS_EVAL[k])).trim() || TEXTOS_EVAL[k];
  const nombre = `${s(e.nombre)} ${s(e.apellido)}`.trim();
  const valores = id ? valoresLeer(e) : {};
  if (!id) { // nueva: examen físico con hallazgos normales (si así está configurado), observación por defecto y nombre para la firma
    if (exNormal) for (const [c, , , normal] of EXAMEN_EVAL) valores[c] = normal;
    valores.observaciones_medicas = obsDef;
    valores.firma_paciente = nombre;
    // Cargo y área del trabajador (alta en 3 pasos, pacientes-5) → «Puesto» y «Departamento»
    if (s(e.pcargo)) valores.lab_puesto = s(e.pcargo);
    if (s(e.parea)) valores.lab_departamento = s(e.parea);
  } else if (!s(valores.firma_paciente)) valores.firma_paciente = nombre;
  // Nueva (fcu-2 · N2): llega llena con lo que la Historia clínica ya sabe; el médico lo confirma antes de firmar
  // (también la solicitada desde la Agenda, que nace vacía); solo donde el formulario no tiene dato
  const hc = !id || estado === 'solicitada' ? await leerHistoria(Number(id ? e.paciente_id : e.id), s(e.sexo)) : null;
  if (hc) for (const [k, x] of Object.entries(hc.valores)) if (valores[k] == null || valores[k] === '' || valores[k] === false) valores[k] = x;
  // Abierta desde el Consultorio (fcu-3b): los signos de esa consulta, si la evaluación aún no los tiene
  if (hc && id && Number(e.consulta_id) && e.sv_peso_unidad !== 'lbs' && e.sv_talla_unidad !== 'ft') {
    for (const [k, x] of Object.entries(await signosDeConsulta(Number(e.consulta_id)))) if (valores[k] == null || valores[k] === '') { valores[k] = x; hc.campos++; }
  }
  const extra = id ? limpiarExtraEval({ ...e, talla_unidad: e.sv_talla_unidad }) : extraVacio();
  if (hc && !extra.alergias.lista.length && !extra.alergias.ninguna) extra.alergias = { ninguna: hc.niegaAlergias, lista: hc.alergias };

  const medicos = (await sel<Fila>(`SELECT m.id::int, trim(coalesce(m.nombre, '') || ' ' || coalesce(m.apellido, '')) AS nombre, coalesce(m.sexo, 'M') AS sexo,
      coalesce(es.nombre, '') AS esp, coalesce(m.exequatur, '') AS exequatur FROM clinico.medicos m LEFT JOIN clinico.especialidades es ON es.id = m.especialidad_id
    WHERE coalesce(m.activo, true) AND m.deleted_at IS NULL ORDER BY m.apellido, m.nombre`)).map((m): MedicoEval => ({
    id: Number(m.id), nombre: s(m.nombre), titulo: m.sexo === 'F' ? 'Dra.' : 'Dr.', especialidad: s(m.esp), exequatur: s(m.exequatur), sexo: s(m.sexo) }));
  const empresas = (await sel<Fila>(`SELECT id::int, nombre, coalesce(nombre_comercial, '') AS nombre_comercial, coalesce(rnc, '') AS rnc, coalesce(telefono, '') AS telefono,
      coalesce(email, '') AS email, coalesce(direccion, '') AS direccion, coalesce(contacto_nombre, '') AS contacto_nombre, coalesce(contacto_cargo, '') AS contacto_cargo,
      coalesce(contacto_email, '') AS contacto_email, coalesce(contacto_telefono, '') AS contacto_telefono
    FROM ocupacional.empresas WHERE coalesce(activo, true) AND deleted_at IS NULL ORDER BY nombre`)) as unknown as EmpresaEval[];
  const tpl = await uno<{ id: number }>(`SELECT id::int FROM documentos.medico_legal_plantillas WHERE slug IN ('consentimiento_informado', 'consentimiento-informado')
    AND coalesce(activo, true) AND deleted_at IS NULL ORDER BY id LIMIT 1`).catch(() => undefined);
  return {
    id, codigo: s(e.codigo), estado, soloLectura,
    paciente: { id: Number(id ? e.paciente_id : e.id), nombre: s(e.nombre), apellido: s(e.apellido), cedula: s(e.cedula), pasaporte: s(e.pasaporte),
      fecha_nacimiento: (e.fnac as string) ?? null, edad: nOrNull(e.edad), sexo: s(e.sexo), telefono: s(e.telefono), email: s(e.email), direccion: s(e.direccion),
      foto: (e.foto as string) || null, empresa_id: nOrNull(e.pemp) },
    valores, extra, motivo: motivoLeer(e), peso_unidad: e.sv_peso_unidad === 'lbs' ? 'lbs' : 'kg',
    medico_firma_id: nOrNull(e.medico_firma_id), empresa_id: id ? nOrNull(e.empresa_id) : nOrNull(e.pemp),
    dias_vigencia: id ? Number(e.dias_vigencia) || 0 : vigDefecto, fecha_vencimiento: (e.fv as string) ?? null,
    dias_restantes: estado === 'finalizado' ? nOrNull(e.dr) : null, medicos, empresas,
    cfg: { aptSiempre, toxNormal: toxNormal.trim() || 'Negativo', clinica, vigDefecto,
      textos: { declaracion: textoCfg(await t('eval_texto_declaracion'), { paciente: nombre, clinica }),
        autorizacion: textoCfg(await t('eval_texto_autorizacion'), { paciente: nombre, clinica, empresa: s(e.lab_empresa_nombre) || 'la empresa solicitante' }),
        confidencial: await t('eval_texto_confidencial') }, umbrales: await umbrales() },
    perm: { crear, eliminar: puede(q, 'puede_eliminar_evaluaciones'), empresas: puede(q, 'puede_ver_empresas'),
      legales: puede(q, 'puede_ver_documentos_legales'), crearLegal: puede(q, 'puede_crear_documentos_legales'), config: puede(q, 'puede_configurar_sistema'), entregar: !(await sinPermisoEntrega(q)) },
    cita: id && e.cita && typeof e.cita === 'object' ? (e.cita as FormEval['cita']) : null,
    firmado: id && e.firm_en ? { en: s(e.firm_en), por: s(e.firm_por) || '—' } : null,
    desde_hc: hc && hc.campos ? { hc_id: hc.hc_id, numero: hc.numero, campos: hc.campos } : null,
    doc_id: nOrNull(e.doc_id), plantillaConsentimiento: tpl?.id ?? null, notas: Number(e.notas) || 0, version: id ? s(e.version) : undefined,
  };
}

/**
 * Firma y sello del médico, incrustados (no se publica la ruta: auditoría R-01). Si la columna está vacía se usa la ruta
 * por defecto de Médicos (uploads/firmas/medico_{id}.png · uploads/sellos/sello_{id}.png), como evMedicoArchivos.
 */
export async function firmaMedico(id: number): Promise<FirmaMedicoEval> {
  const m = await uno<Fila>(`SELECT id::int, firma, sello, coalesce(sello_forma, '') AS sf FROM clinico.medicos WHERE id = :id AND deleted_at IS NULL`, { id });
  if (!m) throw err('Médico no encontrado.', 404, 'no_encontrado');
  const [firma, sello] = await Promise.all([comoDataUri(s(m.firma) || `uploads/firmas/medico_${id}.png`), comoDataUri(s(m.sello) || `uploads/sellos/sello_${id}.png`)]);
  return { firma, sello, sello_forma: s(m.sf) };
}
