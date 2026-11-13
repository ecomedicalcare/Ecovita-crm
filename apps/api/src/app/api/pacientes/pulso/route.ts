import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { pulsoPacientes } from '@/modulos/pacientes/stats';

export const runtime = 'nodejs';

/** GET /api/pacientes/pulso — latido liviano para el «en vivo» (accion=pulso). */
export const GET = conAuth('puede_ver_pacientes', async () => json(await pulsoPacientes(), { headers: { 'Cache-Control': 'no-store, private' } }));
