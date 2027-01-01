/**
 * Papelera general (plan docs/plan-papelera.md, ficha docs/modulos/papelera.md). Carlos, 1-ene-2027: un módulo con una
 * pestaña por cada módulo que permite eliminar. La papelera no copia nada: es una vista de lo que tiene `deleted_at` en
 * su propia tabla. Aquí vive el registro TIPOS_PAPELERA (qué pestaña, quién la ve y qué protección tiene); el SQL de cada
 * tipo está en la API (`apps/api/src/modulos/papelera/tipos-sql.ts`). Añadir un módulo = una entrada aquí y otra allá.
 */
import { z } from 'zod';
import { tieneAlgunPermiso, type PermisoPedido } from './permisos.js';

/** Las 16 pestañas, en el orden del menú (P5: se ven todas, aunque tengan 0). */
export const PESTANAS_PAPELERA = [
  'agenda', 'pacs', 'evaluacion', 'consultorio', 'historia', 'documentos', 'medico_legales', 'empresas',
  'certificados', 'pacientes', 'notas', 'items', 'inventario', 'seguros', 'usuarios', 'contactos',
] as const;
export type PestanaPapelera = (typeof PESTANAS_PAPELERA)[number];

export const NOMBRES_PESTANA_PAPELERA: Record<PestanaPapelera, string> = {
  agenda: 'Agenda', pacs: 'PACS', evaluacion: 'Evaluación', consultorio: 'Consultorio', historia: 'Historia',
  documentos: 'Recetas y órdenes', medico_legales: 'Médico-legales', empresas: 'Empresas', certificados: 'Certificados',
  pacientes: 'Pacientes', notas: 'Notas', items: 'Ítems', inventario: 'Inventario', seguros: 'Seguros', usuarios: 'Usuarios',
  contactos: 'Contactos',
};

/**
 * Protección (plazos legales §6, borrador que revisa un abogado):
 * - `expediente`: nunca se destruye; al vencer su plazo de papelera queda archivado (P2).
 * - `plazo_anios`: se puede destruir solo 10 años después del estudio o la operación (imágenes, lo que tiene facturas o movimientos).
 * - `ninguna`: se destruye al vencer los días de la pestaña (30 de fábrica, P1).
 * La protección real de cada fila depende de su estado (borrador libre, emitido o firmado protegido): la calcula la API.
 */
export const PROTECCIONES = ['expediente', 'plazo_anios', 'ninguna'] as const;
export type ProteccionPapelera = (typeof PROTECCIONES)[number];
/** Años de conservación de la clase `plazo_anios` (RT 7.6.2 para imágenes; DGII para lo fiscal). */
export const ANIOS_CONSERVACION = 10;
/** Plazo de fábrica de cada pestaña y sus límites (P1). */
export const DIAS_PAPELERA = { defecto: 30, min: 1, max: 365 } as const;
/** P3: quien borró algo lo restaura sin permisos de papelera durante estas horas. */
export const HORAS_DESHACER_PROPIO = 24;

export interface TipoPapelera {
  /** Clave del tipo (una tabla). Una pestaña puede juntar varios tipos (Historia: alergias, vacunas, antecedentes…). */
  clave: string;
  pestana: PestanaPapelera;
  /** Nombre en singular de lo que es, para la fila y los avisos. */
  nombre: string;
  /** Además de `puede_ver_papelera`, cualquiera de estos deja ver la pestaña (plan §6). Vacío = solo la papelera general. */
  ver: PermisoPedido[];
  /** Además de `puede_restaurar_citas` («Restaurar elementos»), cualquiera de estos deja restaurar (pap-2). */
  restaurar: PermisoPedido[];
  /** Además de `puede_eliminar_permanente`, cualquiera de estos deja borrar para siempre (pap-4). */
  borrar: PermisoPedido[];
  /** La protección más alta que puede tener una fila de este tipo. */
  proteccion: ProteccionPapelera;
  /** Pantalla del módulo, para «Ir a su módulo». */
  ruta: string;
  /** Solo lo restaura quien tiene el permiso de su módulo: ni «Restaurar elementos» ni haberlo borrado alcanzan (pap-2). */
  soloModulo?: boolean;
}

const HC: PermisoPedido[] = ['puede_eliminar_historia_clinica'];
const EVAL: PermisoPedido[] = ['puede_eliminar_evaluaciones'];
const CONTACTOS: PermisoPedido[] = ['puede_crear_facturas', 'puede_editar_inventario', 'puede_crear_contabilidad'];
const t = (clave: string, pestana: PestanaPapelera, nombre: string, ver: PermisoPedido[], proteccion: ProteccionPapelera, ruta: string,
  restaurar: PermisoPedido[] = ver, borrar: PermisoPedido[] = []): TipoPapelera => ({ clave, pestana, nombre, ver, restaurar, borrar, proteccion, ruta });

