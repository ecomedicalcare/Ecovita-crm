import { z } from 'zod';

/**
 * res-6 (docs/propuesta-reserva-v2.md, Carlos 14-dic-2026, R2–R6 y R11): lo que manda la página /reservar de Ecognia
 * (`v: 2`). Pide para quién es la cita, nombres y apellidos, fecha de nacimiento, sexo, documento con su tipo, teléfono
 * con WhatsApp, correo (opcional si tiene WhatsApp), seguro opcional y el consentimiento del aviso de privacidad
 * (Ley 172-13). El formulario libre de la página web de la clínica sigue con `ReservaWebSchema` (no lleva estos campos).
 * Las MISMAS reglas en el navegador y en la API. Mensajes de usted (marca §8).
 */
export const MENSAJES_RESERVA_V2 = {
  nombres: 'Escriba los nombres (al menos 2 letras).',
  apellidos: 'Escriba los apellidos (al menos 2 letras).',
  nacimiento: 'Escriba una fecha de nacimiento válida (día, mes y año).',
  sexo: 'Elija el sexo.',
  cedula: 'La cédula tiene 11 dígitos. Ejemplo: 001-1234567-8.',
  pasaporte: 'El pasaporte tiene de 5 a 20 letras o números.',
  documento: 'Escriba el número del documento.',
  telefono: 'Escriba un teléfono de 10 dígitos. Ejemplo: (809) 555-0100.',
  email: 'Escriba un correo válido, por ejemplo nombre@correo.com.',
  emailSinWhatsapp: 'Sin WhatsApp necesitamos un correo para enviarle la cita.',
  ars: 'Elija su ARS.',
  porNombre: 'Escriba su nombre y apellido (de quien reserva).',
  parentesco: 'Elija su parentesco con el paciente.',
  privacidad: 'Para reservar debe aceptar el aviso de privacidad.',
} as const;

export const PARENTESCOS_RESERVA = [
  'Madre',
  'Padre',
  'Hijo o hija',
  'Pareja',
  'Tutor legal',
  'Otro familiar',
  'Otro',
] as const;

const digitos = (v: unknown) => String(v ?? '').replace(/\D/g, '');
const texto = (max: number) =>
  z.preprocess(
    (v) =>
      String(v ?? '')
        .replace(/<[^>]*>/g, '')
        .trim(),
    z.string().max(max),
  );
const si = z.preprocess((v) => v === true || v === 'true' || v === '1' || v === 1, z.boolean());

/** AAAA-MM-DD de una fecha real, no futura y de hasta 120 años atrás. */
export function nacimientoValido(v: string, hoy = new Date()): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return false;
  const [a, me, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const f = new Date(Date.UTC(a, me - 1, d));
  if (f.getUTCFullYear() !== a || f.getUTCMonth() !== me - 1 || f.getUTCDate() !== d) return false;
  const h = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return f.getTime() <= h && a >= hoy.getFullYear() - 120;
}

/** Cédula dominicana con guiones (000-0000000-0) a partir de lo que se escriba. */
export function mascaraCedula(v: string): string {
  const d = digitos(v).slice(0, 11);
  return [d.slice(0, 3), d.slice(3, 10), d.slice(10)].filter(Boolean).join('-');
}

/** Teléfono de RD como (809) 555-0100 a partir de lo que se escriba (hasta 10 dígitos). */
export function formatoTelefono(v: string): string {
  // Los números de RD nunca empiezan por 1: un 1 delante es el código del país (también al teclear dígito a dígito)
  const d = digitos(v).replace(/^1/, '').slice(0, 10);
  if (d.length <= 3) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

export const ReservaV2Schema = z
  .object({
    v: z.preprocess((v) => Number(v), z.literal(2)),
    para: z.enum(['mi', 'otro']),
    nombres: texto(60).pipe(z.string().min(2, MENSAJES_RESERVA_V2.nombres)),
    apellidos: texto(60).pipe(z.string().min(2, MENSAJES_RESERVA_V2.apellidos)),
    nacimiento: texto(10).pipe(z.string().refine((v) => nacimientoValido(v), MENSAJES_RESERVA_V2.nacimiento)),
    sexo: z.enum(['F', 'M'], { message: MENSAJES_RESERVA_V2.sexo }),
    documento_tipo: z.enum(['cedula', 'pasaporte']),
    documento: texto(20),
    telefono: z.preprocess(
      (v) => digitos(v).replace(/^1(?=\d{10}$)/, ''),
      z.string().regex(/^\d{10}$/, MENSAJES_RESERVA_V2.telefono),
    ),
    whatsapp: si,
    email: texto(150).pipe(
      z.string().refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), MENSAJES_RESERVA_V2.email),
    ),
    seguro: si,
    ars_id: z.preprocess((v) => Number(v) || 0, z.number().int().min(0)),
    ars_afiliado: texto(40),
    por_nombre: texto(120),
    parentesco: texto(40),
    mensaje: texto(500),
    acepta_privacidad: si,
    recordatorios: si,
    fecha: texto(10).pipe(z.string().min(1)),
    hora: texto(5),
    item_id: z.preprocess((v) => Number(v) || 0, z.number().int().min(0)),
    estudio: texto(150),
    /** Tanda L (29-dic-2026): hasta 2 estudios más del catálogo en la misma cita. */
    /** Idioma de la página al reservar: la confirmación y los avisos salen en ese idioma. */
    idioma: z.enum(['es', 'en']).catch('es').default('es'),
    extras: z.preprocess((v) => (Array.isArray(v) ? v : []), z.array(z.number().int().positive()).max(2)).default([]),
  })
  .superRefine((r, c) => {
    for (const [path, message] of erroresCruzados(r)) c.addIssue({ code: 'custom', path: [path], message });
  });

