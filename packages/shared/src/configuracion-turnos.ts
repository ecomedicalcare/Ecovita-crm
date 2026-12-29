/**
 * Mi empresa › Horarios › Pantalla de turnos (RONDA 12b/12c/44 de configuracion.php): Pantalla, Llamado y voz, Ticket de
 * turno y Conexión. Mismas claves tv_* de configuracion_clinica que lee la pantalla /tv y la Agenda.
 */
export const TEXTOS_TV = { tv_titulo: [60, 'Turnos'], tv_mensaje: [160, 'Le llamaremos por su nombre. Gracias por su paciencia.'],
  tv_voz_texto: [200, 'Turno {turno}. {nombre}. Favor pasar con {medico}.'], tv_ticket_mensaje: [160, 'Esté atento a la pantalla: le llamaremos por su número de turno.'],
  tv_ticket_pie: [80, 'Gracias por preferirnos'] } as const satisfies Record<string, readonly [number, string]>;
export const OPCIONES_TV = { tv_cabecera: ['logo', 'nombre', 'ambos'], tv_nombre_modo: ['nombre_apellido', 'completo', 'iniciales'] } as const;
export const NUMEROS_TV = { tv_refresco: [3, 60, 5], tv_voz_repetir: [1, 3, 2], tv_aviso_segundos: [5, 30, 10], tv_ticket_ancho: [58, 80, 80] } as const satisfies Record<string, readonly [number, number, number]>;
/** SEG-AG-005 (auditoría 29-dic-2026): el estudio es un dato clínico; por defecto la pantalla no lo muestra. */
export const BOOLS_TV = { tv_mostrar_estudio: false, tv_mostrar_medico: true, tv_mostrar_turno: true, tv_sonido: true, tv_voz: false, tv_fuera_horario: false,
  tv_ticket_auto: false, tv_ticket_logo: true, tv_ticket_nombre: true, tv_ticket_estudio: true, tv_ticket_medico: true } as const;

export type AjustesTurnos = Record<keyof typeof TEXTOS_TV, string> & { tv_cabecera: (typeof OPCIONES_TV.tv_cabecera)[number]; tv_nombre_modo: (typeof OPCIONES_TV.tv_nombre_modo)[number] }
  & Record<keyof typeof NUMEROS_TV, number> & Record<keyof typeof BOOLS_TV, boolean> & { tv_voz_velocidad: number };
export type ClaveTurnos = keyof AjustesTurnos;
export interface DatosTurnos {
  ajustes: AjustesTurnos;
  /** Logo de la pantalla: el de fondos oscuros de Mi empresa o, si falta, el principal (solo se muestra aquí). */
  logo: string | null;
  token: string | null;
  /** Puede cambiar los logos en Mi empresa › Identidad en documentos (permiso de la clínica). */
  puedeLogo: boolean;
  /** Encabezado del ticket con los datos de la clínica (papel de la Agenda). */
  papel: { clinica: string; rnc: string; direccion: string; telefono: string; logo: string | null };
  /** «Cerrado · abrimos …» para la opción Fuera de horario. */
  abre: string | null;
}
