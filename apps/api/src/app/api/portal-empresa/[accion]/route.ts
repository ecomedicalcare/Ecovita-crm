import { nominaPortalSchema, portalCanjearSchema, portalEntrarSchema } from '@ecovita/shared';
import type { z, ZodTypeAny } from 'zod';
import { HttpError, json, responderError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { certificadoPortal, dineroPortal, empleadosPortal, yoPortal } from '@/modulos/portal-empresa/leer';
import { enviadasPortal, recibirNomina } from '@/modulos/portal-empresa/nomina';
import { canjearEnlace, pedirEnlacePortal, quienPortal, salirPortal } from '@/modulos/portal-empresa/sesion';

export const runtime = 'nodejs';
const H = { headers: { 'Cache-Control': 'no-store, private', 'X-Robots-Tag': 'noindex, nofollow' } };

/**
 * Portal de la empresa (empresas-7). Sin la sesión del CRM: entrar y canjear son públicos (enlace por correo); lo demás
 * pide la cookie del portal (quienPortal), que fija la empresa. Una cuenta del portal nunca llega a las rutas del CRM.
 */
function validar<S extends ZodTypeAny>(esquema: S, b: unknown): z.infer<S> {
  const r = esquema.safeParse(b);
  if (!r.success) throw new HttpError(400, r.error.issues[0]?.message ?? 'Datos inválidos.', 'datos_invalidos');
  return r.data;
}

/** GET /api/portal/yo · empleados · dinero · nominas · certificado?id= */
export async function GET(req: Request, { params }: { params: Promise<{ accion: string }> }) {
  try {
    const { accion } = await params, s = new URL(req.url).searchParams;
    const q = await quienPortal();
    const r: Record<string, () => Promise<unknown>> = {
      yo: () => yoPortal(q), empleados: () => empleadosPortal(q, s), dinero: () => dineroPortal(q), nominas: () => enviadasPortal(q),
      certificado: () => {
        const id = Number(s.get('id'));
        if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Certificado inválido.', 'id_invalido');
        return certificadoPortal(q, id, peticionDe(req));
      },
    };
    if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
    return json(await r[accion](), H);
  } catch (e) {
    return responderError(e, 'portal');
  }
}

/** POST /api/portal/entrar {correo} · canjear {token} · salir · nomina {archivo, filas} */
export async function POST(req: Request, { params }: { params: Promise<{ accion: string }> }) {
  try {
    const { accion } = await params, p = peticionDe(req);
    const b = (await req.json().catch(() => ({}))) as unknown;
    const r: Record<string, () => Promise<unknown>> = {
      entrar: () => pedirEnlacePortal(validar(portalEntrarSchema, b).correo, p),
      canjear: () => canjearEnlace(validar(portalCanjearSchema, b).token, p),
      salir: () => salirPortal(),
      nomina: async () => recibirNomina(await quienPortal(), validar(nominaPortalSchema, b), p),
    };
    if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
    return json(await r[accion](), H);
  } catch (e) {
    return responderError(e, 'portal');
  }
}
