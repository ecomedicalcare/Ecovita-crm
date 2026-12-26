import { CATALOGO_PERMISOS, HERENCIA_PERMISOS, PERMISOS } from '@ecovita/shared';
import { ej, sel, tx } from '@/lib/pg';
import { olvidarEstado } from '@/lib/auth/estado';

/**
 * Permisos por usuario = includes/permisos_catalogo.php: plantilla de fábrica por rol (perm_plantilla_base) + la guardada
 * en seguridad.rol_permisos (perm_plantilla), normalizar (un permiso sin su «padre» se apaga), leer y aplicar. En
 * PostgreSQL cada permiso concedido es una fila de seguridad.usuario_permisos (ya no hay que agregar columnas).
 */
type Valores = Record<string, number>;

/** Clave → permiso del que depende (el 3er dato del catálogo). */
const PADRE: Record<string, string | null> = Object.fromEntries(
  Object.values(CATALOGO_PERMISOS).flatMap(([, , , ps]) => Object.entries(ps as Record<string, readonly [string, string | null, string | null]>).map(([k, v]) => [k, v[2]])),
);
const todos = (v: number): Valores => Object.fromEntries(PERMISOS.map((k) => [k, v]));

const NO_ADMIN = ['puede_eliminar_perm_pacientes', 'puede_eliminar_perm_medicos', 'puede_eliminar_perm_certificados', 'puede_eliminar_perm_pacs',
  'puede_vaciar_papelera_indicaciones', 'puede_eliminar_permanente', 'puede_vaciar_papelera', 'puede_reabrir_periodos',
  // Nómina (nom-0, plan-nomina §0.1/§0.6): salarios y honorarios solo para quien se los asignen; nunca por la plantilla del rol
  'puede_ver_nomina', 'puede_calcular_nomina', 'puede_aprobar_nomina', 'puede_pagar_nomina', 'puede_ver_honorarios', 'puede_gestionar_honorarios', 'puede_gestionar_ponche',
  // pon-2b: el kiosco se da solo al usuario de la tableta de recepción
  'puede_usar_kiosco_ponche',
  // hon-4b: el portal «Mis honorarios» se da al vincular el usuario en la ficha del médico (P9)
  'puede_ver_mis_honorarios',
  // con-2: el consultorio se da al vincular el usuario en la ficha del médico; sin médico vinculado no muestra nada
  'puede_ver_consultorio', 'puede_atender_consultorio',
  // eco-7: gasta dinero en cada pregunta; se da persona por persona
  'puede_eco_ia',
  // eco-8b: lee lo que escriben los pacientes; se da persona por persona
  'puede_atender_conversaciones'];
const ECO = ['puede_usar_eco', 'puede_eco_agenda', 'puede_eco_pacs', 'puede_eco_evaluaciones', 'puede_eco_inventario', 'puede_eco_tareas', 'puede_eco_certificados'];
const VISOR = ['puede_ver_citas', 'puede_ver_tareas', 'puede_ver_pacientes', 'puede_ver_historia_clinica', 'puede_ver_evaluaciones', 'puede_ver_medicos', 'puede_ver_indicaciones',
  'puede_ver_vademecum', 'puede_ver_certificados', 'puede_ver_pacs', 'puede_ver_items', 'puede_ver_inventario', 'puede_ver_dashboard', 'puede_ver_estadisticas', 'puede_ver_graficos', ...ECO];
const PERSONAL = ['puede_ver_citas', 'puede_crear_citas', 'puede_editar_citas', 'puede_cambiar_estado', 'puede_modificar_hora', 'puede_cancelar_citas',
  'puede_enviar_recordatorios', 'puede_enviar_emails', 'puede_ver_tareas', 'puede_ver_pacientes', 'puede_crear_pacientes', 'puede_editar_pacientes',
  'puede_ver_historia_clinica', 'puede_crear_historia_clinica', 'puede_editar_historia_clinica', 'puede_ver_evaluaciones', 'puede_crear_evaluaciones', 'puede_ver_medicos',
  'puede_ver_indicaciones', 'puede_crear_indicaciones', 'puede_editar_indicaciones', 'puede_imprimir_indicaciones', 'puede_ver_vademecum',
  'puede_ver_certificados', 'puede_crear_certificados', 'puede_ver_documentos_legales', 'puede_crear_documentos_legales',
  'puede_ver_pacs', 'puede_subir_pacs', 'puede_crear_pacs', 'puede_ver_items', 'puede_ver_inventario', 'puede_mover_inventario',
  'puede_ver_facturas', 'puede_crear_facturas', 'puede_ver_dashboard', 'puede_ver_estadisticas', 'puede_ver_graficos', 'puede_exportar_pdf', ...ECO];

