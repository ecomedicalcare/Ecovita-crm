import { PERFILES_DASH, PERMISOS_BLOQUE_DASH, esPerfilDash, perfilDeRol, esSuperAdmin, type BloqueDash, type DatosDash, type DatosRep, type Hallazgo, type ModuloDashId } from '@ecovita/shared';
import { puede, type Quien } from '../agenda/comun';
import { clavesSerie, rangoRep } from '../reportes/rango';
import { bloqueAgendaDash, hoyDeMedico, medicoDeUsuario } from './agenda';
import { miPanel, vistaDe } from './panel';
import { cfgNum } from '../acceso/config';
import { alertasDash } from './alertas';
import { bloque, enCache, ttl } from './cache';
import { bloqueFinanzasDash } from './finanzas';
import { CONECTADOS, POR_USUARIO, conectadosDash } from './conectados';
import { modulosDash } from './modulos';

/**
 * dash-2 · Datos del Dashboard (dashboard-data.php), una sola petición:
 * - cada bloque se calcula SOLO si el usuario tiene su permiso (`PERMISOS_BLOQUE_DASH`); lo que no puede ver ni se consulta;
 * - los bloques corren en paralelo, cada uno con su tope y su caché corta; si uno falla, ese sale con su error y el resto
 *   se ve (la pantalla ofrece «Reintentar» solo en ese);
 * - el perfil (orden y foco) sale del rol o de «Ver como» (`puede_dashboard_ver_como`); nunca cambia los datos;
 * - devuelve los tiempos de cada bloque para el encabezado Server-Timing (auditoría final D5).
 */
const MODULOS: ModuloDashId[] = ['pacientes', 'medicos', 'empresas', 'evaluacion', 'notas', 'documentos', 'items', 'certificados', 'pacs', 'recetas',
  'ars', 'ventas', 'compras', 'inventario', 'contabilidad', 'historia', 'tareas'];

