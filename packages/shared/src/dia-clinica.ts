/**
 * El día en la clínica (Carlos, 1-ene-2027: «En vivo» y el Panel TV no daban datos útiles al equipo administrativo). Cómo avanza
 * el día en la clínica: citas por estado (con la sala de espera), cuánto esperan los pacientes y las citas de cada hora.
 * Sin nombres ni montos: lo enseñan «En vivo» y la TV de la sala.
 */
export interface EstadosDia {
  /** Agendadas que aún no llegan (pendientes y confirmadas sin llegada). */
  por_llegar: number;
  en_sala: number;
  en_atencion: number;
  completada: number;
  no_show: number;
  cancelada: number;
}

export interface DiaClinica {
  /** Citas de hoy sin contar las canceladas. */
  total: number;
  estados: EstadosDia;
  espera: {
    /** Minutos que llevan en sala, en promedio, los que esperan ahora (null si nadie espera). */
    ahora_min: number | null;
    /** La espera más larga de ahora, en minutos. */
    maxima_min: number | null;
    /** Cuántos llevan más de 30 minutos en sala. */
    mas_30: number;
    /** Minutos de la llegada a la atención, en promedio, de los que ya pasaron hoy. */
    promedio_min: number | null;
  };
  /** Citas de cada hora de hoy (sin canceladas) y cuántas ya se atendieron. */
  horas: { h: number; citas: number; atendidas: number }[];
  /** Citas del mismo día de la semana pasada (sin canceladas): la comparación justa. */
  semana_pasada: number;
}

/** Parte de un total en porcentaje entero (0 si no hay total). */
export const porciento = (parte: number, total: number) => (total > 0 ? Math.round((parte / total) * 100) : 0);

/** Cambio en % de `hoy` frente a `antes` (null si antes no hubo nada con qué comparar). */
export const cambioPct = (hoy: number, antes: number) => (antes > 0 ? Math.round(((hoy - antes) / antes) * 100) : null);
