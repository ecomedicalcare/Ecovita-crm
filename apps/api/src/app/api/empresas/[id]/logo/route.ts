import { conAuth } from '@/lib/auth/guard';
import { TOPE_IMAGEN, imagenSchema, leerCon } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { quitarLogo, subirLogo } from '@/modulos/empresas/extra';

export const runtime = 'nodejs';
const idDe = (v: string) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, 'ID inválido.', 'id_invalido'); return n; };

/** POST /api/empresas/:id/logo { b64 } — subir el logo (superadmin) · DELETE — quitarlo. */
export const POST = conAuth<{ id: string }>('puede_ver_empresas', async (req, ctx, params) =>
  json(await subirLogo({ uid: ctx.usuarioId, claims: ctx.claims }, idDe(params.id), await leerCon(req, imagenSchema, TOPE_IMAGEN), peticionDe(req))));
export const DELETE = conAuth<{ id: string }>('puede_ver_empresas', async (req, ctx, params) =>
  json(await quitarLogo({ uid: ctx.usuarioId, claims: ctx.claims }, idDe(params.id), peticionDe(req))));
