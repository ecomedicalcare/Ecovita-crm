import { PERFILES_DASH, PERMISOS_BLOQUE_DASH, esPerfilDash, otorgadasDe, sanearOtorgadas, esSuperAdmin, type BloqueDash, type DatosDash, type DatosRep, type Hallazgo, type ModuloDash, type ModuloDashId, type PerfilDash, type TarjetaPanel } from '@ecovita/shared';
import { puede, type Quien } from '../agenda/comun';
import { clavesSerie, rangoRep } from '../reportes/rango';
import { bloqueAgendaDash } from './agenda';
import { panelMedico } from './medico';
import { panelRecepcion } from './recepcion';
import { miPanel, panelDe, panelDelPerfil } from './panel';
import { cfgNum } from '../acceso/config';
import { alertasDash } from './alertas';
import { bloque, enCache, ttl } from './cache';
import { bloqueFinanzasDash } from './finanzas';
import { CONECTADOS, POR_USUARIO, conectadosDash } from './conectados';
import { modulosDash } from './modulos';
import { alertasEcf } from './alertas';
import { bloqueEcf } from './ecf';

const GRAV = { danger: 0, warning: 1, info: 2 } as const;

/**
 * dash-2 · Datos del Dashboard, una sola petición:
 * - cada bloque se calcula SOLO si el usuario tiene su permiso (`PERMISOS_BLOQUE_DASH`); lo que no puede ver ni se consulta;
 * - los bloques corren en paralelo, cada uno con su tope y su caché corta; si uno falla, ese sale con su error y el resto
 * se ve (la pantalla ofrece «Reintentar» solo en ese);
 * - el perfil (orden y foco) sale del rol o de «Ver como» (`puede_dashboard_ver_como`); nunca suma datos. El del médico (con-5)
 *   y el de Recepción (con-7) solo traen sus tarjetas, sin consultar ningún bloque del centro;
 * - de esos bloques, solo se consultan los de las tarjetas que el superadmin otorgó (con-6);
 * - devuelve los tiempos de cada bloque para el encabezado Server-Timing (auditoría final D5).
 */
const MODULOS: ModuloDashId[] = ['pacientes', 'medicos', 'empresas', 'evaluacion', 'notas', 'documentos', 'items', 'certificados', 'pacs', 'recetas',
  'ars', 'ventas', 'compras', 'inventario', 'contabilidad', 'historia', 'tareas'];