/** perm_plantilla_base: admin/superadmin todo menos lo irreversible; visor solo ver; el resto, el personal de siempre. */
export function plantillaBase(rol: string): Valores {
  if (rol === 'admin' || rol === 'superadmin') {
    const v = todos(1);
    for (const k of NO_ADMIN) if (k in v) v[k] = 0;
    return v;
  }
  const v = todos(0);
  for (const k of rol === 'visor' ? VISOR : PERSONAL) if (k in v) v[k] = 1;
  return v;
}

/** perm_normalizar: tres vueltas apagando lo que depende de algo apagado. */
export function normalizar(v: Valores): Valores {
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    for (const k of Object.keys(v)) {
      const req = PADRE[k];
      if (req && v[k] && !v[req]) v[k] = 0;
    }
  }
  return v;
}

/** perm_plantilla: la de fábrica + lo guardado en roles_permisos (con herencia para permisos nuevos). */
export async function plantilla(rol: string): Promise<Valores> {
  if (rol === 'superadmin') return todos(1);
  const v = plantillaBase(rol);
  try {
    const filas = await sel<{ permiso: string; valor: boolean }>('SELECT permiso, valor FROM seguridad.rol_permisos WHERE rol = :rol', { rol });
    const guardados = new Set<string>();
    for (const f of filas) if (f.permiso in v) (v[f.permiso] = Number(f.valor) ? 1 : 0), guardados.add(f.permiso);
    if (guardados.size) for (const [nuevo, viejo] of Object.entries(HERENCIA_PERMISOS)) if (!guardados.has(nuevo) && guardados.has(viejo) && nuevo in v) v[nuevo] = v[viejo]!;
  } catch {
    /* sin tabla: plantilla de fábrica */
  }
  return normalizar(v);
}

/** perm_de_usuario: todas las claves del catálogo, 0/1. */
export async function permisosDe(uid: number): Promise<Valores> {
  const v = todos(0);
  try {
    for (const f of await sel<{ permiso: string }>('SELECT permiso FROM seguridad.usuario_permisos WHERE usuario_id = :uid', { uid })) if (f.permiso in v) v[f.permiso] = 1;
  } catch {
    /* sin fila */
  }
  return v;
}

/** perm_aplicar: escribe los permisos (solo claves del catálogo, normalizados). */
export async function aplicar(uid: number, valores: Valores): Promise<boolean> {
  try {
    const v = normalizar({ ...todos(0), ...Object.fromEntries(Object.entries(valores).filter(([k]) => (PERMISOS as readonly string[]).includes(k)).map(([k, x]) => [k, x ? 1 : 0])) });
    const concedidos = Object.keys(v).filter((k) => v[k]);
    await tx(async (c) => {
      await ej('DELETE FROM seguridad.usuario_permisos WHERE usuario_id = :uid', { uid }, c);
      if (concedidos.length) await ej('INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) SELECT :uid, unnest(:ps::text[])', { uid, ps: concedidos }, c);
    });
    olvidarEstado(uid);
    return true;
  } catch (e) {
    console.error('[permisos]', (e as Error).message);
    return false;
  }
}

/** asignarPermisosPorRol: aplica la plantilla del rol. */
export const asignarPorRol = async (uid: number, rol: string) => aplicar(uid, await plantilla(rol));

/** Módulo del catálogo de cada permiso (perm_indice: columna `modulo` de roles_permisos). */
const MODULO: Record<string, string> = Object.fromEntries(
  Object.entries(CATALOGO_PERMISOS).flatMap(([m, [, , , ps]]) => Object.keys(ps).map((k) => [k, m])),
);
export const ROLES_PLANTILLA = ['admin', 'editor', 'visor'] as const;

/** perm_guardar_plantilla: guarda la plantilla de un rol (normalizada) en seguridad.rol_permisos. */
export async function guardarPlantilla(rol: string, valores: Valores): Promise<boolean> {
  if (!(ROLES_PLANTILLA as readonly string[]).includes(rol)) return false;
  try {
    const v = normalizar({ ...todos(0), ...Object.fromEntries(Object.entries(valores).filter(([k]) => k in MODULO).map(([k, x]) => [k, x ? 1 : 0])) });
    const ks = Object.keys(v);
    await ej(
      `INSERT INTO seguridad.rol_permisos (rol, permiso, valor, modulo)
       SELECT :rol, k, v, m FROM unnest(:ks::text[], :vs::boolean[], :ms::text[]) AS t(k, v, m)
       ON CONFLICT (rol, permiso) DO UPDATE SET valor = EXCLUDED.valor, modulo = EXCLUDED.modulo, actualizado_en = now()`,
      { rol, ks, vs: ks.map((k) => !!v[k]), ms: ks.map((k) => MODULO[k] ?? 'general') },
    );
    return true;
  } catch (e) {
    console.error('[permisos] plantilla', (e as Error).message);
    return false;
  }
}
