import { z } from 'zod';
import type { ModalidadPacs } from './catalogo.js';

/**
 * pacs-d1 · el puente PACS de la clínica (docs/plan-pacs-equipos.md, aprobado por Carlos el 22-dic-2026).
 * El puente (Orthanc) recibe el DICOM del equipo, lo convierte a imagen (N1) y lo manda a Ecognia con estos datos.
 * Ecognia une la imagen al estudio SOLO si coinciden el número de estudio (AccessionNumber) Y el ID del paciente
 * (D2: el ID de Ecognia). Lo demás va a la bandeja «Imágenes sin asignar»: nada se pega por adivinanza (P0).
 */

/** Modalidad DICOM (0008,0060) que el equipo espera en la lista de trabajo, por modalidad de Ecognia. */
export const MODALIDAD_DICOM: Record<ModalidadPacs, string> = { ECO: 'US', RX: 'DX', TAC: 'CT', RMN: 'MR', OTR: 'OT' };

/** UID DICOM: solo dígitos y puntos, hasta 64 caracteres. */
const uid = z.string().trim().regex(/^[0-9]+(\.[0-9]+)*$/, 'UID DICOM no válido.').max(64);
const corto = (n: number) => z.string().trim().max(n).optional().default('');
const entero = z.coerce.number().int().min(0).max(1_000_000).optional().nullable();

/** Lo que el puente manda junto a cada imagen (campo `datos` del formulario). */
export const datosDicomSchema = z.object({
  sop_uid: uid,
  study_uid: uid.optional().nullable(),
  series_uid: uid.optional().nullable(),
  numero_serie: entero,
  numero_instancia: entero,
  accession: corto(64),
  paciente_id: corto(64),
  paciente_nombre: corto(200),
  fecha_nacimiento: corto(8),
  sexo: corto(16),
  modalidad: corto(16),
  estacion_ae: corto(16),
  fecha_estudio: corto(8),
  es_cine: z.boolean().optional().default(false),
});
export type DatosDicom = z.infer<typeof datosDicomSchema>;

/** Latido del puente: versión, cuántos estudios tiene en cola y los errores desde el último aviso. */
export const estadoPuenteSchema = z.object({
  version: corto(40),
  cola: z.coerce.number().int().min(0).max(1_000_000).optional().default(0),
  errores: z.array(z.string().trim().max(500)).max(20).optional().default([]),
  /** pacs-d6b: originales que esperan subir a la nube y los que ya subieron desde el último latido. */
  cola_nube: z.coerce.number().int().min(0).max(1_000_000).optional().default(0),
  en_nube: z.array(z.object({ sop: uid, study: uid })).max(1000).optional().default([]),
});
export type EstadoPuente = z.infer<typeof estadoPuenteSchema>;

export const MOTIVOS_SIN_ASIGNAR = ['sin_numero', 'estudio_no_existe', 'sin_paciente', 'paciente_distinto', 'cancelado', 'firmado', 'equipo_desconocido'] as const;
export type MotivoSinAsignar = (typeof MOTIVOS_SIN_ASIGNAR)[number];
/** Por qué la imagen quedó en la bandeja, dicho para quien la concilia. */
export const MOTIVO_SIN_ASIGNAR: Record<MotivoSinAsignar, string> = {
  sin_numero: 'El equipo no mandó el número del estudio',
  estudio_no_existe: 'No hay ningún estudio con ese número',
  sin_paciente: 'El equipo no mandó el ID del paciente',
  paciente_distinto: 'El ID del paciente no coincide con el del estudio',
  cancelado: 'El estudio está cancelado',
  firmado: 'El informe del estudio ya está firmado',
  equipo_desconocido: 'El equipo no está dado de alta en Configuración › PACS',
};

/** El estudio que se encontró por el número (null si no hay). */
export interface EstudioUnion { id: number; paciente_id: number | null; estado: string; firmado: boolean }
export type Union = { unir: true } | { unir: false; motivo: MotivoSinAsignar };

/** El ID del paciente que va al equipo (D2): el ID de Ecognia, como texto. */
export const idPacienteDicom = (pacienteId: number) => String(pacienteId);
/** El número de estudio como lo compara Ecognia: sin espacios y en mayúsculas (los equipos a veces lo cambian). */
export const numeroDicom = (v: string) => v.trim().toUpperCase();
/** Compara el ID que trae el equipo con el del estudio; acepta ceros a la izquierda que agregan algunos equipos. */
export const mismoPaciente = (delEquipo: string, pacienteId: number) => {
  const t = delEquipo.trim();
  return /^\d+$/.test(t) && Number(t) === pacienteId;
};