/** El registro: un tipo por tabla, en el orden de las pestañas. Los permisos son los que ya usa cada módulo al borrar. */
export const TIPOS_PAPELERA: readonly TipoPapelera[] = [
  t('cita', 'agenda', 'Cita', ['puede_eliminar_citas'], 'expediente', '/agenda'),
  t('estudio_pacs', 'pacs', 'Estudio', ['puede_eliminar_pacs', 'puede_restaurar_pacs'], 'expediente', '/pacs', ['puede_restaurar_pacs'], ['puede_eliminar_perm_pacs']),
  t('evaluacion', 'evaluacion', 'Evaluación médica', EVAL, 'expediente', '/evaluacion_medica'),
  t('consulta', 'consultorio', 'Consulta', HC, 'expediente', '/consultorio'),
  t('historia', 'historia', 'Historia clínica', HC, 'expediente', '/historia-clinica'),
  t('alergia', 'historia', 'Alergia', HC, 'expediente', '/historia-clinica'),
  t('vacuna', 'historia', 'Vacuna', HC, 'expediente', '/historia-clinica'),
  t('antecedente_personal', 'historia', 'Antecedentes personales', HC, 'expediente', '/historia-clinica'),
  t('antecedente_familiar', 'historia', 'Antecedentes familiares', HC, 'expediente', '/historia-clinica'),
  t('adenda', 'historia', 'Adenda', HC, 'expediente', '/historia-clinica'),
  t('indicacion', 'documentos', 'Receta u orden', ['puede_ver_papelera_indicaciones'], 'expediente', '/recetas',
    ['puede_restaurar_indicaciones'], ['puede_vaciar_papelera_indicaciones']),
  t('medico_legal', 'medico_legales', 'Documento médico-legal', ['puede_eliminar_documentos_legales'], 'expediente', '/medico-legales'),
  // Eliminar una empresa es solo del superadministrador (empresas/guardar.ts): sin permiso propio de pestaña
  t('empresa', 'empresas', 'Empresa', [], 'plazo_anios', '/empresas'),
  t('certificado', 'certificados', 'Certificado', ['puede_ver_papelera_certificados'], 'expediente', '/certificados',
    ['puede_restaurar_certificados'], ['puede_eliminar_perm_certificados']),
  t('paciente', 'pacientes', 'Paciente', ['puede_ver_papelera_pacientes'], 'expediente', '/pacientes', ['puede_restaurar_pacientes'], ['puede_eliminar_perm_pacientes']),
  t('nota', 'notas', 'Nota de evolución', EVAL, 'expediente', '/notas-evolucion'),
  t('item', 'items', 'Ítem', ['puede_editar_items'], 'plazo_anios', '/item'),
  t('articulo', 'inventario', 'Artículo', ['puede_eliminar_inventario'], 'plazo_anios', '/inventario'),
  t('ars', 'seguros', 'ARS', ['puede_crear_facturas'], 'plazo_anios', '/ars'),
  // Usuarios: solo el superadministrador los gestiona (puede_gestionar_usuarios no se da a nadie más)
  // y restaurar una cuenta devuelve el acceso con todos sus permisos: no basta «Restaurar elementos»
  { ...t('usuario', 'usuarios', 'Usuario', ['puede_gestionar_usuarios'], 'expediente', '/gestionar-usuarios'), soloModulo: true },
  t('contacto', 'contactos', 'Contacto', CONTACTOS, 'plazo_anios', '/contactos'),
];

export const tipoPapelera = (clave: string) => TIPOS_PAPELERA.find((x) => x.clave === clave);
export const tiposDePestana = (p: PestanaPapelera) => TIPOS_PAPELERA.filter((x) => x.pestana === p);
export const esPestanaPapelera = (v: unknown): v is PestanaPapelera => typeof v === 'string' && (PESTANAS_PAPELERA as readonly string[]).includes(v);

/** ¿Puede ver la pestaña de este tipo? La papelera general abre todas; si no, el permiso de su módulo (plan §6). */
export const puedeVerTipoPapelera = (permisos: readonly string[], rol: string | null | undefined, x: TipoPapelera) =>
  tieneAlgunPermiso(permisos, rol, ['puede_ver_papelera', ...x.ver]);
export const puedeRestaurarTipoPapelera = (permisos: readonly string[], rol: string | null | undefined, x: TipoPapelera) =>
  tieneAlgunPermiso(permisos, rol, x.soloModulo ? x.restaurar : ['puede_restaurar_citas', ...x.restaurar]);
