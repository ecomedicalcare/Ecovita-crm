import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { cacheCorta } from '@/lib/cacheCorta';
import { opcionesPacientes } from '@/modulos/pacientes/stats';

export const runtime = 'nodejs';

/** GET /api/pacientes/opciones — seguros y empresas para los filtros, y cuántos hay en la papelera. */
export const GET = conAuth('puede_ver_pacientes', async () => json(await cacheCorta('pacientes:opciones', 60_000, opcionesPacientes), { headers: { 'Cache-Control': 'no-store, private' } }));