/**
 * La regla de unión (P0). Orden de las comprobaciones: equipo dado de alta, número de estudio, que el estudio exista,
 * ID del paciente, que no esté cancelado y que su informe no esté firmado (lo firmado no cambia: pacs-m1, PAC-2).
 */
export function decidirUnion(d: Pick<DatosDicom, 'accession' | 'paciente_id'>, equipoConocido: boolean, e: EstudioUnion | null): Union {
  if (!equipoConocido) return { unir: false, motivo: 'equipo_desconocido' };
  if (!numeroDicom(d.accession)) return { unir: false, motivo: 'sin_numero' };
  if (!e) return { unir: false, motivo: 'estudio_no_existe' };
  if (!d.paciente_id.trim()) return { unir: false, motivo: 'sin_paciente' };
  if (e.paciente_id == null || !mismoPaciente(d.paciente_id, e.paciente_id)) return { unir: false, motivo: 'paciente_distinto' };
  if (e.estado === 'cancelado') return { unir: false, motivo: 'cancelado' };
  if (e.firmado) return { unir: false, motivo: 'firmado' };
  return { unir: true };
}

/** Nombre del paciente en formato DICOM (PN): «APELLIDO^NOMBRE», en mayúsculas y sin tildes (muchos equipos no las leen). */
export function nombreDicom(nombre: string, apellido: string) {
  const limpio = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\^\\=]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
  return `${limpio(apellido)}^${limpio(nombre)}`.slice(0, 64);
}
/** Fecha DICOM (DA): AAAAMMDD; vacía si no hay. */
export const fechaDicom = (iso: string | null | undefined) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).replace(/-/g, '') : '');
/** Sexo DICOM (0010,0040): M, F u O. */
export const sexoDicom = (s: string | null | undefined) => (s === 'M' || s === 'F' ? s : 'O');

/** Un renglón de la lista de trabajo (MWL) que el puente pasa a Orthanc. */
export interface ItemListaTrabajo {
  accession: string;
  paciente_id: string;
  paciente_nombre: string;
  fecha_nacimiento: string;
  sexo: string;
  modalidad: string;
  procedimiento: string;
  ae_title: string;
  fecha: string;
  hora: string;
  urgente: boolean;
}

/** Lo que ve Configuración › PACS › Puente. */
export interface PuenteFila {
  id: number;
  nombre: string;
  estado: 'activo' | 'revocado';
  vence_el: string | null;
  ultima_conexion: string | null;
  version: string | null;
  cola: number | null;
  /** pacs-d6b: originales que esperan para subir al visor avanzado (0 si el visor no está instalado). */
  cola_nube: number | null;
  ultimo_error: string | null;
  creado_en: string;
}
export interface DatosPuentes { puentes: PuenteFila[]; sin_asignar: number; equipos: number }
/** Minutos sin latido para considerar el puente fuera de línea. */
export const PUENTE_MIN_FUERA = 5;

/** pacs-d2: un equipo de imágenes dado de alta (cualquier marca que hable DICOM). Lo identifica su AE Title. */
export interface EquipoPacs {
  id: number;
  nombre: string;
  modalidad: string;
  ae_title: string;
  ip: string | null;
  con_lista: boolean;
  activo: boolean;
  ultima_imagen: string | null;
}
/** Un AE Title que ya mandó imágenes al puente pero no está dado de alta (sus imágenes esperan en la bandeja). */
export interface AeSinAlta { ae_title: string; modalidad: string | null; imagenes: number; ultima: string }
export interface DatosEquipos { equipos: EquipoPacs[]; sin_alta: AeSinAlta[] }
/** AE Title DICOM: 1 a 16 caracteres, letras, números, espacio, guion, punto o guion bajo; sin barra invertida. */
export const AE_TITLE_RE = /^[A-Za-z0-9 ._-]{1,16}$/;

/** pacs-d3: un estudio del equipo en «Imágenes sin asignar» (sus imágenes agrupadas por StudyInstanceUID). */
export interface GrupoSinAsignar {
  clave: string;
  motivo: MotivoSinAsignar;
  accession: string | null;
  paciente_id_equipo: string | null;
  paciente_nombre: string | null;
  modalidad: string | null;
  estacion_ae: string | null;
  fecha_estudio: string | null;
  imagenes: number;
  miniaturas: number[];
  recibida_en: string;
  propuesto: { id: number; numero: string; paciente: string } | null;
}
export interface DatosSinAsignar { grupos: GrupoSinAsignar[]; total: number }

