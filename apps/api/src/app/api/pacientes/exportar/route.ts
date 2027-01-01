import { filtrosPacientesSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { exigirConfirmacion } from '@/modulos/acceso/confirmacion';
import { peticionDe } from '@/modulos/acceso/peticion';
import { registrarLog } from '@/modulos/perfil/registro';
import { csv } from '@/modulos/pacientes/rapido';

export const runtime = 'nodejs';

/** GET /api/pacientes/exportar?<filtros> — CSV del filtro actual (accion=exportar_csv). */
export const GET = conAuth('puede_ver_pacientes', async (req, ctx) => {
  const { usuarioId } = ctx;
  await exigirConfirmacion(req, ctx);
  const f = filtrosPacientesSchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  const ahora = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Santo_Domingo', dateStyle: 'short', timeStyle: 'medium' }).format(new Date()).replace(/[-: ]/g, '').replace(/^(\d{8})/, '$1_');
  const texto = await csv(f);
  // Auditoría H-05: la extracción de datos de pacientes queda en la bitácora (quién, cuántos, con qué filtros)
  const n = Math.max(0, texto.split('\r\n').length - 2);
  const filtros = Object.entries(f).filter(([, v]) => v !== undefined && v !== '' && v !== null).map(([k, v]) => `${k}=${String(v).slice(0, 40)}`).join(', ');
  await registrarLog(usuarioId, 'exportar_csv', 'pacientes', `Exportación CSV de ${n} paciente(s)${filtros ? ` · ${filtros}` : ''}`, peticionDe(req));
  return new Response(texto, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="pacientes_${ahora}.csv"`, 'Cache-Control': 'no-store, private' },
  });
});
