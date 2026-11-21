import { filtrosPacientesSchema } from '@ecovita/shared';
import { pacienteSchema, tienePermiso } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { peticionDe } from '@/modulos/acceso/peticion';
import { crearPaciente } from '@/modulos/pacientes/guardar';
import { json } from '@/lib/http';
import { listarPacientes } from '@/modulos/pacientes/lista';

export const runtime = 'nodejs';

/** GET /api/pacientes?q&chip&sexo&edad&seguro&empresa&desde&hasta&orden&page — lista de activos (accion=listar). */
export const GET = conAuth('puede_ver_pacientes', async (req) => {
  const f = filtrosPacientesSchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  return json(await listarPacientes(f), { headers: { 'Cache-Control': 'no-store, private' } });
});

/** POST /api/pacientes — alta (crear_paciente y crear_paciente_ajax): devuelve el id o las coincidencias si ya existe. */
export const POST = conAuth('puede_crear_pacientes', async (req, { usuarioId, claims }) => {
  const d = pacienteSchema.safeParse(await req.json().catch(() => ({})));
  if (!d.success) return json({ success: false, error: d.error.issues[0]?.message ?? 'Revisa los datos.' });
  return json(await crearPaciente(usuarioId, d.data, tienePermiso(claims.permisos, claims.rol, 'puede_editar_citas'), peticionDe(req),
    tienePermiso(claims.permisos, claims.rol, 'puede_crear_historia_clinica')));
});
