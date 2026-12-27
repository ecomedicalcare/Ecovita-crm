import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { reabrirAsistencia, verCierre } from '@/modulos/ponche/cierre';
import { cerrarAsistencia } from '@/modulos/ponche/cierre-escribir';
import { exportarAsistencia } from '@/modulos/ponche/exportar';
import { verHorarios } from '@/modulos/ponche/horarios-leer';
import { listarMarcas, verFoto, verHoy } from '@/modulos/ponche/hoy';
import { borrarPin } from '@/modulos/ponche/kiosco';
import { revisarAjuste, revisarDispositivo, revisarMarca } from '@/modulos/ponche/ajustes';
import { crearTableta, quitarTableta, verTabletas } from '@/modulos/ponche/tabletas';
import { verRelojes } from '@/modulos/ponche/relojes';
import { borrarReloj, cambiarLlave, descartarSinDueno, guardarCodigo, guardarReloj, importarArchivo } from '@/modulos/ponche/relojes-escribir';
import { asignarTurno, borrarTurno, guardarConfig, guardarSede, guardarTurno, quitarTurno } from '@/modulos/ponche/horarios-escribir';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/ponche/:accion — Ponche (pon-1, pon-2a, pon-3a, pon-4a, pon-4b): lo ve quien ve Nómina; cada escritura exige puede_gestionar_ponche. */
export const GET = conAuth<P>('puede_ver_nomina', async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const s = new URL(req.url).searchParams;
  if (accion === 'foto') return verFoto(q, s, peticionDe(req));
  if (accion === 'exportar') return exportarAsistencia(q, s, peticionDe(req)); // pon-4b (A12)
  const r: Record<string, () => Promise<unknown>> = { horarios: () => verHorarios(q), hoy: () => verHoy(q), marcas: () => listarMarcas(q, s), cierre: () => verCierre(q, s), relojes: () => verRelojes(q), tabletas: () => verTabletas(q) };
  const hacer = Object.hasOwn(r, accion) ? r[accion] : undefined;
  if (!hacer) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await hacer(), SIN_CACHE);
});

export const POST = conAuth<P>('puede_ver_nomina', async (req, ctx, { accion }) => {
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = {
    turno: () => guardarTurno(q, i, p), 'borrar-turno': () => borrarTurno(q, i, p), asignar: () => asignarTurno(q, i, p), 'quitar-turno': () => quitarTurno(q, i, p),
    sede: () => guardarSede(q, i, p), reglas: () => guardarConfig(q, i, p),
    'revisar-ajuste': () => revisarAjuste(q, i, p), 'revisar-dispositivo': () => revisarDispositivo(q, i, p), 'revisar-marca': () => revisarMarca(q, i, p), 'borrar-pin': () => borrarPin(q, i, p),
    'cerrar-asistencia': () => cerrarAsistencia(q, i, p), 'reabrir-asistencia': () => reabrirAsistencia(q, i, p),
    // pon-5: el enlace propio de la tablet, por sede
    'tableta-crear': () => crearTableta(q, i, p), 'tableta-quitar': () => quitarTableta(q, i, p),
    // pon-3a: relojes de cualquier marca
    reloj: () => guardarReloj(q, i, p), 'reloj-llave': () => cambiarLlave(q, i, p), 'reloj-borrar': () => borrarReloj(q, i, p),
    'reloj-codigo': () => guardarCodigo(q, i, p), 'reloj-descartar': () => descartarSinDueno(q, i, p), 'reloj-importar': () => importarArchivo(q, i, p),
  };
  const hacer = Object.hasOwn(w, accion) ? w[accion] : undefined;
  if (!hacer) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await hacer(), SIN_CACHE);
});
