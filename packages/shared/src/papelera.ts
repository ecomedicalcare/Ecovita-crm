/**
 * Papelera general (plan docs/plan-papelera.md, ficha docs/modulos/papelera.md). Carlos, 1-ene-2027: un módulo con una
 * pestaña por cada módulo que permite eliminar. La papelera no copia nada: es una vista de lo que tiene `deleted_at` en
 * su propia tabla. Aquí vive el registro TIPOS_PAPELERA (qué pestaña, quién la ve y qué protección tiene); el SQL de cada
 * tipo está en la API (`apps/api/src/modulos/papelera/tipos-sql.ts`). Añadir un módulo = una entrada aquí y otra allá.
 */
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
 * Protección de cada fila (pap-4; Carlos, 1-ene-2027: «5 años plazo de conservación»). La calcula la API con su estado:
 * - `expediente`: parte del expediente clínico; se puede borrar para siempre cuando cumple los años de conservación.
 * - `plazo_anios`: se conserva por otra razón (imágenes: los mismos años; lo fiscal, contable o la bitácora: nunca se borra).
 * - `ninguna`: borradores y lo que nunca se usó; se puede borrar en cualquier momento.
 * En las dos primeras, `destruible_desde` dice desde cuándo; null = nunca.
 */
export const PROTECCIONES = ['expediente', 'plazo_anios', 'ninguna'] as const;
export type ProteccionPapelera = (typeof PROTECCIONES)[number];
/** Años que se conserva lo protegido antes de poder borrarlo para siempre (Carlos, 1-ene-2027). */
export const ANIOS_CONSERVACION = 5;
/** Plazo de fábrica de cada pestaña y sus límites (P1). */
export const DIAS_PAPELERA = { defecto: 30, min: 1, max: 365 } as const;
/** P3: quien borró algo lo restaura sin permisos de papelera durante estas horas. */
export const HORAS_DESHACER_PROPIO = 24;

/** Una clave por tabla: «Deshacer» la pide y así un nombre mal escrito no compila. */
export type ClaveTipoPapelera = 'cita' | 'estudio_pacs' | 'evaluacion' | 'consulta' | 'historia' | 'alergia' | 'vacuna' | 'antecedente_personal' | 'antecedente_familiar' | 'adenda'
  | 'indicacion' | 'medico_legal' | 'empresa' | 'certificado' | 'paciente' | 'nota' | 'item' | 'articulo' | 'ars' | 'usuario' | 'contacto';

