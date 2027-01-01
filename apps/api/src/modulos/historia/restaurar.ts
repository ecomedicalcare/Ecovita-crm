import { tx, uno } from '@/lib/pg';
import { volverDeLaPapelera } from '@/lib/borrado';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { tocar, yaAplica } from './escribir';

/**
 * Devolver al expediente lo que está en la papelera (pap-2, Papelera general). Alergias y vacunas usan además `quitar`, el
 * «Deshacer» del módulo. Sin revisar permisos: los revisa quien llama.
 */
const PARTES = {
  consulta: ['hc_consultas', 'Consulta', 'x.historia_clinica_id'], historia: ['historias_clinicas', 'Historia clínica', 'x.id'],
  alergia: ['hc_alergias', 'Alergia', 'x.historia_clinica_id'], vacuna: ['hc_vacunas', 'Vacuna', 'x.historia_clinica_id'],
  antecedente_personal: ['hc_antecedentes_personales', 'Antecedentes personales', 'x.historia_clinica_id'],
  antecedente_familiar: ['hc_antecedentes_familiares', 'Antecedentes familiares', 'x.historia_clinica_id'],
  adenda: ['hc_adendas', 'Adenda', '(SELECT k.historia_clinica_id FROM clinico.hc_consultas k WHERE k.id = x.consulta_id)'],
} as const;
export type ParteExpediente = keyof typeof PARTES;
const SECCION = { alergia: 'alergias', vacuna: 'vacunas' } as const;

export async function devolverAlExpediente(uid: number, parte: ParteExpediente, id: number, p: Peticion): Promise<boolean> {
  const [tabla, nombre, historia] = PARTES[parte];
  const h = await tx(async (c) => {
    const x = await uno<{ hid: number | null }>(`SELECT (${historia})::int AS hid FROM clinico.${tabla} x WHERE x.id = :id AND x.deleted_at IS NOT NULL FOR UPDATE OF x`, { id }, c);
    if (!x) return null;
    await volverDeLaPapelera(`clinico.${tabla}`, id, c);
    if (x.hid) await tocar(x.hid, uid, c);
    // Si mientras tanto se marcó «Niega alergias» (o «sin vacunas»), deja de ser cierto: el expediente no se contradice
    if (x.hid && parte in SECCION) await yaAplica(x.hid, SECCION[parte as keyof typeof SECCION], c);
    return x;
  });
  if (!h) return false;
  await registrarLog(uid, `${parte}_restaurar`, 'historia_clinica', `${nombre} #${id} de vuelta de la papelera`, p, { referencia: h.hid ?? id });
  return true;
}
