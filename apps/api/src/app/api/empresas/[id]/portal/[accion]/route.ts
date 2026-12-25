import { portalUsuarioSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { exigir, permisosEmp } from '@/modulos/empresas/acceso';
import { activarCuenta, agregarCuenta, cuentasPortal, enlaceCuenta, quitarCuenta } from '@/modulos/portal-empresa/cuentas';
import { cerrarRecibida, filasRecibida, nominasRecibidas } from '@/modulos/portal-empresa/nomina';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { id: string; accion: string };
const num = (v: unknown, campo: string) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `${campo} inválido.`, 'id_invalido'); return n; };

/**
 * Portal de la empresa desde su ficha (empresas-7): cuentas de RR. HH. y nóminas recibidas. Lo maneja quien edita
 * empresas (lo mismo que importar la nómina).
 */
export const GET = conAuth<P>('puede_ver_empresas', async (req, ctx, { id, accion }) => {
  const e = num(id, 'ID'), q = { uid: ctx.usuarioId, claims: ctx.claims };
  exigir(permisosEmp(q).editar, 'Solo quien edita empresas maneja su portal.');
  const s = new URL(req.url).searchParams;
  const r: Record<string, () => Promise<unknown>> = {
    cuentas: () => cuentasPortal(e), recibidas: () => nominasRecibidas(e), recibida: () => filasRecibida(e, num(s.get('n'), 'Nómina')),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST agregar {nombre, correo} · enlace · activar · desactivar · quitar {cuenta} · descartar {nomina} */
export const POST = conAuth<P>('puede_ver_empresas', async (req, ctx, { id, accion }) => {
  const e = num(id, 'ID'), q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req), u = ctx.usuarioId;
  exigir(permisosEmp(q).editar, 'Solo quien edita empresas maneja su portal.');
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const r: Record<string, () => Promise<unknown>> = {
    agregar: () => {
      const d = portalUsuarioSchema.safeParse(b);
      if (!d.success) throw new HttpError(400, d.error.issues[0]?.message ?? 'Datos inválidos.', 'datos_invalidos');
      return agregarCuenta(u, e, d.data, p);
    },
    enlace: () => enlaceCuenta(u, e, num(b.cuenta, 'Cuenta'), p),
    activar: () => activarCuenta(u, e, num(b.cuenta, 'Cuenta'), true, p),
    desactivar: () => activarCuenta(u, e, num(b.cuenta, 'Cuenta'), false, p),
    quitar: () => quitarCuenta(u, e, num(b.cuenta, 'Cuenta'), p),
    descartar: () => cerrarRecibida(u, e, num(b.nomina, 'Nómina'), 'descartada', p),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});
