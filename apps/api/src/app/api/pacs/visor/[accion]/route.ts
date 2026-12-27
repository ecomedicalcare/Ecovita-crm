import { HttpError, json, responderError } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { peticionDe } from '@/modulos/acceso/peticion';
import { registrarLog } from '@/modulos/perfil/registro';
import { decidir } from '@/modulos/pacs/visor-nube/decidir';
import { buscadorPg, servicioValido } from '@/modulos/pacs/visor-nube/validar';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type Ctx = { params: Promise<{ accion: string }> };

/**
 * POST /api/pacs/visor/validar — pacs-d6. Pública a propósito (no hay usuario): solo la llama el servidor del visor en
 * la nube, con la clave de servicio (VISOR_CLAVE_SERVICIO). Contesta si una clave del visor o del puente abre ese pedido.
 * Sin clave de servicio configurada responde 404, como si no existiera.
 */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const { accion } = await params, p = peticionDe(req);
    if (accion !== 'validar') throw new HttpError(404, 'Acción no reconocida.', 'accion');
    if (!servicioValido(req)) {
      if (await permitir(`pacs-visor-rechazo:${p.ip}`, 1, 3600)) await registrarLog(0, 'pacs_visor_servicio_rechazado', 'pacs', `Llamada al validador del visor rechazada desde ${p.ip}`, p);
      throw new HttpError(404, 'Acción no reconocida.', 'accion');
    }
    // Orthanc guarda cada «sí» 60 s; este tope solo frena un servidor descontrolado.
    if (!(await permitir(`pacs-visor-validar:${p.ip}`, 3000, 60))) throw new HttpError(429, 'Demasiadas consultas: espera un minuto.', 'limite');
    return json(await decidir(await req.json().catch(() => null), buscadorPg), SIN_CACHE);
  } catch (e) { return responderError(e, 'pacs/visor'); }
}