/**
 * Las reglas que dependen de otro campo. Aparte del esquema porque Zod no corre `superRefine` mientras otro campo
 * tenga error: el navegador las suma para mostrar todos los errores de una vez (no en dos rondas).
 */
export function erroresCruzados(i: {
  para: string;
  documento_tipo: string;
  documento: string;
  whatsapp: boolean;
  email: string;
  seguro: boolean;
  ars_id: number | string;
  por_nombre: string;
  parentesco: string;
  acepta_privacidad: boolean;
  item_id: number;
  estudio: string;
}): [string, string][] {
  const out: [string, string][] = [];
  const e = (path: string, message: string) => out.push([path, message]);
  const doc = i.documento_tipo === 'cedula' ? digitos(i.documento) : i.documento.trim();
  // Un menor o familiar puede no tener documento: solo es obligatorio cuando el paciente reserva para sí.
  if (!doc && i.para === 'mi') e('documento', MENSAJES_RESERVA_V2.documento);
  if (doc && i.documento_tipo === 'cedula' && doc.length !== 11) e('documento', MENSAJES_RESERVA_V2.cedula);
  if (doc && i.documento_tipo === 'pasaporte' && !/^[A-Za-z0-9]{5,20}$/.test(doc))
    e('documento', MENSAJES_RESERVA_V2.pasaporte);
  if (!i.whatsapp && !i.email.trim()) e('email', MENSAJES_RESERVA_V2.emailSinWhatsapp);
  if (i.seguro && !Number(i.ars_id)) e('ars_id', MENSAJES_RESERVA_V2.ars);
  if (i.para === 'otro' && i.por_nombre.trim().length < 3) e('por_nombre', MENSAJES_RESERVA_V2.porNombre);
  if (i.para === 'otro' && !(PARENTESCOS_RESERVA as readonly string[]).includes(i.parentesco))
    e('parentesco', MENSAJES_RESERVA_V2.parentesco);
  if (!i.acepta_privacidad) e('acepta_privacidad', MENSAJES_RESERVA_V2.privacidad);
  const t = i.estudio.trim().length;
  if (i.item_id <= 0 && (t < 3 || t > 100)) e('estudio', 'Elija el servicio o escriba el estudio.');
  return out;
}

export type ReservaV2 = z.infer<typeof ReservaV2Schema>;

/** El documento como se guarda: la cédula con guiones; el pasaporte en mayúsculas. */
export const documentoGuardado = (r: Pick<ReservaV2, 'documento' | 'documento_tipo'>) =>
  r.documento_tipo === 'cedula' ? mascaraCedula(r.documento) : r.documento.toUpperCase();

/** Las reglas cruzadas sobre lo enviado tal cual (antes de validar): la API las suma a los errores de campo. */
export const erroresCruzadosCrudos = (i: Record<string, unknown>) => {
  const t = (k: string) => String(i[k] ?? '');
  const b = (k: string) => i[k] === true || i[k] === 'true' || i[k] === '1' || i[k] === 1;
  return erroresCruzados({
    para: t('para'),
    documento_tipo: t('documento_tipo'),
    documento: t('documento'),
    whatsapp: b('whatsapp'),
    email: t('email'),
    seguro: b('seguro'),
    ars_id: t('ars_id'),
    por_nombre: t('por_nombre'),
    parentesco: t('parentesco'),
    acepta_privacidad: b('acepta_privacidad'),
    item_id: Number(i.item_id) || 0,
    estudio: t('estudio'),
  });
};

/** ¿Es una reserva v2 (de la página /reservar)? La API elige el esquema con esto. */
export const esReservaV2 = (i: Record<string, unknown>) => Number(i.v) === 2;
