import type { ConsultaHc, HcExpediente, MedHc, RespuestaHcMasivo } from '@ecovita/shared';
import { filtrosPacientesSchema } from '@ecovita/shared';
import type { Peticion } from '../../acceso/registro';
import { registrarLog } from '../../perfil/registro';
import { FROM, orden, sel, uno, where } from '../filtros';
import { centroDoc } from './centro';
import { ANTECEDENTES_TEXTO, CONDICIONES_FAMILIARES, CONDICIONES_PERSONALES, HABITOS, SIGNOS, SISTEMAS, TIPOS_CONSULTA, VIAS, imcCategoria } from './hc-catalogos';
import { leerHcs, val, type DatosHc, type Fila } from './hc-datos';
import { edadTxt, fechaOk } from './util';

/**
 * ZIP con la historia clínica de varios pacientes (pacientes-pdf-masivo.php). Corrige el CRM: su ZIP leía columnas que
 * no existen (las alergias salían vacías), incluía borradores y consultas borradas y no seguía el PDF de la HC.
 * Aquí cada expediente lleva lo mismo que hc-exportar-pdf.php; el PDF y el ZIP se arman en el navegador.
 */
const fecha = (v: unknown) => fechaOk(val(v));
const json = <T>(v: unknown, d: T): T => {
  try {
    return (JSON.parse(String(v ?? '')) as T) ?? d;
  } catch {
    return d;
  }
};
const num = (v: unknown, dec: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? String(Number(n.toFixed(dec))) : '';
};

const med = (m: Fila): MedHc => ({
  medicamento: val(m.medicamento), indicaciones: val(m.indicaciones), dosis: val(m.dosis), via: VIAS[val(m.via)] ?? val(m.via),
  frecuencia: val(m.frecuencia), duracion: val(m.duracion), desde: fecha(m.fecha_inicio),
});

function consulta(q: Fila, d: DatosHc): ConsultaHc {
  const id = Number(q.id);
  const sv = d.signos.get(id) ?? {};
  const signos = Object.entries(SIGNOS)
    .filter(([k]) => val(sv[k]) !== '')
    .map(([k, [etq, unidad, nb, na, dec]]) => {
      const v = Number(sv[k]);
      return { etq, unidad, valor: num(v, dec), alto: nb !== null && na !== null && (v > na || v < nb) };
    });
  const imc = Number(sv.imc);
  if (imc > 0) signos.push({ etq: 'IMC', unidad: imcCategoria(imc), valor: num(imc, 1), alto: false });
  const m = d.medicos.get(Number(q.medico_id));
  const otros = json<{ cie10?: string; nombre?: string }[]>(q.diagnosticos_otros, []);
  return {
    id,
    fecha: val(q.fecha_consulta || q.created_at) || null,
    tipo: TIPOS_CONSULTA[val(q.tipo_consulta) || 'consulta'] ?? 'Consulta',
    medico: m ? `${val(m.nombre)} ${val(m.apellido)}`.trim() : '',
    especialidad: val(q.especialidad),
    motivo: val(q.motivo_consulta),
    enfermedad: val(q.enfermedad_actual),
    tiempoEvolucion: val(q.tiempo_evolucion),
    revisionSistemas: val(q.revision_sistemas),
    signos,
    examenFisico: val(q.examen_fisico),
    examenSistemas: Object.entries(json<Record<string, string>>(q.examen_sistemas, {}))
      .filter(([, v]) => String(v ?? '').trim())
      .map(([k, v]) => [SISTEMAS[k] ?? k, String(v).trim()]),
    dx: val(q.diagnostico_nombre)
      ? { cie: val(q.diagnostico_cie10), nombre: val(q.diagnostico_nombre), tipo: val(q.tipo_diagnostico) === 'definitivo' ? 'definitivo' : 'presuntivo',
          otros: (Array.isArray(otros) ? otros : []).filter((o) => o?.nombre).map((o) => ({ cie: String(o.cie10 ?? ''), nombre: String(o.nombre) })) }
      : null,
    plan: val(q.plan_tratamiento),
    medicamentos: (d.trConsulta.get(id) ?? []).map(med),
    indicaciones: val(q.indicaciones),
    proximoControl: fecha(q.proximo_control),
    adendas: (d.adendas.get(id) ?? []).map((a) => ({ texto: val(a.texto), autor: val(a.autor_nombre) || 'Usuario', fecha: val(a.created_at) || null })),
  };
}

