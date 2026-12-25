import { esSuperAdmin, perfilDeRol, tieneAlgunPermiso, type PermisoPedido, type PerfilDash } from '@ecovita/shared';
import { abrirModalNuevaCita, hayModalNuevaCita } from './nuevaCita';
import type { Acceso } from './catalogo';

/**
 * Acciones de crear (app-3, plan-vista-app.md; Carlos 12-dic-2026): una sola lista para la hoja «Crear» del botón +,
 * el botón «Crear» del encabezado en escritorio y las acciones del buscador (Ctrl+K). Cada una abre el formulario que ya
 * existe en su módulo; `app` es la clave del módulo, para el ícono con su color.
 */
export type AreaCrear = 'Clínica' | 'Finanzas' | 'Otros';
export interface AccionCrear {
  k: string;
  l: string;
  i: string;
  app: string;
  area: AreaCrear;
  /** Alguno de estos permisos. */
  p: readonly PermisoPedido[];
  /** Permiso para abrir la ruta del formulario, si no basta el de crear (sin él la acción no sale). */
  v?: readonly PermisoPedido[];
  /** Solo el superadmin (Empresas: crear pide permisos que el catálogo no tiene). */
  soloSuper?: boolean;
  /** Ruta del formulario; sin ruta = la cita, que abre su modal. */
  ruta?: string;
  kw: string;
}

export const ACCIONES_CREAR: readonly AccionCrear[] = [
  {
    k: 'cita',
    l: 'Nueva cita',
    i: 'calendar-plus',
    app: 'agenda',
    area: 'Clínica',
    p: ['puede_crear_citas'],
    v: ['puede_ver_citas'],
    kw: 'agendar cita turno',
  },
  {
    k: 'paciente',
    l: 'Nuevo paciente',
    i: 'user-plus',
    app: 'pacientes',
    area: 'Clínica',
    p: ['puede_crear_pacientes'],
    ruta: '/pacientes/nuevo',
    kw: 'registrar paciente ficha',
  },
  {
    k: 'evaluacion',
    l: 'Nueva evaluación médica',
    i: 'stethoscope',
    app: 'evaluacion_medica',
    area: 'Clínica',
    p: ['puede_crear_evaluaciones'],
    ruta: '/evaluacion_medica/nueva',
    kw: 'evaluacion examen ocupacional',
  },
  {
    k: 'nota',
    l: 'Nueva nota de evolución',
    i: 'notebook-pen',
    app: 'notas_evolucion',
    area: 'Clínica',
    p: ['puede_crear_evaluaciones'],
    ruta: '/notas-evolucion/nueva',
    kw: 'nota evolucion soap consulta',
  },
  {
    k: 'receta',
    l: 'Nueva receta',
    i: 'pill',
    app: 'recetas',
    area: 'Clínica',
    p: ['puede_crear_indicaciones'],
    v: ['puede_ver_indicaciones'],
    ruta: '/recetas?nueva=receta',
    kw: 'receta prescribir medicamento indicacion',
  },
  {
    k: 'orden',
    l: 'Nueva orden o referimiento',
    i: 'clipboard-list',
    app: 'ordenes',
    area: 'Clínica',
    p: ['puede_crear_indicaciones'],
    v: ['puede_ver_indicaciones'],
    ruta: '/ordenes?nueva=1',
    kw: 'orden estudio imagen laboratorio referimiento interconsulta',
  },
  {
    k: 'certificado',
    l: 'Nuevo certificado',
    i: 'scroll-text',
    app: 'certificados',
    area: 'Clínica',
    p: ['puede_crear_certificados'],
    v: ['puede_ver_certificados'],
    ruta: '/certificados?nuevo=1',
    kw: 'certificado medico emitir',
  },
  {
    k: 'legal',
    l: 'Nuevo documento médico-legal',
    i: 'file-signature',
    app: 'documentos_legales',
    area: 'Clínica',
    p: ['puede_crear_documentos_legales'],
    v: ['puede_ver_documentos_legales'],
    ruta: '/medico-legales?nuevo=1',
    kw: 'consentimiento documento legal firma',
  },
  {
    k: 'estudio',
    l: 'Nuevo estudio (PACS)',
    i: 'scan-line',
    app: 'pacs',
    area: 'Clínica',
    p: ['puede_crear_pacs'],
    ruta: '/pacs/nuevo',
    kw: 'pacs informe estudio imagen sonografia',
  },
  {
    k: 'factura',
    l: 'Nueva factura',
    i: 'receipt',
    app: 'facturacion',
    area: 'Finanzas',
    p: ['puede_crear_facturas'],
    ruta: '/ventas/nueva',
    kw: 'factura venta cobrar ncf',
  },
  {
    k: 'cotizacion',
    l: 'Nueva cotización',
    i: 'file-pen-line',
    app: 'facturacion',
    area: 'Finanzas',
    p: ['puede_crear_facturas'],
    ruta: '/ventas/nueva?tipo=cotizacion',
    kw: 'cotizacion presupuesto',
  },
  {
    k: 'gasto',
    l: 'Nuevo gasto',
    i: 'wallet',
    app: 'gasto_express',
    area: 'Finanzas',
    p: ['puede_usar_gasto_express'],
    ruta: '/gasto-express',
    kw: 'gasto express comprobante foto',
  },
  {
    k: 'compra',
    l: 'Nueva compra',
    i: 'shopping-cart',
    app: 'compras',
    area: 'Finanzas',
    p: ['puede_crear_contabilidad'],
    v: ['puede_ver_contabilidad'],
    ruta: '/compras?nuevo=1',
    kw: 'compra factura proveedor suplidor 606',
  },
  {
    k: 'item',
    l: 'Nuevo ítem',
    i: 'package-plus',
    app: 'item',
    area: 'Finanzas',
    p: ['puede_crear_items'],
    ruta: '/item/nuevo',
    kw: 'item servicio producto precio',
  },
  {
    k: 'tarea',
    l: 'Nueva tarea',
    i: 'list-checks',
    app: 'tareas',
    area: 'Otros',
    p: ['puede_ver_tareas'],
    ruta: '/tareas?nueva=1',
    kw: 'tarea pendiente recordatorio',
  },
  {
    k: 'contacto',
    l: 'Nuevo contacto',
    i: 'contact',
    app: 'contactos',
    area: 'Otros',
    p: ['puede_crear_facturas', 'puede_editar_inventario', 'puede_crear_contabilidad'],
    v: ['puede_ver_facturas', 'puede_ver_inventario', 'puede_ver_contabilidad'],
    ruta: '/contactos?nuevo=1',
    kw: 'contacto cliente proveedor',
  },
  {
    k: 'empresa',
    l: 'Nueva empresa',
    i: 'building-2',
    app: 'empresas',
    area: 'Otros',
    p: ['puede_ver_empresas'],
    soloSuper: true,
    ruta: '/empresas?nuevo=1',
    kw: 'empresa cliente corporativo',
  },
];