export async function datosDash(q: Quien, g: URLSearchParams, solo?: readonly TarjetaPanel[]): Promise<{ datos: DatosDash; tiempos: Record<string, number> }> {
  const tiene = (ps: readonly string[]) => ps.some((p) => puede(q, p as never));
  const R = rangoRep(g.get('rango'), g.get('desde'), g.get('hasta')), keys = clavesSerie(R.desde, R.hasta, R.agrupar);
  // La gráfica de citas muestra todo el período (como el PHP); el dinero y las tendencias de módulos llegan hasta hoy.
  const keysHoy = clavesSerie(R.desde, R.hasta_calc, R.agrupar);
  // La vista que Gestionar usuario le fijó manda sobre la de su rol (dash-5)
  const { propio, otorgadas: suyas } = await panelDe(q.uid, q.claims.rol), verComo = puede(q, 'puede_dashboard_ver_como');
  const pedido = g.get('vista');
  // El superadmin ve su panel entero; en «Ver como», lo que ve ese perfil. A los demás, «Ver como» no les da tarjetas que
  // no tengan (con-6), propias o heredadas: sin ninguna en común, se queda en su panel. La TV pone las suyas (tv.ts)
  const esSuper = esSuperAdmin(q.claims.rol), delPropio = esSuper || solo ? null : await panelDelPerfil(propio);
  const limite = esSuper ? null : sanearOtorgadas(propio, suyas) ?? sanearOtorgadas(propio, delPropio);
  let perfil: PerfilDash = propio, otorgadas = solo ? [...solo] : otorgadasDe(propio, esSuper ? null : suyas, delPropio);
  if (!solo && verComo && esPerfilDash(pedido) && pedido !== propio) {
    const suyasAhi = otorgadasDe(pedido, esSuper ? null : suyas, await panelDelPerfil(pedido)).filter((t) => !limite || limite.includes(t));
    if (suyasAhi.length) { perfil = pedido; otorgadas = suyasAhi; }
  }
  const dadas = (...t: TarjetaPanel[]) => t.some((x) => otorgadas.includes(x));

  const centro = perfil !== 'medico' && perfil !== 'recepcion';
  const P = {
    agenda: centro && dadas('pulso', 'principal', 'calor', 'explora') && tiene(PERMISOS_BLOQUE_DASH.agenda), finanzas: centro && dadas('pulso', 'principal', 'explora') && tiene(PERMISOS_BLOQUE_DASH.finanzas), ecf: centro && dadas('ecf') && tiene(PERMISOS_BLOQUE_DASH.ecf),
    graficos: puede(q, 'puede_ver_graficos'), estadisticas: puede(q, 'puede_ver_estadisticas'),
    modulos: MODULOS.filter((m) => centro && dadas(m) && tiene(PERMISOS_BLOQUE_DASH[m])),
  };
  // Las citas dentro de los módulos (Médicos) las decide el permiso, no la tarjeta de la agenda
  const verCitas = centro && tiene(PERMISOS_BLOQUE_DASH.agenda);
  // Los del perfil primero, el resto en su orden (como renderModulos del PHP)
  const pri = PERFILES_DASH[perfil].modulos;
  P.modulos.sort((a, b) => (pri.indexOf(a) + 1 || 99) - (pri.indexOf(b) + 1 || 99));

  const ms = ttl(R.hasta_calc, R.hoy), base = `${R.desde}:${R.hasta}:${R.hasta_calc}`, fallas: string[] = [];
  // Agenda y Dinero llenan también los KPIs y hallazgos del período: viajan junto con el bloque guardado en el caché.
  const conKpis = <T>(clave: string, fn: (k: DatosRep['kpis'], h: Hallazgo[]) => Promise<T>) => bloque(() => enCache(`${clave}:${base}`, ms, async () => {
    const k: DatosRep['kpis'] = {}, h: Hallazgo[] = [];
    return { d: await fn(k, h), k, h };
  }));
  const [agenda, finanzas, modulos, ecf, medico, recepcion] = await Promise.all([
    P.agenda ? conKpis('agenda', (k, h) => bloqueAgendaDash(R, keys, k, h)) : null,
    P.finanzas ? conKpis('finanzas', (k, h) => bloqueFinanzasDash(R, keysHoy, k, h)) : null,
    P.modulos.length ? bloque(async () => {
      // Los del PHP y los compartidos de Ecognia van al caché; Tareas y Contabilidad son de cada usuario
      const php = P.modulos.filter((m) => !CONECTADOS[m]), comp = P.modulos.filter((m) => CONECTADOS[m] && !POR_USUARIO.includes(m));
      const suyos = P.modulos.filter((m) => POR_USUARIO.includes(m));
      // Los KPIs de los módulos son en vivo (pendientes, stock, vencidas): 60 s aunque el período haya cerrado.
      // Lo que falló no se guarda y su falla llega al diagnóstico en cada petición.
      const sinFallas = async (clave: string, fn: (f: string[]) => Promise<ModuloDash[]>) => {
        const f: string[] = [];
        const v = await enCache(clave, 60_000, () => fn(f), () => f.length === 0);
        fallas.push(...f);
        return v;
      };
      const [a, b, c] = await Promise.all([
        php.length ? sinFallas(`modulos:${base}:${verCitas ? 'a' : 'x'}:${php.join(',')}`, (f) => modulosDash(R, php, f, verCitas, keysHoy)) : [],
        comp.length ? sinFallas(`conectados:${base}:${comp.join(',')}`, (f) => conectadosDash(R, q, comp, f)) : [],
        suyos.length ? conectadosDash(R, q, suyos, fallas) : [],
      ]);
      // Lo guardado es de todos: los montos se quitan aquí a quien no ve los totales del centro
      const todos = [...a, ...b, ...c].map((m) => (tiene(PERMISOS_BLOQUE_DASH.finanzas) ? m : { ...m, kpis: m.kpis.filter((x) => x.fmt !== 'money') }));
      return P.modulos.map((id) => todos.find((m) => m.id === id)!).filter(Boolean);
    }) : null,
    P.ecf ? bloque(() => enCache(`ecf:${base}`, 60_000, () => bloqueEcf(R))) : null,
    perfil === 'medico' ? panelMedico(q, g.get('mios') === '0', otorgadas) : null,
    perfil === 'recepcion' ? panelRecepcion(q, otorgadas) : null,
  ]);
  const sinKpis = <T>(b: BloqueDash<{ d: T }> | null): BloqueDash<T> | null => (b === null ? null : b.ok ? { ok: true, d: b.d.d, ms: b.ms } : b);
  const ag = sinKpis(agenda), fi = sinKpis(finanzas), cifras = dadas('pulso', 'principal');
  // Sin «Explorar» otorgada, sus cuentas y movimientos tampoco viajan
  if (fi?.ok && !dadas('explora')) fi.d = { ...fi.d, explora: null };
  // Lo que hay en cajas y bancos sale solo en «Pulso»
  if (fi?.ok && !dadas('pulso')) fi.d = { ...fi.d, disponible: null };
  // Las próximas citas y a quién llamar llevan nombres de pacientes: solo con la tarjeta «Hoy»
  if (ag?.ok && !dadas('principal')) ag.d = { ...ag.d, proximas: [], riesgo: [], puntos: [], pico: null };
  const [alertas, miP, metas] = await Promise.all([
    !centro ? [] : alertasDash(ag?.ok ? ag.d : null, modulos?.ok ? modulos.d : [], P.finanzas).then((a) => [...alertasEcf(ecf?.ok ? ecf.d : null), ...a].sort((x, y) => GRAV[x.nivel] - GRAV[y.nivel])).catch(() => []),
    miPanel(q.uid, puede(q, 'puede_personalizar_dashboard')), metasDash(),
  ]);
  const datos: DatosDash = {
    generado: new Date().toISOString(), rango: R, keys,
    perfil: { id: perfil, propio, ver_como: verComo },
    otorgadas,
    permisos: P,
    kpis: !cifras ? {} : { ...(agenda?.ok ? agenda.d.k : {}), ...(finanzas?.ok ? finanzas.d.k : {}) },
    hallazgos: !cifras ? [] : [...(agenda?.ok ? agenda.d.h : []), ...(finanzas?.ok ? finanzas.d.h : [])],
    agenda: ag, finanzas: fi, modulos, ecf, alertas, medico, recepcion, mios: { disponible: !!medico && esSuperAdmin(q.claims.rol) && medico.ficha, activo: !!medico?.id },
    mi_panel: miP, metas: P.finanzas && cifras ? metas : { ...metas, ingreso_mes: null },
  };
  if (esSuperAdmin(q.claims.rol)) {
    const diag = [...fallas];
    for (const [n, b] of [['Agenda', agenda], ['Dinero', finanzas], ['Módulos', modulos], ['e-CF', ecf],
      ['Por atender', medico?.atender], ['En consulta', medico?.consulta], ['Seguimientos', medico?.seguimiento], ['Por firmar', medico?.firmar], ['Mi agenda', medico?.agenda], ['Mis cifras', medico?.cifras],
      ['Llegadas y sala', recepcion?.sala], ['Por cobrar', recepcion?.cobrar], ['Confirmar mañana', recepcion?.confirmar], ['Riesgo de no venir', recepcion?.riesgo], ['Mis tareas', recepcion?.tareas]] as const) if (b && !b.ok) diag.push(`${n}: ${b.error}`);
    if (diag.length) datos.diagnostico = diag;
  }
  const tiempos: Record<string, number> = {};
  for (const [n, b] of [['agenda', agenda], ['finanzas', finanzas], ['modulos', modulos], ['ecf', ecf]] as const) if (b) tiempos[n] = b.ms;
  return { datos, tiempos };
}

/** Metas del panel (Configuraciones › Mi empresa › Metas del panel): 0 = sin meta. */
async function metasDash(): Promise<DatosDash['metas']> {
  const m = async (k: string, max: number) => (await cfgNum(k, 0, 0, max).catch(() => 0)) || null;
  const [citas_dia, inasistencia, ingreso_mes, ocupacion, informe_horas] = await Promise.all([m('dash_meta_citas_dia', 2000),
    m('dash_meta_inasistencia', 100), m('dash_meta_ingreso_mes', 999_999_999), m('dash_meta_ocupacion', 100), m('dash_meta_informe_horas', 720)]);
  return { citas_dia, inasistencia, ingreso_mes, ocupacion, informe_horas };
}
