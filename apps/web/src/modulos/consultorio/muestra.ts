import type { Tono } from '@/components/ecognia/tonos';
import { formVacio, type FormConsulta } from '../historia/consulta/estado';

/** con-1 (maqueta para aprobar, docs/plan-consultorio.md §6): personas y datos FICTICIOS. Se borra cuando con-2 y con-3 usen la API. */
export type PestanaBandeja = 'atender' | 'consulta' | 'seguimiento' | 'finalizadas';
export interface FilaBandeja {
  id: number; paciente: string; datos: string; motivo: string; tipo: string;
  hora: string; nota: string; estado: string; tono: Tono; alergia?: string; sinPagar?: boolean;
}

export const FILAS: Record<PestanaBandeja, FilaBandeja[]> = {
  atender: [
    { id: 1, paciente: 'Marina Peralta Lugo', datos: '54 años · F · HC-000231', motivo: 'Dolor de cabeza y presión alta', tipo: 'Consulta', hora: '9:00 a. m.', nota: 'Espera 24 min', estado: 'En sala', tono: 'ok', alergia: 'Penicilina y mariscos' },
    { id: 2, paciente: 'Rafael Antonio Ureña', datos: '61 años · M · HC-000187', motivo: 'Control de diabetes', tipo: 'Control', hora: '9:30 a. m.', nota: 'Espera 11 min', estado: 'En sala', tono: 'ok', sinPagar: true },
    { id: 3, paciente: 'Yokasta Medina Báez', datos: '29 años · F · Sin historia', motivo: 'Primera consulta', tipo: 'Primera vez', hora: '10:00 a. m.', nota: 'Llega en 18 min', estado: 'Confirmada', tono: 'info' },
    { id: 4, paciente: 'Luis Manuel Tavárez', datos: '43 años · M · HC-000305', motivo: 'Lectura de resultados', tipo: 'Resultados', hora: '10:30 a. m.', nota: 'Llega en 48 min', estado: 'Confirmada', tono: 'info' },
  ],
  consulta: [
    { id: 5, paciente: 'Carmen Rosa Jiménez', datos: '37 años · F · HC-000122', motivo: 'Dolor lumbar', tipo: 'Consulta', hora: '8:30 a. m.', nota: 'Guardada 8:52 a. m.', estado: 'Falta diagnóstico', tono: 'aviso' },
    { id: 6, paciente: 'Pedro Julio Almonte', datos: '70 años · M · HC-000098', motivo: 'Tos de dos semanas', tipo: 'Consulta', hora: 'Ayer', nota: 'Guardada 5:10 p. m.', estado: 'Lista para finalizar', tono: 'info', alergia: 'Aspirina' },
  ],
  seguimiento: [
    { id: 7, paciente: 'Altagracia Núñez', datos: '66 años · F · 809-555-0142', motivo: 'Hipertensión esencial', tipo: 'Control', hora: '18 dic', nota: 'Vencido hace 6 días', estado: 'Vencido', tono: 'peligro' },
    { id: 8, paciente: 'Víctor Hugo Santana', datos: '51 años · M · 829-555-0177', motivo: 'Diabetes tipo 2', tipo: 'Control', hora: '28 dic', nota: 'En 4 días', estado: 'Próximo', tono: 'info' },
  ],
  finalizadas: [
    { id: 9, paciente: 'Dulce María Féliz', datos: '45 años · F · HC-000266', motivo: 'Migraña', tipo: 'Consulta', hora: '8:00 a. m.', nota: 'Duró 22 min', estado: 'Finalizada', tono: 'ok' },
  ],
};

export const PACIENTE = {
  nombre: 'Marina Peralta Lugo', datos: '54 años · Femenino · HC-000231', cita: 'Cita de las 9:00 a. m.', sangre: 'O+',
  alergias: [{ agente: 'Penicilina', detalle: 'Severa · urticaria y dificultad para respirar' }, { agente: 'Mariscos', detalle: 'Leve · picazón' }],
  cronicas: ['Hipertensión arterial (2019)', 'Prediabetes (2024)'],
  medicacion: [{ nombre: 'Losartán 50 mg', dosis: '1 tableta', uso: 'cada 12 horas' }, { nombre: 'Metformina 500 mg', dosis: '1 tableta', uso: 'con la cena' }],
  antecedentes: ['Cesárea (1998)', 'Madre con diabetes', 'No fuma'],
  nota: 'Prefiere que la llamen después de las 5:00\u00a0p.\u00a0m.',
};
/** Lo que hoy ofrece Historia clínica en un toque: diagnósticos previos y atajos del próximo control. */
export const DX_PREVIOS = [{ cie: 'I10', dx: 'Hipertensión esencial (primaria)' }, { cie: 'R73.0', dx: 'Prediabetes' }];
export const CONTROLES = [['2026-12-31', '1 semana'], ['2027-01-07', '2 semanas'], ['2027-01-23', '1 mes'], ['2027-03-24', '3 meses'], ['2027-06-22', '6 meses']] as const;
export const PREVIAS = [
  { fecha: '12 sep 2026', titulo: 'Control de hipertensión', detalle: 'PA 148/92 · se subió Losartán a cada 12 horas' },
  { fecha: '3 jun 2026', titulo: 'Infección respiratoria', detalle: 'Acetaminofén por 5 días' },
  { fecha: '20 feb 2026', titulo: 'Chequeo preventivo', detalle: 'Glucosa 112 mg/dL · dieta y ejercicio' },
];
export const ESTUDIOS = [
  { fecha: '14 sep 2026', titulo: 'Sonografía renal', detalle: 'Informe firmado · sin hallazgos' },
  { fecha: '13 sep 2026', titulo: 'Creatinina y electrolitos', detalle: 'Resultado recibido' },
];
/** Signos de la consulta anterior, para comparar al escribir los de hoy. */
export const ANTES: Record<string, number> = { presion_sistolica: 148, presion_diastolica: 92, frecuencia_cardiaca: 78, peso: 77.4, glucosa: 112 };

export const consultaMuestra = (): FormConsulta => {
  const f = formVacio({
    fecha: '2026-12-24T09:24', medico_id: '1', cita_id: '1', motivo: 'Dolor de cabeza desde hace tres días y la presión alta en casa.', te: '3 días',
    ea: 'Cefalea occipital, pulsátil, más fuerte en la mañana. Refiere que dejó el Losartán de la noche durante una semana.',
    rs: 'Niega visión borrosa, dolor de pecho y vómitos.', ex: 'Consciente y orientada, sin signos neurológicos de alarma.',
    cie: 'I10', dx: 'Hipertensión esencial (primaria)', tipoDx: 'definitivo', plan: 'Retomar el Losartán cada 12 horas. Control de presión en casa dos veces al día.',
    ind: 'Dieta baja en sal. Acudir a emergencia si hay dolor de pecho o visión borrosa.', prox: '2027-01-07',
    meds: [{ medicamento: 'Losartán 50 mg', dosis: '1 tableta', via: 'oral', frecuencia: 'Cada 12 horas', duracion: '30 días', indicaciones: '' }],
  });
  return { ...f, sv: { ...f.sv, presion_sistolica: '156', presion_diastolica: '96', frecuencia_cardiaca: '82', frecuencia_resp: '16', temperatura: '36.6', saturacion_o2: '98', peso: '78.2', talla: '162' } };
};
