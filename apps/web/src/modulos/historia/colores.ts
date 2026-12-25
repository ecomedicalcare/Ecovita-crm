/**
 * Colores propios de Historia clínica (Parte B, M1, 25-dic-2026): cada pieza clínica tiene el suyo en todo el expediente
 * (medicación en rosa, vacunas en turquesa, condiciones crónicas en violeta…) y las series de las gráficas. Van aquí, y no
 * sueltos en cada pantalla, para que el mismo dato se pinte igual en la lista, la cabecera, las pestañas y la consulta.
 * Lo que depende del tema (acento, texto) no va aquí: sale de usePaleta() y de los tokens.
 */
/** Medicación (gota, alertas, línea de tiempo). */
export const ROSA = '#db2777';
/** Condiciones crónicas, IMC y documentos médico-legales. */
export const VIOLETA = '#7c3aed';
/** Vacunas, peso y certificados. */
export const TURQUESA = '#0d9488';
/** «Niega alergias», diagnóstico definitivo. */
export const VERDE = '#059669';
/** Alergias no registradas. */
export const AMBAR = '#b45309';
/** Diagnóstico presuntivo. */
export const NARANJA = '#d97706';
/** Presión sistólica y alerta de alergia al recetar. */
export const ROJO = '#dc2626';
/** Franja de la fila con un valor fuera de rango o un control vencido. */
export const ROJO_CLARO = '#ef4444';
/** Presión diastólica. */
export const NARANJA_CLARO = '#f97316';
/** Medicamento finalizado. */
export const GRIS = '#64748b';
/** Series de Pulso clínico. */
export const AZUL = '#2563eb';
export const INDIGO = '#6366f1';
/** Documentos del paciente: estudios de PACS, citas, notas de evolución y evaluaciones. */
export const INDIGO_OSCURO = '#4f46e5';
export const AZUL_AGENDA = '#0073e6';
export const CIAN = '#0891b2';
export const NARANJA_OSCURO = '#ea580c';
