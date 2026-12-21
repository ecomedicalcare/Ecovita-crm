import { MODALIDAD_PACS, type DatosCampo, type EstudioPacs } from '@ecovita/shared';
import { fecha } from '@/kit';
import { nombrePac } from '../comun/piezas';

/** inf-2: los datos del estudio con que se llenan solos los campos «dato» de la hoja (edad, lado, fecha…). */
const LADO = { derecho: 'derecho', izquierdo: 'izquierdo', bilateral: 'bilateral' } as const;
export function datosEstudio(e: EstudioPacs): DatosCampo {
  const p = e.paciente;
  return {
    paciente: nombrePac(p), edad: p.edad != null ? `${p.edad} años` : undefined,
    sexo: p.sexo === 'F' ? 'femenino' : p.sexo === 'M' ? 'masculino' : undefined,
    lado: e.lado ? LADO[e.lado] : undefined, fecha: fecha(e.realizado ?? e.solicitado), indicacion: e.indicacion || undefined,
    solicitante: e.solicitante || undefined, estudio: e.tipo || undefined, modalidad: (MODALIDAD_PACS[e.modalidad] ?? MODALIDAD_PACS.OTR).l,
  };
}