export const puedeBorrarTipoPapelera = (permisos: readonly string[], rol: string | null | undefined, x: TipoPapelera) =>
  tieneAlgunPermiso(permisos, rol, ['puede_eliminar_permanente', ...x.borrar]);
/** Pestañas que esta persona ve, en orden. */
export const pestanasVisiblesPapelera = (permisos: readonly string[], rol: string | null | undefined): PestanaPapelera[] =>
  PESTANAS_PAPELERA.filter((p) => tiposDePestana(p).some((x) => puedeVerTipoPapelera(permisos, rol, x)));

/** Qué pasa con la fila al vencer su plazo (calculado por la API con el estado de la fila). */
export interface ProteccionFila { clase: ProteccionPapelera; motivo: string | null; destruible_desde: string | null }

export interface FilaPapeleraGeneral {
  tipo: string; pestana: PestanaPapelera; id: number;
  titulo: string; subtitulo: string | null; codigo: string | null;
  paciente_id: number | null; paciente: string | null;
  borrado_en: string; borrado_por_id: number | null; borrado_por: string | null; motivo: string | null;
  /** Fin del plazo de la pestaña: se borra o, si está protegido, se archiva. */
  vence_en: string; dias_restantes: number;
  proteccion: ProteccionFila;
  /** P3: la borró esta persona hace menos de 24 h. */
  propio: boolean;
}

export interface ResumenPapeleraGeneral {
  pestanas: { clave: PestanaPapelera; etiqueta: string; total: number; vencen_semana: number; dias: number }[];
  total: number; vencen_semana: number;
}

export interface ListaPapeleraGeneral { filas: FilaPapeleraGeneral[]; total: number; pagina: number; paginas: number; por_pagina: number }

export interface DetallePapeleraGeneral {
  fila: FilaPapeleraGeneral;
  /** Lo que tenía el registro, en solo lectura (sin contraseñas, firmas ni rutas de archivos). */
  datos: { etiqueta: string; valor: string }[];
  /** Lo que vuelve con él al restaurar («4 imágenes»). */
  arrastra: { etiqueta: string; n: number }[];
  /** Lo que impide restaurar a ciegas (la misma cédula ya activa…). */
  choques: string[];
  puede_restaurar: boolean; puede_borrar: boolean; ruta: string;
}

/** Filtros de `lista` (la misma regla en la pantalla y en la API). */
export const filtrosPapeleraSchema = z.object({
  pestana: z.enum(['todo', ...PESTANAS_PAPELERA], { message: 'Esa pestaña de la papelera no existe.' }).default('todo'),
  q: z.string().trim().max(100, 'La búsqueda admite hasta 100 caracteres.').default(''),
  por: z.coerce.number({ message: 'Persona no válida.' }).int().positive('Persona no válida.').optional(),
  vence_pronto: z.preprocess((v) => v === true || v === '1' || v === 'true', z.boolean()).default(false),
  pagina: z.coerce.number({ message: 'Página no válida.' }).int().min(1, 'Página no válida.').default(1),
  por_pagina: z.coerce.number({ message: 'Elige cuántas filas ver.' }).int().min(5, 'Se ven de 5 a 100 filas.').max(100, 'Se ven de 5 a 100 filas.').default(25),
});
export type FiltrosPapelera = z.infer<typeof filtrosPapeleraSchema>;

/** `restaurar` (pap-2): uno o varios elementos, de la misma pestaña o de varias. */
export const MAX_LOTE_PAPELERA = 100;
export const restaurarPapeleraSchema = z.object({
  elementos: z.array(z.object({
    tipo: z.string().refine((v) => !!tipoPapelera(v), 'Ese tipo de elemento no existe.'),
    id: z.coerce.number({ message: 'Número de elemento no válido.' }).int('Número de elemento no válido.').positive('Número de elemento no válido.'),
  }), { message: 'No se eligió nada para restaurar.' }).min(1, 'No se eligió nada para restaurar.').max(MAX_LOTE_PAPELERA, `Se restauran hasta ${MAX_LOTE_PAPELERA} elementos a la vez.`),
});

export interface RespuestaRestaurarPapelera {
  /** false si no volvió ninguno (en lote; con uno solo la API responde el error). */
  ok: boolean;
  restaurados: { tipo: string; id: number }[];
  /** Los que no volvieron y por qué (choque, permiso o ya no estaba). */
  fallidos: { tipo: string; id: number; titulo: string | null; motivo: string }[];
  msg: string;
}
