import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { leerYAnotar } from '@/modulos/acceso/vistas-clinicas';
import { citasPaciente, cie10, consulta, meds } from '@/modulos/historia/buscar';
import { opciones, quien } from '@/modulos/historia/comun';
import { adendaAgregar, consultaEliminar, consultaGuardar, consultaReabrir } from '@/modulos/historia/consulta-escribir';
import {
  alergiaGuardar, crearHc, guardarAntecedentes, guardarGenerales, marcarNoAplica, quitar, tratamientoEstado, tratamientoGuardar, vacunaGuardar,
} from '@/modulos/historia/escribir';
import { expediente } from '@/modulos/historia/expediente';
import { firmaConsulta } from '@/modulos/historia/firmaPdf';
import { buscarPacientes, listar } from '@/modulos/historia/lista';
import { resumen } from '@/modulos/historia/resumen';
import { catalogoGuardar, catalogoQuitar, catalogoVacunas, puedeCatalogo } from '@/modulos/historia/vacunasCatalogo';
import { hoyRd } from '@/modulos/historia/util';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/historia/:accion — lecturas de Historia clínica. */
export const GET = conAuth<P>('puede_ver_historia_clinica', async (req, ctx, { accion }) => {
  const s = new URL(req.url).searchParams;
  const n = (k: string) => Number(s.get(k)) || 0;
  const q = await quien(ctx);
  const r: Record<string, () => Promise<unknown>> = {
    opciones: () => opciones(q, hoyRd()),
    resumen: () => resumen(q),
    listar: () => listar(q, { filtro: s.get('filtro') ?? 'todos', q: (s.get('q') ?? '').trim().slice(0, 100), medico: n('medico'), orden: s.get('orden') ?? 'reciente', p: n('p') || 1 }),
    pacientes: async () => ({ rows: await buscarPacientes(s.get('q') ?? '', n('id')) }),
    expediente: () => leerYAnotar(ctx.usuarioId, 'historia_ver', peticionDe(req), expediente(q, n('id'), n('paciente_id')), (d) => d.hc.id),
    consulta: () => leerYAnotar(ctx.usuarioId, 'consulta_ver', peticionDe(req), consulta(q, n('id')), () => n('id')),
    firma_consulta: async () => ({ firma: await firmaConsulta(n('id')) }),
    cie10: async () => ({ rows: await cie10(s.get('q') ?? '') }),
    meds: async () => ({ rows: await meds(s.get('q') ?? '') }),
    citas_paciente: async () => ({ rows: await citasPaciente(n('paciente_id')) }),
    // Catálogo de vacunas (las inactivas solo para quien lo edita)
    vacunas_catalogo: async () => ({ rows: await catalogoVacunas(s.get('todas') === '1' && puedeCatalogo(q)), editar: puedeCatalogo(q) }),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/historia/:accion — escrituras (cada una revisa su permiso y queda en la bitácora). */
export const POST = conAuth<P>('puede_ver_historia_clinica', async (req, ctx, { accion }) => {
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  const q = await quien(ctx);
  const p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = {
    crear_hc: () => crearHc(q, i, p),
    guardar_generales: () => guardarGenerales(q, i, p),
    guardar_antecedentes: () => guardarAntecedentes(q, i, p),
    alergia_guardar: () => alergiaGuardar(q, i, p),
    alergia_eliminar: () => quitar(q, 'alergia', i, p),
    alergia_restaurar: () => quitar(q, 'alergia', i, p, true),
    vacuna_guardar: () => vacunaGuardar(q, i, p),
    vacuna_eliminar: () => quitar(q, 'vacuna', i, p),
    vacuna_restaurar: () => quitar(q, 'vacuna', i, p, true),
    vacuna_catalogo_guardar: () => catalogoGuardar(q, i, p),
    vacuna_catalogo_quitar: () => catalogoQuitar(q, i, p),
    tratamiento_guardar: () => tratamientoGuardar(q, i, p),
    tratamiento_estado: () => tratamientoEstado(q, i, p),
    no_aplica: () => marcarNoAplica(q, i, p),
    consulta_guardar: () => consultaGuardar(q, i, p),
    consulta_eliminar: () => consultaEliminar(q, i, p),
    consulta_reabrir: () => consultaReabrir(q, i, p),
    adenda_agregar: () => adendaAgregar(q, i, p),
  };
  if (!w[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await w[accion](), SIN_CACHE);
});