export interface TipoPapelera {
  /** Clave del tipo (una tabla). Una pestaña puede juntar varios tipos (Historia: alergias, vacunas, antecedentes…). */
  clave: ClaveTipoPapelera;
  pestana: PestanaPapelera;
  /** Nombre en singular de lo que es, para la fila y los avisos. */
  nombre: string;
  /** Además de `puede_ver_papelera`, cualquiera de estos deja ver la pestaña (plan §6). Vacío = solo la papelera general. */
  ver: PermisoPedido[];
  /** Además de `puede_restaurar_citas` («Restaurar elementos»), cualquiera de estos deja restaurar (pap-2). */
  restaurar: PermisoPedido[];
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
const t = (clave: ClaveTipoPapelera, pestana: PestanaPapelera, nombre: string, ver: PermisoPedido[], proteccion: ProteccionPapelera, ruta: string,
  restaurar: PermisoPedido[] = ver): TipoPapelera => ({ clave, pestana, nombre, ver, restaurar, proteccion, ruta });

/** El registro: un tipo por tabla, en el orden de las pestañas. Los permisos son los que ya usa cada módulo al borrar. */
export const TIPOS_PAPELERA: readonly TipoPapelera[] = [
  t('cita', 'agenda', 'Cita', ['puede_eliminar_citas'], 'expediente', '/agenda'),
  t('estudio_pacs', 'pacs', 'Estudio', ['puede_eliminar_pacs', 'puede_restaurar_pacs'], 'expediente', '/pacs', ['puede_restaurar_pacs']),
  t('evaluacion', 'evaluacion', 'Evaluación médica', EVAL, 'expediente', '/evaluacion_medica'),
  t('consulta', 'consultorio', 'Consulta', HC, 'expediente', '/consultorio'),
  t('historia', 'historia', 'Historia clínica', HC, 'expediente', '/historia-clinica'),
  t('alergia', 'historia', 'Alergia', HC, 'expediente', '/historia-clinica'),
  t('vacuna', 'historia', 'Vacuna', HC, 'expediente', '/historia-clinica'),
  t('antecedente_personal', 'historia', 'Antecedentes personales', HC, 'expediente', '/historia-clinica'),
  t('antecedente_familiar', 'historia', 'Antecedentes familiares', HC, 'expediente', '/historia-clinica'),
  t('adenda', 'historia', 'Adenda', HC, 'expediente', '/historia-clinica'),
  t('indicacion', 'documentos', 'Receta u orden', ['puede_ver_papelera_indicaciones', 'puede_restaurar_indicaciones'], 'expediente', '/recetas',
    ['puede_restaurar_indicaciones']),
  t('medico_legal', 'medico_legales', 'Documento médico-legal', ['puede_eliminar_documentos_legales'], 'expediente', '/medico-legales'),
  // Eliminar una empresa es solo del superadministrador (empresas/guardar.ts): sin permiso propio de pestaña
  t('empresa', 'empresas', 'Empresa', [], 'plazo_anios', '/empresas'),
  t('certificado', 'certificados', 'Certificado', ['puede_ver_papelera_certificados'], 'expediente', '/certificados',
    ['puede_restaurar_certificados']),
  t('paciente', 'pacientes', 'Paciente', ['puede_ver_papelera_pacientes'], 'expediente', '/pacientes', ['puede_restaurar_pacientes']),
  t('nota', 'notas', 'Nota de evolución', EVAL, 'expediente', '/notas-evolucion'),
  t('item', 'items', 'Ítem', ['puede_editar_items'], 'plazo_anios', '/item'),
  t('articulo', 'inventario', 'Artículo', ['puede_eliminar_inventario'], 'plazo_anios', '/inventario'),
  t('ars', 'seguros', 'ARS', ['puede_crear_facturas'], 'plazo_anios', '/ars'),
  // Usuarios: solo el superadministrador los gestiona (puede_gestionar_usuarios no se da a nadie más)
  // y restaurar una cuenta devuelve el acceso con todos sus permisos: no basta «Restaurar elementos»
  { ...t('usuario', 'usuarios', 'Usuario', ['puede_gestionar_usuarios'], 'plazo_anios', '/gestionar-usuarios'), soloModulo: true },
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
/** Borrar para siempre: solo el superadministrador (Carlos, 1-ene-2027), tenga los permisos que tenga cualquier otra persona. */
export const puedeBorrarPapelera = (rol: string | null | undefined) => rol === 'superadmin';
/** ¿Ya se puede destruir? Lo protegido, solo cuando cumplió sus años; sin fecha, nunca. */
export const destruiblePapelera = (p: ProteccionFila, ahora = Date.now()) =>
  p.clase === 'ninguna' || (!!p.destruible_desde && Date.parse(p.destruible_desde) <= ahora);
/** Con cualquiera de estos se abre `/papelera`: los de la general y los de cada módulo (registro, menú y contador). */
export const PERMISOS_VER_PAPELERA: readonly PermisoPedido[] = [...new Set<PermisoPedido>(['puede_ver_papelera', ...TIPOS_PAPELERA.flatMap((x) => x.ver)])];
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
  /** Esta persona la puede restaurar (por permiso o por ser suya de hace menos de 24 h). */
  puede_restaurar: boolean;
  /** Esta persona la puede borrar para siempre ahora (superadministrador y sin protección vigente). */
  puede_borrar: boolean;
}

/** Cómo se nombra una fila donde no se ve la lista (confirmar, lector de pantalla, lo que no volvió): hay muchas «Sonografía». */
export const nombreFilaPapelera = (f: Pick<FilaPapeleraGeneral, 'titulo' | 'paciente' | 'subtitulo'>) =>
  [f.titulo, f.paciente !== f.titulo && f.paciente, f.subtitulo].filter(Boolean).join(' · ');

export interface ResumenPapeleraGeneral {
  pestanas: { clave: PestanaPapelera; etiqueta: string; total: number; vencen_semana: number; dias: number; vencidos: number }[];
  total: number; vencen_semana: number;
  /** Los que ya pasaron su plazo y esta persona puede borrar para siempre (0 si no es superadministrador). */
  vencidos: number;
  /** Quienes borraron algo de lo que esta persona ve (filtro «quién lo borró»). */
  personas: { id: number; nombre: string }[];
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
  /** Lo único que la frena es que otra cita tomó su hora, y esta persona puede agendar sobrecupos (Carlos, 1-ene-2027). */
  sobrecupo: boolean;
  puede_restaurar: boolean; puede_borrar: boolean; ruta: string;
}

/** Código del 409 cuando lo único que frena la cita es su hora y quien la pide puede agendar sobrecupos. */
export const HORA_OCUPADA_PAPELERA = 'hora_ocupada';
export interface RespuestaRestaurarPapelera {
  /** false si no volvió ninguno (en lote; con uno solo la API responde el error). */
  ok: boolean;
  restaurados: { tipo: string; id: number }[];
  /** Los que no volvieron y por qué (choque, permiso o ya no estaba). */
  fallidos: { tipo: string; id: number; titulo: string | null; motivo: string; /** Volvería como sobrecupo, y esta persona puede. */ sobrecupo: boolean }[];
  msg: string;
}

/** Lo que hay que escribir para borrar para siempre: el nombre si es uno (y es corto), «BORRAR» si son varios. */
export const PALABRA_BORRAR = 'BORRAR';
/** Cuántos borra como mucho «Vaciar vencidos» cada vez. */
export const TOPE_VACIAR_PAPELERA = 200;
export const textoParaBorrar = (titulos: readonly string[]) => (titulos.length === 1 && titulos[0]!.trim().length <= 40 ? titulos[0]!.trim() : PALABRA_BORRAR);
export const coincideTexto = (escrito: string, pedido: string) => {
  const n = (v: string) => v.trim().replace(/\s+/g, ' ').toLowerCase();
  return n(escrito) === n(pedido);
};
export interface RespuestaBorrarPapelera {
  ok: boolean;
  borrados: { tipo: string; id: number }[];
  /** Los que se quedaron y por qué (protegidos o que algo todavía usa). */
  fallidos: { tipo: string; id: number; titulo: string | null; motivo: string }[];
  msg: string;
}