export async function datosDash(q: Quien, g: URLSearchParams): Promise<{ datos: DatosDash; tiempos: Record<string, number> }> {
  const tiene = (ps: readonly string[]) => ps.some((p) => puede(q, p as never));
  const R = rangoRep(g.get('rango'), g.get('desde'), g.get('hasta')), keys = clavesSerie(R.desde, R.hasta_calc, R.agrupar);
  // La vista que Gestionar usuario le fijó manda sobre la de su rol (dash-5)
  const propio = (await vistaDe(q.uid)) ?? perfilDeRol(q.claims.rol), verComo = puede(q, 'puede_dashboard_ver_como');
  const pedido = g.get('vista');
  const perfil = verComo && esPerfilDash(pedido) ? pedido : propio;

  const P = {
    agenda: tiene(PERMISOS_BLOQUE_DASH.agenda), finanzas: tiene(PERMISOS_BLOQUE_DASH.finanzas),
    graficos: puede(q, 'puede_ver_graficos'), estadisticas: puede(q, 'puede_ver_estadisticas'),
    modulos: MODULOS.filter((m) => tiene(PERMISOS_BLOQUE_DASH[m])),
  };
  // Los del perfil primero, el resto en su orden (como renderModulos del PHP)
  const pri = PERFILES_DASH[perfil].modulos;
  P.modulos.sort((a, b) => (pri.indexOf(a) + 1 || 99) - (pri.indexOf(b) + 1 || 99));

  const ms = ttl(R.hasta_calc, R.hoy), base = `${R.desde}:${R.hasta}:${R.hasta_calc}`, fallas: string[] = [];
  // Agenda y Dinero llenan también los KPIs y hallazgos del período: viajan junto con el bloque guardado en el caché.
  const conKpis = <T>(clave: string, fn: (k: DatosRep['kpis'], h: Hallazgo[]) => Promise<T>) => bloque(() => enCache(`${clave}:${base}`, ms, async () => {
    const k: DatosRep['kpis'] = {}, h: Hallazgo[] = [];
    return { d: await fn(k, h), k, h };
  }));
  const [agenda, finanzas, modulos] = await Promise.all([
    P.agenda ? conKpis('agenda', (k, h) => bloqueAgendaDash(R, keys, k, h)) : null,
    P.finanzas ? conKpis('finanzas', (k, h) => bloqueFinanzasDash(R, keys, k, h)) : null,
    P.modulos.length ? bloque(async () => {
      // Los del PHP y los compartidos de Ecognia van al caché; Tareas y Contabilidad son de cada usuario
      const php = P.modulos.filter((m) => !CONECTADOS[m]), comp = P.modulos.filter((m) => CONECTADOS[m] && !POR_USUARIO.includes(m));
      const suyos = P.modulos.filter((m) => POR_USUARIO.includes(m));
      const [a, b, c] = await Promise.all([
        php.length ? enCache(`modulos:${base}:${php.join(',')}`, ms, () => modulosDash(R, php, fallas)) : [],
        comp.length ? enCache(`conectados:${base}:${comp.join(',')}`, ms, () => conectadosDash(R, q, comp, fallas)) : [],
        suyos.length ? conectadosDash(R, q, suyos, fallas) : [],
      ]);
      const todos = [...a, ...b, ...c];
      return P.modulos.map((id) => todos.find((m) => m.id === id)!).filter(Boolean);
    }) : null,
  ]);
  const solo = <T>(b: BloqueDash<{ d: T }> | null): BloqueDash<T> | null => (b === null ? null : b.ok ? { ok: true, d: b.d.d, ms: b.ms } : b);
  let ag = solo(agenda);
  const fi = solo(finanzas);
  // «Mi consulta» (dash-4): un médico ve primero SUS citas de hoy y próximas; con «Todas» (mios=0), las de la clínica
  const medico = P.agenda && perfil === 'medico' ? await medicoDeUsuario(q.uid) : null;
  const mios = !!medico && g.get('mios') !== '0';
  if (ag?.ok && medico && mios) ag = { ...ag, d: { ...ag.d, ...(await hoyDeMedico(R, medico)) } };
  const alertas = await alertasDash(ag?.ok ? ag.d : null, modulos?.ok ? modulos.d : [], P.finanzas).catch(() => []);
  const datos: DatosDash = {
    generado: new Date().toISOString(), rango: R, keys,
    perfil: { id: perfil, propio, ver_como: verComo },
    permisos: P,
    kpis: { ...(agenda?.ok ? agenda.d.k : {}), ...(finanzas?.ok ? finanzas.d.k : {}) },
    hallazgos: [...(agenda?.ok ? agenda.d.h : []), ...(finanzas?.ok ? finanzas.d.h : [])],
    agenda: ag, finanzas: fi, modulos, alertas, mios: { disponible: !!medico, activo: mios },
    mi_panel: await miPanel(q.uid, puede(q, 'puede_personalizar_dashboard')),
    metas: await metasDash(),
  };
  if (esSuperAdmin(q.claims.rol)) {
    const diag = [...fallas];
    for (const [n, b] of [['Agenda', agenda], ['Dinero', finanzas], ['Módulos', modulos]] as const) if (b && !b.ok) diag.push(`${n}: ${b.error}`);
    if (diag.length) datos.diagnostico = diag;
  }
  const tiempos: Record<string, number> = {};
  for (const [n, b] of [['agenda', agenda], ['finanzas', finanzas], ['modulos', modulos]] as const) if (b) tiempos[n] = b.ms;
  return { datos, tiempos };
}

/** Metas del panel (Configuraciones › Mi empresa › Metas del panel): 0 = sin meta. */
async function metasDash(): Promise<DatosDash['metas']> {
  const m = async (k: string, max: number) => (await cfgNum(k, 0, 0, max).catch(() => 0)) || null;
  return { citas_dia: await m('dash_meta_citas_dia', 2000), inasistencia: await m('dash_meta_inasistencia', 100), ingreso_mes: await m('dash_meta_ingreso_mes', 999_999_999),
    ocupacion: await m('dash_meta_ocupacion', 100), informe_horas: await m('dash_meta_informe_horas', 720) };
}