function expediente(d: DatosHc): HcExpediente {
  const { hc, pac, ap, af } = d;
  const fn = fecha(pac.fecha_nacimiento);
  const sexo = ({ M: 'Masculino', F: 'Femenino' } as Record<string, string>)[val(pac.sexo).toUpperCase()] ?? '—';
  const ant: [string, string][] = [];
  if (ap) {
    for (const [k, l] of Object.entries(ANTECEDENTES_TEXTO)) if (val(ap[k])) ant.push([l, val(ap[k])]);
    const hab = Object.entries(HABITOS).filter(([k]) => Number(ap[k])).map(([, l]) => l);
    if (hab.length) ant.push(['Consumo', hab.join(' · ')]);
    if (val(pac.sexo).toUpperCase() === 'F' && (val(ap.num_embarazos) !== '' || fecha(ap.fecha_ultima_regla))) {
      const n = (k: string) => Number(ap[k]) || 0;
      const fur = fecha(ap.fecha_ultima_regla);
      ant.push(['Gineco-obstétricos', `G${n('num_embarazos')} P${n('num_partos')} C${n('num_cesareas')} A${n('num_abortos')}${fur ? ` · FUR ${fur.split('-').reverse().join('/')}` : ''}${val(ap.metodo_anticonceptivo) ? ` · ${val(ap.metodo_anticonceptivo)}` : ''}`]);
    }
  }
  if (af) {
    const par = json<Record<string, string>>(af.parentescos, {});
    const fam = Object.entries(CONDICIONES_FAMILIARES).filter(([k]) => Number(af[k])).map(([k, l]) => `${l}${par?.[k] ? ` (${par[k]})` : ''}`);
    if (fam.length || val(af.otras)) ant.push(['Familiares', [fam.join(' · '), val(af.otras)].filter(Boolean).join('\n')]);
  }
  const noAplica = json<string[]>(hc.secciones_no_aplica, []);
  const sangre = val(hc.tipo_sangre);
  return {
    pacienteId: Number(pac.id),
    hcId: Number(hc.id),
    expediente: val(hc.numero_expediente),
    nombre: `${val(pac.nombre)} ${val(pac.apellido)}`.trim(),
    sexo,
    edadTxt: edadTxt(fn),
    fechaNacimiento: fn,
    documento: val(pac.cedula) || val(pac.pasaporte) || '—',
    telefono: val(pac.telefono) || '—',
    tipoSangre: sangre && sangre !== 'Desconocido' ? sangre : '—',
    aseguradora: [val(hc.seguro_medico), val(hc.numero_poliza)].filter(Boolean).join(' · ') || '—',
    ocupacion: val(hc.ocupacion) || '—',
    contacto: `${val(hc.contacto_nombre)}${val(hc.contacto_parentesco) ? ` (${val(hc.contacto_parentesco)})` : ''}${val(hc.contacto_telefono) ? ` · ${val(hc.contacto_telefono)}` : ''}`.trim() || '—',
    alergias: d.alergias.map((a) => ({ agente: val(a.agente) || val(a.nombre_alergia), severidad: val(a.severidad), reaccion: val(a.reaccion) })),
    niegaAlergias: Array.isArray(noAplica) && noAplica.includes('alergias'),
    condiciones: ap ? Object.entries(CONDICIONES_PERSONALES).filter(([k]) => Number(ap[k])).map(([, l]) => l) : [],
    antecedentes: ant,
    medicacion: d.meds.map(med),
    vacunas: d.vacunas.map((v) => ({ vacuna: val(v.nombre_vacuna), dosis: val(v.dosis), fecha: fecha(v.fecha_aplicacion), refuerzo: fecha(v.proximo_refuerzo) })),
    consultas: d.consultas.map((q) => consulta(q, d)),
  };
}

/** Los ids pedidos o, con el filtro de la lista, los primeros 100 que tienen HC (en el orden de la lista). */
async function idsPedidos(ids: number[], filtros: Record<string, unknown> | null): Promise<number[]> {
  if (ids.length || !filtros) return ids;
  const f = filtrosPacientesSchema.parse(filtros);
  const w = await where(f);
  const filas = await sel<{ id: number }>(`SELECT p.id ${FROM} ${w.sql} AND hc.id IS NOT NULL ORDER BY ${orden(f.orden)} LIMIT 100`, w.r);
  return filas.map((x) => Number(x.id));
}

export async function hcMasivo(yo: number, ids: number[], filtros: Record<string, unknown> | null, p: Peticion): Promise<RespuestaHcMasivo> {
  const lista = await idsPedidos(ids, filtros);
  const [{ datos, sinHc }, centro, u] = await Promise.all([leerHcs(lista), centroDoc(), uno<{ n: string }>('SELECT nombre_completo AS n FROM admin_users WHERE id = :yo', { yo })]);
  const expedientes = datos.map(expediente);
  if (expedientes.length) await registrarLog(yo, 'exportar_zip', 'historia_clinica', `Exportación masiva HC ZIP — ${expedientes.length} pacientes`, p);
  return {
    centro,
    usuario: u?.n || 'Sistema',
    expedientes,
    sinHc: sinHc.map((x) => ({ id: Number(x.id), nombre: `${val(x.nombre)} ${val(x.apellido)}`.trim() })),
  };
}
