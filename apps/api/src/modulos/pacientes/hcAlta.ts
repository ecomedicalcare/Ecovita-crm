import type { DatosFormPaciente } from '@ecovita/shared';
import { tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { siguienteExpediente } from '../historia/comun';
import { registrarLog } from '../perfil/registro';

/**
 * Datos clínicos generales al registrar (pedido de Carlos, 21-nov-2026: lo que trae la cédula llena todo el formulario).
 * Tipo de sangre, estado civil, ocupación, seguro y póliza viven en la historia clínica: si al registrar se llenó alguno
 * (el estado civil solo no cuenta: siempre trae un valor) y quien registra puede crear historias clínicas, se crea su
 * expediente con esos datos, con los mismos candados que «Crear historia clínica». Nunca rompe el alta.
 */
const nulo = (v: string) => (v.trim() === '' ? null : v.trim());

export async function hcAlRegistrar(yo: number, pacienteId: number, d: DatosFormPaciente, puede: boolean, p: Peticion): Promise<string | null> {
  const hay = d.tipoSangre !== 'Desconocido' || !!d.ocupacion.trim() || !!d.seguroMedico.trim() || !!d.numeroPoliza.trim();
  if (!hay || !puede) return null;
  try {
    const num = await tx(async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(4101, $1::int)', [pacienteId]);
      if (await uno('SELECT 1 FROM clinico.historias_clinicas WHERE paciente_id = :id AND deleted_at IS NULL', { id: pacienteId }, c)) return null;
      await c.query('SELECT pg_advisory_xact_lock(4102, 0)');
      const n = await siguienteExpediente(c);
      await uno(`INSERT INTO clinico.historias_clinicas (paciente_id, numero_expediente, tipo_sangre, estado_civil, ocupacion, seguro_medico, numero_poliza, creado_por, creado_en)
        VALUES (:id, :n, :ts, :ec, :oc, :sm, :np, :yo, now()) RETURNING id`,
      { id: pacienteId, n, ts: d.tipoSangre, ec: nulo(d.estadoCivil), oc: nulo(d.ocupacion), sm: nulo(d.seguroMedico), np: nulo(d.numeroPoliza), yo }, c);
      return n;
    });
    if (num) await registrarLog(yo, 'crear', 'historia_clinica', `Historia clínica ${num} creada al registrar el paciente id=${pacienteId} (datos clínicos generales)`, p, { referencia: pacienteId });
    return num;
  } catch (e) {
    console.error('[pacientes] historia clínica al registrar', (e as Error).message);
    return null;
  }
}
