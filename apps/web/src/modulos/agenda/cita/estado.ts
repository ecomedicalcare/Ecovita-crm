import { emparejarMapeos, type DetalleCita, type OpcionesAgenda } from '@ecovita/shared';

/** Formulario de la cita (nueva o editada). Una línea por estudio, con su médico, su costo y (si hace falta) su propio
 *  descuento; el descuento de la cita se aplica después, sobre la suma. */
export interface Linea {
  item_id: number | null;
  estudio: string;
  costo: string;
  medico_id: number | null;
  descuento_tipo: 'ninguno' | 'porcentaje' | 'monto';
  descuento_valor: string;
  /** fin-9a: lo que cubre la ARS de este estudio. */ cobertura: string;
}
export interface FormCita {
  paciente_id: number | null;
  nombre: string;
  apellido: string;
  telefono: string;
  email: string;
  cedula_pasaporte: string;
  direccion: string;
  fecha_nacimiento: string;
  sexo: string;
  nacionalidad: string;
  fecha: string;
  hora: string;
  medico_id: number | null;
  estudios: Linea[];
  descuento_tipo: 'ninguno' | 'porcentaje' | 'monto';
  descuento_valor: string;
  descuento_motivo: string;
  notas: string;
  urgente: boolean;
  confirmar: boolean;
  lista_espera: boolean;
  duracion_manual: string;
  /** Solo al crear: confirmación al paciente por correo / WhatsApp. */
  enviar_email: boolean;
  enviar_whatsapp: boolean;
  /** doc-5b · Al editar: el día y la hora con que se abrió, y si se avisa al paciente cuando cambian (marcado de entrada). */
  inicio_original: string;
  avisar_cambio: boolean;
  /** fin-9a · Seguro (ARS) */ ars_id: number | null;
  ars_afiliado: string;
  ars_autorizacion: string;
  /** fin-9e */ ars_plan: string;
}
export const lineaVacia = (): Linea => ({
  item_id: null,
  estudio: '',
  costo: '',
  medico_id: null,
  descuento_tipo: 'ninguno',
  descuento_valor: '',
  cobertura: '',
});
const aplica = (s: number, tipo: string, v: number) =>
  Math.round(
    (tipo === 'porcentaje' ? s * (1 - Math.min(100, v) / 100) : tipo === 'monto' ? Math.max(0, s - v) : s) * 100,
  ) / 100;
