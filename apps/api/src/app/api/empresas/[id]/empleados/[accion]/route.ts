import { importarNominaSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { exigir, permisosEmp } from '@/modulos/empresas/acceso';
import { filtrosDe, listarEmpleados } from '@/modulos/empresas/empleados';
import { bajaEmpleado, editarEmpleado, empleadoSchema } from '@/modulos/empresas/empleados-escribir';
import { deshacerLote, importarNomina, lotesNomina } from '@/modulos/empresas/nomina';
import { revisarNomina } from '@/modulos/empresas/nomina-revisar';
import { cerrarRecibida, filasRecibida } from '@/modulos/portal-empresa/nomina';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { id: string; accion: string };
const num = (v: unknown, campo: string) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `${campo} inválido.`, 'id_invalido'); return n; };

/** GET /api/empresas/:id/empleados/listar (tabla y KPI) · /lotes (importaciones). Ver la tabla pide además ver pacientes. */
export const GET = conAuth<P>('puede_ver_empresas', async (req, ctx, { id, accion }) => {
  const e = num(id, 'ID'), q = { uid: ctx.usuarioId, claims: ctx.claims };
  exigir(permisosEmp(q).pacientes, 'No tienes permiso para ver los empleados (pacientes).');
  const s = new URL(req.url).searchParams;
  const r: Record<string, () => Promise<unknown>> = { listar: () => listarEmpleados(e, filtrosDe(s)), lotes: () => lotesNomina(e) };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/empresas/:id/empleados/previa · importar · deshacer · editar · baja · alta (quien edita la empresa). */
export const POST = conAuth<P>('puede_ver_empresas', async (req, ctx, { id, accion }) => {
  const e = num(id, 'ID'), q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  exigir(permisosEmp(q).editar, 'Solo quien edita empresas puede cambiar sus empleados.');
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const nomina = () => { const r = importarNominaSchema.safeParse(b); if (!r.success) throw new HttpError(400, r.error.issues[0]?.message ?? 'Datos inválidos.', 'datos_invalidos'); return r.data; };
  const r: Record<string, () => Promise<unknown>> = {
    previa: async () => { const { existentes: _x, ...v } = await revisarNomina(e, nomina().filas); return v; },
    importar: async () => {
      const d = nomina();
      if (d.recibida) await filasRecibida(e, d.recibida); // sigue por revisar y es de esta empresa
      const r = await importarNomina(ctx.usuarioId, e, d, p);
      if (d.recibida) await cerrarRecibida(ctx.usuarioId, e, d.recibida, 'aplicada', p);
      return r;
    },
    deshacer: () => deshacerLote(ctx.usuarioId, e, num(b.lote, 'Lote'), p),
    editar: () => {
      const d = empleadoSchema.safeParse(b);
      if (!d.success) throw new HttpError(400, d.error.issues[0]?.message ?? 'Datos inválidos.', 'datos_invalidos');
      return editarEmpleado(ctx.usuarioId, e, num(b.empleado, 'Empleado'), d.data, p);
    },
    baja: () => bajaEmpleado(ctx.usuarioId, e, num(b.empleado, 'Empleado'), false, p),
    alta: () => bajaEmpleado(ctx.usuarioId, e, num(b.empleado, 'Empleado'), true, p),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});