const MOD_DE_DICOM: Record<string, ModalidadPacs> = { US: 'ECO', DX: 'RX', CR: 'RX', CT: 'TAC', MR: 'RMN' };
/**
 * pacs-d3 (Carlos: «Solo si no hay Worklist»): el número de estudio que el técnico escribió en el ID del paciente.
 * Acepta el número completo (ECO-2026-000123) o solo sus dígitos (123 o 000123), que se completan con la modalidad
 * de la imagen y el año. Devuelve null si no parece un número de estudio (por ejemplo, una cédula de 11 dígitos).
 */
export function numeroDesdeIdEquipo(idEquipo: string, modalidadDicom: string, anio: string): string | null {
  const t = idEquipo.trim().toUpperCase();
  if (/^[A-Z]{2,4}-\d{4}-\d{1,6}$/.test(t)) { const [m, a, n] = t.split('-'); return `${m}-${a}-${n!.padStart(6, '0')}`; }
  const mod = MOD_DE_DICOM[modalidadDicom.trim().toUpperCase()];
  if (!mod || !/^\d{1,6}$/.test(t) || !Number(t)) return null;
  return `${mod}-${anio}-${t.padStart(6, '0')}`;
}

/**
 * pacs-d3d · salud del puente, para el aviso de la lista de PACS: el mini PC late cada minuto. Sin latido en 10 minutos
 * (encendido el día) se avisa; con estudios en cola y un error, «atascado»; y si hay imágenes en la bandeja, cuántas.
 */
export interface PuenteSalud {
  nombre: string; ultima_conexion: string | null; cola: number | null; ultimo_error: string | null;
  /** pacs-d6d: cola hacia el visor avanzado y última subida que llegó. */
  cola_nube?: number | null; ultima_subida_nube?: string | null;
}
export interface AlertaPuente { tipo: 'sin_senal' | 'atascado' | 'bandeja' | 'nube'; titulo: string; detalle: string }
/** Minutos sin que llegue ningún original a la nube, con cola, para avisar. */
export const NUBE_MIN_ATASCADA = 60;
const hace = (min: number) => (min < 60 ? `${min} min` : min < 2880 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} días`);
export function alertasPuente(puentes: PuenteSalud[], sinAsignar: number, ahora = Date.now()): AlertaPuente[] {
  const out: AlertaPuente[] = [];
  for (const p of puentes) {
    const t = p.ultima_conexion ? Date.parse(p.ultima_conexion) : NaN;
    if (!Number.isFinite(t)) continue; // todavía no se ha instalado
    const min = Math.floor((ahora - t) / 60_000);
    if (min >= 10) out.push({ tipo: 'sin_senal', titulo: `El puente «${p.nombre}» no responde desde hace ${hace(min)}`,
      detalle: 'Revisa que el mini PC esté encendido y con internet. Las imágenes esperan en el equipo y llegan solas cuando vuelve.' });
    else if ((p.cola ?? 0) > 0 && p.ultimo_error) out.push({ tipo: 'atascado', titulo: `El puente «${p.nombre}» tiene ${p.cola} ${p.cola === 1 ? 'imagen' : 'imágenes'} en espera`,
      detalle: `Último error: ${p.ultimo_error.slice(0, 200)}` });
    else if (nubeAtascada(p, ahora)) out.push({ tipo: 'nube',
      titulo: `${p.cola_nube} ${p.cola_nube === 1 ? 'original espera' : 'originales esperan'} para subir al visor avanzado`,
      detalle: `Puente «${p.nombre}». Los estudios ya están en Ecognia; solo el visor avanzado los espera. Revisa el internet de la clínica o el servidor del visor.` });
  }
  if (sinAsignar > 0) out.push({ tipo: 'bandeja', titulo: sinAsignar === 1 ? 'Hay 1 imagen del equipo sin asignar' : `Hay ${sinAsignar} imágenes del equipo sin asignar`,
    detalle: 'No se pudieron unir solas a un estudio: revísalas y asígnalas.' });
  return out;
}

/** pacs-d6d: hay cola hacia la nube y no llega nada desde hace una hora (o nunca llegó). */
function nubeAtascada(p: PuenteSalud, ahora: number): boolean {
  if (!p.cola_nube || p.cola_nube <= 0) return false;
  const t = p.ultima_subida_nube ? Date.parse(p.ultima_subida_nube) : NaN;
  return !Number.isFinite(t) || ahora - t >= NUBE_MIN_ATASCADA * 60_000;
}