/** Lo que cuesta un estudio con su descuento propio. */
export const neto = (e: Linea) => aplica(Number(e.costo) || 0, e.descuento_tipo, Number(e.descuento_valor) || 0);
export const formVacio = (o: Partial<FormCita> = {}): FormCita => ({
  paciente_id: null,
  nombre: '',
  apellido: '',
  telefono: '',
  email: '',
  cedula_pasaporte: '',
  direccion: '',
  fecha_nacimiento: '',
  sexo: '',
  nacionalidad: '',
  fecha: '',
  hora: '',
  medico_id: null,
  estudios: [lineaVacia()],
  descuento_tipo: 'ninguno',
  descuento_valor: '',
  descuento_motivo: '',
  notas: '',
  urgente: false,
  confirmar: false,
  lista_espera: false,
  duracion_manual: '',
  enviar_email: true,
  enviar_whatsapp: false,
  inicio_original: '',
  avisar_cambio: true,
  ars_id: null,
  ars_afiliado: '',
  ars_autorizacion: '',
  ars_plan: '',
  ...o,
});
/** Separa «Nombre Apellido1 Apellido2» como el CRM (agSepararNombre): 3 palabras = 1 nombre + 2 apellidos; 4+ = 2 + resto. */
export function separar(completo: string): [string, string] {
  const p = completo.trim().split(/\s+/).filter(Boolean);
  if (p.length <= 1) return [p[0] ?? '', ''];
  if (p.length === 2) return [p[0]!, p[1]!];
  if (p.length === 3) return [p[0]!, `${p[1]} ${p[2]}`];
  return [`${p[0]} ${p[1]}`, p.slice(2).join(' ')];
}
export function formDe(d: DetalleCita): FormCita {
  const c = d.cita;
  const [n, a] = separar(c.nombre);
  return formVacio({
    paciente_id: c.paciente_id,
    nombre: n,
    apellido: a,
    telefono: c.telefono ?? '',
    email: c.email ?? '',
    cedula_pasaporte: c.cedula_pasaporte ?? '',
    direccion: c.direccion ?? '',
    fecha_nacimiento: c.fecha_nacimiento ?? '',
    sexo: c.sexo ?? '',
    nacionalidad: c.nacionalidad ?? '',
    fecha: c.fecha.slice(0, 10),
    hora: c.hora ?? '',
    inicio_original: `${c.fecha.slice(0, 10)} ${(c.hora ?? '').slice(0, 5)}`,
    medico_id: c.medico_id,
    estudios: c.estudios.length
      ? c.estudios.map((e) => ({
          item_id: e.item_id,
          estudio: e.estudio,
          costo: String(e.costo_bruto ?? e.costo ?? ''),
          medico_id: e.medico_id === c.medico_id ? null : e.medico_id,
          descuento_tipo: e.descuento_tipo ?? 'ninguno',
          descuento_valor: e.descuento_valor ? String(e.descuento_valor) : '',
          cobertura: e.cobertura ? String(e.cobertura) : '',
        }))
      : [{ ...lineaVacia(), item_id: c.item_id, estudio: c.estudio ?? '', costo: String(c.costo_original ?? '') }],
    descuento_tipo: (['porcentaje', 'monto'].includes(String(c.descuento_tipo))
      ? c.descuento_tipo
      : 'ninguno') as FormCita['descuento_tipo'],
    descuento_valor: c.descuento_valor ? String(c.descuento_valor) : '',
    descuento_motivo: c.descuento_motivo ?? '',
    notas: c.notas ?? '',
    urgente: c.urgente,
    duracion_manual: c.duracion_manual ? String(c.duracion_manual) : '',
    ars_id: c.ars_id,
    ars_afiliado: c.ars_afiliado ?? '',
    ars_autorizacion: c.ars_autorizacion ?? '',
    ars_plan: c.ars_plan ?? '',
  });
}
export const subtotal = (f: FormCita) => f.estudios.reduce((a, e) => a + neto(e), 0);
export const total = (f: FormCita) => aplica(subtotal(f), f.descuento_tipo, Number(f.descuento_valor) || 0);
/** fin-9a: lo que cubre la ARS (solo con una ARS elegida) y lo que paga el paciente (lo que guarda el servidor como costo final). */
export const cobertura = (f: FormCita) =>
  f.ars_id
    ? Math.round(f.estudios.reduce((a, e) => a + Math.min(neto(e), Number(e.cobertura) || 0), 0) * 100) / 100
    : 0;
export const pagaPaciente = (f: FormCita) => Math.max(0, Math.round((total(f) - cobertura(f)) * 100) / 100);
/**
 * Duración estimada: el estudio más largo + los minutos extra por cada estudio adicional (como el servidor). map-6b: el
 * mapeo se hace en la misma sesión que su Doppler, así que su tiempo se suma al del Doppler y no cuenta aparte.
 */
export function duracion(
  f: FormCita,
  catalogo: OpcionesAgenda['estudios'],
  global: number,
  extra: number,
) {
  const filas = f.estudios.filter((e) => e.estudio.trim()).map((e) => catalogo.find((x) => x.id === e.item_id));
  const ds = filas.map((x) => x?.duracion_minutos || global);
  const vasc = filas.flatMap((x, i) => (x?.vascular ? [{ id: i, ...x.vascular }] : []));
  for (const p of emparejarMapeos(vasc).pares) { ds[p.doppler]! += ds[p.mapeo]!; ds[p.mapeo] = 0; }
  const cuentan = ds.filter((d) => d > 0);
  const base = cuentan.length ? Math.max(...cuentan) + extra * (cuentan.length - 1) : global;
  const m = Number(f.duracion_manual);
  return m >= 5 && m <= 480 ? m : base;
}
/** doc-5b: al editar, ¿se cambió el día o la hora? (entonces se ofrece avisar al paciente). */
export const cambioDeHora = (f: FormCita) => !!f.inicio_original && `${f.fecha} ${f.hora.slice(0, 5)}` !== f.inicio_original;
export type Poner = <K extends keyof FormCita>(k: K, v: FormCita[K]) => void;

/** Error de un campo con la regla de shared (citaSchema): lo da `useErrores().para` del modal (M3, FRM-001). */
export type ErrorCampo = (k: string) => { error: string | null; onSalir: () => void; onCambio: () => void };