export const AREAS_CREAR: readonly AreaCrear[] = ['Clínica', 'Finanzas', 'Otros'];

export function accionesCrear(a: Acceso): AccionCrear[] {
  const su = esSuperAdmin(a.rol);
  return ACCIONES_CREAR.filter(
    (x) =>
      su ||
      (!x.soloSuper &&
        tieneAlgunPermiso(a.permisos, a.rol, x.p) &&
        (!x.v || tieneAlgunPermiso(a.permisos, a.rol, x.v))),
  );
}

/** Abre el formulario: la cita usa su modal si la página lo tiene; si no, la Agenda con «Nueva cita». */
export function ejecutarCrear(x: AccionCrear, navegar: (ruta: string) => void) {
  usar(x.k);
  if (x.ruta) return navegar(x.ruta);
  if (hayModalNuevaCita()) return abrirModalNuevaCita();
  navegar('/agenda?nueva=1');
}

/**
 * Las 4 de arriba: las más usadas por este usuario en este navegador; al empezar, las de su perfil. La clave lleva
 * el usuario para que en una computadora compartida cada quien vea su propio orden (no guarda datos de pacientes).
 */
let uid = 0;
export const fijarUsuarioCrear = (id: number) => {
  uid = id;
};
const clave = () => `eco_crear_uso:${uid}`;
const leerUso = (): Record<string, number> => {
  try {
    const o = JSON.parse(localStorage.getItem(clave()) ?? '{}') as unknown;
    return o && typeof o === 'object' ? (o as Record<string, number>) : {};
  } catch {
    return {};
  }
};
function usar(k: string) {
  const u = leerUso();
  u[k] = (u[k] ?? 0) + 1;
  try {
    localStorage.setItem(clave(), JSON.stringify(u));
  } catch {
    /* sin almacenamiento: queda el orden de la lista */
  }
}
/**
 * Las 4 de arriba al empezar, según el perfil del rol (el mismo `perfilDeRol` del Dashboard; Carlos, 12-dic-2026).
 * Lo que el permiso no deja se salta; «general» (admin, superadmin y roles nuevos) usa las de siempre.
 */
export const INICIALES_PERFIL: Readonly<Partial<Record<PerfilDash, readonly string[]>>> = {
  recepcion: ['cita', 'paciente', 'factura', 'tarea'],
  medico: ['evaluacion', 'nota', 'receta', 'orden'],
  enfermeria: ['nota', 'cita', 'paciente', 'tarea'],
  contabilidad: ['compra', 'gasto', 'factura', 'item'],
};
const INICIALES = ['cita', 'paciente', 'evaluacion', 'nota'];

export function masUsadas(lista: readonly AccionCrear[], n = 4, rol?: string | null): AccionCrear[] {
  const u = leerUso();
  const base = INICIALES_PERFIL[perfilDeRol(rol)] ?? INICIALES;
  const orden = (k: string) => (base.includes(k) ? base.indexOf(k) : base.length);
  return lista
    .map((x, i) => ({ x, i: orden(x.k) * 100 + i, c: u[x.k] ?? 0 }))
    .sort((a, b) => b.c - a.c || a.i - b.i)
    .slice(0, n)
    .map((o) => o.x);
}

/** Abre la hoja «Crear» desde cualquier parte (botón + de la barra, «Crear» del encabezado). */
export const abrirCrear = () => window.dispatchEvent(new Event('eco:crear'));
