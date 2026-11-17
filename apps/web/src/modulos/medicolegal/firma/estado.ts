import { useState } from 'react';
import type { PrepFirmaDl } from '@ecovita/shared';

/** Lo que el personal va llenando (DlfPanel): quién firma, representante, médico, puntos, firma y testigo; el papel lo refleja. */
export interface Rep { nombre: string; par: string; ced: string }
export interface Tes { nombre: string; ced: string; firma: string }
export function useFirma(d: PrepFirmaDl) {
  const [tipo, setTipo] = useState<'paciente' | 'representante'>(d.rep_def ? 'representante' : 'paciente');
  const [rep, setRep] = useState<Rep>({ nombre: '', par: '', ced: '' });
  const [medicoId, setMedicoId] = useState(d.medico?.id ? String(d.medico.id) : '');
  const [puntos, setPuntos] = useState<string[]>([]);
  const [nombre, setNombre] = useState(d.paciente.nombre);
  const [firmaPac, setFirmaPac] = useState('');
  const [tes, setTes] = useState<Tes>({ nombre: '', ced: '', firma: '' });
  const medico = d.medicos.find((m) => String(m.id) === medicoId) ?? null;
  const esRep = tipo === 'representante';
  /** Cada paso se marca solo cuando queda completo; la barra cuenta los obligatorios. */
  const pasos: Record<string, { ok: boolean; req: boolean; vacio?: boolean }> = {};
  pasos.medico = { ok: !!medicoId, req: d.opc.medico_req };
  pasos.quien = { ok: !esRep || (!!rep.nombre.trim() && !!rep.par.trim() && (!d.opc.rep_cedula_req || !!rep.ced.trim())), req: true };
  if (d.plantilla.puntos.length) pasos.puntos = { ok: puntos.length >= d.plantilla.puntos.length, req: true };
  pasos.firma = { ok: !!firmaPac && !!nombre.trim(), req: true };
  if (d.opc.testigo !== 'oculto') { const c = !!tes.nombre.trim() && !!tes.firma; pasos.testigo = { ok: d.opc.testigo === 'obligatorio' ? c : !tes.nombre.trim() || c, req: d.opc.testigo === 'obligatorio', vacio: !tes.nombre.trim() }; }
  const req = Object.values(pasos).filter((x) => x.req), hechos = req.filter((x) => x.ok).length;
  return { tipo, setTipo, rep, setRep, medicoId, setMedicoId, medico, puntos, setPuntos, nombre, setNombre, firmaPac, setFirmaPac, tes, setTes, esRep, pasos,
    hechos, total: req.length, todo: hechos >= req.length };
}
export type EstadoFirma = ReturnType<typeof useFirma>;
