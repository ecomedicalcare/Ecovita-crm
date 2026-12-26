import { tieneAlgunPermiso, type CfgContactos, type Contacto, type PaginaContactos, type PermisoPedido, type VistaContactos } from '@ecovita/shared';
import { num, sel } from '@/lib/pg';
import { HttpError } from '@/lib/http';
import { cfgBool, cfgNum, cfgTexto } from '../acceso/config';
import type { AccessClaims } from '@ecovita/shared';

/**
 * Maestros › Contactos (fin-3, docs/plan-finanzas.md): clientes y proveedores en un solo maestro (finanzas.contactos).
 * Lo ven quienes trabajan con facturas, inventario o contabilidad; lo editan quienes facturan, mueven inventario o
 * registran contabilidad (los mismos permisos del CRM, sin inventar uno nuevo).
 */
export interface Quien { uid: number; claims: AccessClaims }
const VER: PermisoPedido[] = ['puede_ver_facturas', 'puede_ver_inventario', 'puede_ver_contabilidad'];
const EDITAR: PermisoPedido[] = ['puede_crear_facturas', 'puede_editar_inventario', 'puede_crear_contabilidad'];
export const puedeVer = (q: Quien) => tieneAlgunPermiso(q.claims.permisos, q.claims.rol, VER);
export const puedeEditar = (q: Quien) => tieneAlgunPermiso(q.claims.permisos, q.claims.rol, EDITAR);
export function exigir(q: Quien, editar = false) {
  if (!(editar ? puedeEditar(q) : puedeVer(q))) throw new HttpError(403, editar ? 'No tienes permiso para editar contactos.' : 'No tienes permiso para ver los contactos.', 'sin_permiso');
}

export const FILA = `c.id::int AS id, c.tipo, c.persona, c.nombre, coalesce(c.nombre_comercial, '') AS nombre_comercial, coalesce(c.rnc, '') AS rnc,
  coalesce(c.telefono, '') AS telefono, coalesce(c.correo, '') AS correo, coalesce(c.direccion, '') AS direccion, coalesce(c.persona_contacto, '') AS persona_contacto,
  c.dias_credito, c.limite_credito::float AS limite_credito, coalesce(c.tipo_ncf, '') AS tipo_ncf, c.moneda, coalesce(c.notas, '') AS notas, c.activo,
  c.paciente_id::int AS paciente_id, c.empresa_id::int AS empresa_id, c.credito_aprobado,
  (SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = c.credito_aprobado_por) AS credito_por,
  to_char(c.credito_aprobado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS credito_en,
  (SELECT coalesce(sum(v.total - v.pagado - v.acreditado), 0)::float FROM ventas.documentos v WHERE v.contacto_id = c.id AND v.tipo = 'factura'
     AND v.estado IN ('emitida', 'parcial', 'vencida') AND v.deleted_at IS NULL) AS saldo_vivo,
  coalesce((SELECT 'Empresa · ' || coalesce(e.nombre_comercial, e.nombre) FROM ocupacional.empresas e WHERE e.id = c.empresa_id),
           (SELECT 'Paciente · ' || btrim(p.nombre || ' ' || p.apellido) FROM clinico.pacientes p WHERE p.id = c.paciente_id), '') AS vinculo,
  (SELECT count(*)::int FROM inventario.articulos a WHERE a.proveedor_id = c.id AND a.deleted_at IS NULL) AS articulos,
  (SELECT count(*)::int FROM compras.ordenes o WHERE o.proveedor_id = c.id AND o.deleted_at IS NULL) AS ordenes`;

const POR_PAG = 25;
const DE_VISTA: Record<VistaContactos, string> = {
  todos: 'c.activo', clientes: `c.activo AND c.tipo IN ('cliente', 'ambos')`, proveedores: `c.activo AND c.tipo IN ('proveedor', 'ambos')`, inactivos: 'NOT c.activo',
};

/** Configuración › Maestros › Contactos (cfg-maestros). */
export async function cfgContactos(): Promise<CfgContactos> {
  const [ncf_con_rnc, ncf_sin_rnc, dias_credito, limite_credito, moneda, rnc_proveedor, padron, cedula_dudosa] = await Promise.all([
    cfgTexto('cto_ncf_con_rnc', 'B01'), cfgTexto('cto_ncf_sin_rnc', 'B02'), cfgNum('cto_dias_credito', 0, 0, 365), cfgNum('cto_limite_credito', 0, 0, 999_999_999),
    cfgTexto('cto_moneda', 'DOP'), cfgBool('cto_rnc_proveedor', false), cfgBool('cto_padron', true), cfgBool('cto_cedula_dudosa', true)]);
  return { ncf_con_rnc, ncf_sin_rnc, dias_credito, limite_credito, moneda, rnc_proveedor, padron, cedula_dudosa };
}

export async function listarContactos(q: Quien, sp: URLSearchParams): Promise<PaginaContactos> {
  exigir(q);
  const v = (Object.keys(DE_VISTA) as VistaContactos[]).includes(sp.get('vista') as VistaContactos) ? sp.get('vista') as VistaContactos : 'todos';
  const t = (sp.get('q') ?? '').trim().slice(0, 80), page = Math.max(1, Number(sp.get('p')) || 1);
  const busca = t ? `AND (sistema.sin_tildes(c.nombre || ' ' || coalesce(c.nombre_comercial, '') || ' ' || coalesce(c.correo, '') || ' ' || coalesce(c.persona_contacto, '')) ILIKE '%' || sistema.sin_tildes(:t) || '%'
    OR regexp_replace(coalesce(c.rnc, '') || ' ' || coalesce(c.telefono, ''), '\\D', '', 'g') LIKE '%' || nullif(:td, '') || '%')` : '';
  // El RNC y el teléfono se comparan por dígitos solo si lo buscado es un número (≥ 3 cifras): «Farmacia 24 horas» no trae
  // a todo el que tenga «24» en el teléfono (prueba e2e 61, 26-dic-2026).
  const td = /^[\d\s()+.-]+$/.test(t) && t.replace(/\D/g, '').length >= 3 ? t.replace(/\D/g, '') : '';
  const base = `FROM finanzas.contactos c WHERE c.deleted_at IS NULL`;
  const total = await num(`SELECT count(*) ${base} AND ${DE_VISTA[v]} ${busca}`, { t, td });
  const items = await sel<Contacto>(`SELECT ${FILA} ${base} AND ${DE_VISTA[v]} ${busca} ORDER BY lower(sistema.sin_tildes(c.nombre)) LIMIT ${POR_PAG} OFFSET :o`, { t, td, o: (page - 1) * POR_PAG });
  const cuenta = await sel<{ k: VistaContactos; n: number }>((Object.entries(DE_VISTA) as [VistaContactos, string][])
    .map(([k, w]) => `SELECT '${k}' AS k, count(*)::int AS n ${base} AND ${w}`).join(' UNION ALL '));
  const vistas = Object.fromEntries(cuenta.map((x) => [x.k, x.n])) as Record<VistaContactos, number>;
  const empresasSinVincular = await num(`SELECT count(*) FROM ocupacional.empresas e WHERE e.deleted_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM finanzas.contactos c WHERE c.empresa_id = e.id AND c.deleted_at IS NULL)`).catch(() => 0);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / POR_PAG)), vistas, empresasSinVincular, cfg: await cfgContactos() };
}
