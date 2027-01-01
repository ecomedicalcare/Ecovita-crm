import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { MINUTOS_CRITICO, textoAvisoHonorario, type AvisoCuota, type AvisoHonorario, type AvisoNcf, type AvisoRecorrido, type ContadoresMenu, type DatosMarco } from '@ecovita/shared';
import { Icono, PestanasGoo, useMecer } from '@/kit';
import { cn } from '@/lib/utils';
import { rutaDeClave } from '../catalogo';
import { BOTON_CAB, VENTANA_CAB } from './clases';
import { rutaCuota, subCuota, textoCuota, textoNcf, useAvisosCuota } from './avisosCuota';

/**
 * Campanita del header = header-crm.php › NOTIFICACIONES: avisos armados con los contadores del menú (citas de hoy,
 * tareas vencidas y de hoy del usuario, PACS urgentes / sin informe, inventario agotado / crítico, pacientes nuevos,
 * indicaciones, certificados, papelera),
 * pestañas Todas / Citas / Clínico / Sistema, «marcar todas como leídas» (sessionStorage «notif_leidas») y badge.
 * El panel va en <body> (como en el CRM, fuera del header, cuyo vidrio cambiaría su posición fija).
 * Diseño normalizado al kit: las pestañas del panel son PestanasGoo (en el CRM eran pastillas propias).
 */
interface Notif {
  id: string;
  tipo: 'citas' | 'clinico' | 'sistema';
  icono: string;
  tono: 'info' | 'danger' | 'warn' | 'ok' | 'muted';
  texto: ReactNode;
  sub: string;
  ruta: string | null;
  ts: number;
  /** Informativa: nace leída. */
  base?: boolean;
}

const ruta = rutaDeClave;
/** «Ver logs» no se migra (Carlos, 30-nov): la actividad completa está en Configuración › Seguridad › Bitácora. */
const BITACORA = '/configuracion/seguridad?s=bitacora';
const s = (x: number, uno: string, varios: string) => (x === 1 ? uno : varios);

type AvisoPos = NonNullable<DatosMarco['avisosPos']>[number];
type AvisoPon = NonNullable<DatosMarco['avisosPonche']>[number];
const tardeTxt = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
const diaCorto = (f: string) => new Date(`${f}T12:00:00`).toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric' });
/** pon-4b (A11): tardanza, falta y jornada incompleta; abren Nómina › Ponche. */
function textoPonche(a: AvisoPon): ReactNode {
  if (a.tipo === 'reloj') return <>El reloj <strong>{a.nombre}</strong> lleva {tardeTxt(a.minutos)} sin conectarse{a.llego ? '' : ' (nunca se ha conectado)'}</>;
  if (a.tipo === 'falta') return <><strong>{a.nombre}</strong> no marcó el {diaCorto(a.fecha)} (entraba a las {a.entrada})</>;
  if (a.tipo === 'incompleta') return <><strong>{a.nombre}</strong> no cerró su jornada del {diaCorto(a.fecha)}</>;
  return a.llego ? <><strong>{a.nombre}</strong> llegó a las {a.llego} ({tardeTxt(a.minutos)} tarde)</> : <><strong>{a.nombre}</strong> no ha llegado (entraba a las {a.entrada})</>;
}
function generar(C: ContadoresMenu | null, cuota: AvisoCuota[] = [], ncf: AvisoNcf[] = [], pos: AvisoPos[] = [], ponche: AvisoPon[] = [], hon: AvisoHonorario[] = [], rec: AvisoRecorrido[] = [], nov = 0): Notif[] {
  const n: Notif[] = [];
  const ahora = Date.now();
  // hub-3: proveedores sin cuota, primero (rojo si ya no hay otro que envíe)
  for (const a of cuota) n.push({ id: `cuota_${a.id}`, tipo: 'sistema', icono: 'gauge', tono: a.siguiente ? 'warn' : 'danger', texto: <><strong>{textoCuota(a)}</strong></>, sub: subCuota(a), ruta: rutaCuota(a), ts: new Date(a.desde).getTime() });
  // fin-2: comprobantes fiscales por agotarse, agotados, por vencer o vencidos
  for (const a of ncf) n.push({ id: `ncf_${a.id}_${a.estado}`, tipo: 'sistema', icono: 'receipt-text', tono: a.estado === 'agotada' || a.estado === 'vencida' || a.estado === 'ecf_sin_respuesta' ? 'danger' : 'warn', texto: <><strong>{textoNcf(a)}</strong></>, sub: a.estado === 'ecf_sin_respuesta' ? 'Ventas · Facturación electrónica' : 'Finanzas · Comprobantes', ruta: a.estado === 'ecf_sin_respuesta' ? `/ventas/${a.id}` : '/configuracion/finanzas?s=comprobantes', ts: ahora - 120000 });
  // pos-4: equipos del POS con ventas sin subir (se actualiza con el marco) y lo que la API rechazó
  for (const a of pos) {
    if (a.pendientes > 0) n.push({ id: `pos_${a.id}`, tipo: 'sistema', icono: 'cloud-upload', tono: 'info', texto: <><strong>Subiendo {a.pendientes} {s(a.pendientes, 'factura', 'facturas')}</strong> emitidas sin conexión desde «{a.nombre}»</>, sub: 'Ventas · Equipos sin conexión', ruta: '/ventas/equipos', ts: a.desde ? new Date(a.desde).getTime() : ahora - 60000 });
    if (a.revisar > 0) n.push({ id: `posrev_${a.id}`, tipo: 'sistema', icono: 'triangle-alert', tono: 'danger', texto: <><strong>{a.revisar} {s(a.revisar, 'venta sin conexión', 'ventas sin conexión')}</strong> por revisar («{a.nombre}»)</>, sub: 'Ventas · Equipos sin conexión', ruta: '/ventas/equipos', ts: ahora - 90000 });
  }
  for (const a of ponche) n.push({ id: a.id, tipo: 'sistema', icono: a.tipo === 'falta' ? 'user-x' : a.tipo === 'incompleta' ? 'timer' : a.tipo === 'reloj' ? 'alarm-clock-off' : 'clock', tono: a.tipo === 'falta' ? 'danger' : 'warn', texto: textoPonche(a), sub: a.tipo === 'reloj' ? 'Configuraciones · Relojes' : 'Nómina · Ponche', ruta: a.tipo === 'reloj' ? '/configuracion/nomina?s=relojes' : '/nomina?pestana=ponche', ts: ahora - 30000 });
  // hon-2a (A4): cobro doble o citas con seguro sin enviar a la ARS; abren Honorarios › Quién factura
  // hon-4b: las objeciones del médico desde «Mis honorarios» abren Honorarios › Liquidaciones
  for (const a of hon) n.push({ id: a.id, tipo: 'sistema', icono: a.tipo === 'objecion' ? 'flag' : 'landmark', tono: a.tipo === 'doble' ? 'danger' : 'warn', texto: textoAvisoHonorario(a),
    sub: 'Nómina · Honorarios', ruta: `/nomina?pestana=honorarios&vista=${a.tipo === 'objecion' ? 'liquidaciones' : 'ars'}`, ts: ahora - 45000 });
  // eco-15: a quién no le sirvió un recorrido de Eco; abre la pestaña donde se cambian sus textos
  for (const a of rec) n.push({ id: a.id, tipo: 'sistema', icono: 'compass', tono: 'warn', texto: <>A <strong>{a.nombre}</strong> no le sirvió el recorrido «{a.recorrido}»</>, sub: 'Asistente IA · Recorridos', ruta: '/configuracion/inteligencia?s=asistente&ver=recorridos', ts: new Date(a.en).getTime() });
  // Novedades (Carlos, 29-dic-2026): mejoras publicadas desde la última visita; el id cambia con la cuenta para volver a avisar
  if (nov > 0) n.push({ id: `novedades_${nov}`, tipo: 'sistema', icono: 'sparkles', tono: 'info', texto: <><strong>{nov} {s(nov, 'novedad', 'novedades')}</strong> en Ecognia desde tu última visita</>, sub: 'Novedades · lo nuevo y lo arreglado', ruta: '/novedades', ts: ahora - 20000 });
  const c = C ?? ({} as Partial<ContadoresMenu>);
  const v = (k: keyof ContadoresMenu) => Number(c[k] ?? 0);
  const b = (x: number, uno: string, varios: string) => <strong>{`${x} ${s(x, uno, varios)}`}</strong>;
  if (v('citas_pendientes_hoy') > 0) n.push({ id: 'citas_pend', tipo: 'citas', icono: 'calendar-clock', tono: 'info', texto: <>{b(v('citas_pendientes_hoy'), 'cita pendiente', 'citas pendientes')} para hoy</>, sub: 'Hoy · Agenda', ruta: ruta('agenda'), ts: ahora - 300000 });
  // Tareas pendientes del usuario (pedido de Carlos, 19-nov-2026): las vencidas primero, en rojo
  if (v('tareas_vencidas') > 0) n.push({ id: 'tar_venc', tipo: 'sistema', icono: 'list-todo', tono: 'danger', texto: <>{b(v('tareas_vencidas'), 'tarea vencida', 'tareas vencidas')} sin completar</>, sub: 'Tareas · Vencidas', ruta: ruta('tareas'), ts: ahora - 240000 });
  if (v('tareas_hoy') > 0) n.push({ id: 'tar_hoy', tipo: 'sistema', icono: 'list-checks', tono: 'warn', texto: <>{b(v('tareas_hoy'), 'tarea pendiente', 'tareas pendientes')} para hoy</>, sub: 'Hoy · Tareas', ruta: ruta('tareas'), ts: ahora - 270000 });
  // eco-8b: pacientes que esperan respuesta por WhatsApp, Instagram o Messenger
  if (v('conversaciones_pendientes') > 0) n.push({ id: 'conv_pend', tipo: 'sistema', icono: 'messages-square', tono: 'warn', texto: <>{b(v('conversaciones_pendientes'), 'paciente espera', 'pacientes esperan')} respuesta</>, sub: 'Conversaciones', ruta: ruta('conversaciones'), ts: ahora - 60000 });
  // pacs-m2 · F1: hallazgos críticos sin aviso registrado; lleva a la bandeja filtrada (los de más de 60 min, aparte)
  if (v('pacs_criticos') > 0) n.push({ id: 'pacs_crit', tipo: 'clinico', icono: 'triangle-alert', tono: 'danger', texto: <>{b(v('pacs_criticos'), 'hallazgo crítico sin avisar', 'hallazgos críticos sin avisar')}</>,
    sub: v('pacs_criticos_vencidos') > 0 ? `PACS · ${v('pacs_criticos_vencidos')} ${s(v('pacs_criticos_vencidos'), 'pasó', 'pasaron')} de ${MINUTOS_CRITICO} minutos` : 'PACS · avise al médico y registre el aviso', ruta: ruta('pacs') ? `${ruta('pacs')}?critico=1` : null, ts: ahora });
  if (v('pacs_urgentes') > 0) n.push({ id: 'pacs_urg', tipo: 'clinico', icono: 'siren', tono: 'danger', texto: <>{b(v('pacs_urgentes'), 'estudio urgente', 'estudios urgentes')} en PACS</>, sub: 'PACS Imágenes Médicas', ruta: ruta('pacs'), ts: ahora - 600000 });
  if (v('pacs_sin_informe') > 0) n.push({ id: 'pacs_sin', tipo: 'clinico', icono: 'file-clock', tono: 'warn', texto: <>{b(v('pacs_sin_informe'), 'estudio', 'estudios')} sin informe final</>, sub: 'PACS · Por informar', ruta: ruta('pacs'), ts: ahora - 900000 });
  if (v('inv_agotados') > 0) n.push({ id: 'inv_ago', tipo: 'sistema', icono: 'package-x', tono: 'danger', texto: <>{b(v('inv_agotados'), 'artículo agotado', 'artículos agotados')} en inventario</>, sub: 'Inventario', ruta: ruta('inventario'), ts: ahora - 1800000 });
  else if (v('inv_criticos') > 0) n.push({ id: 'inv_cri', tipo: 'sistema', icono: 'package', tono: 'warn', texto: <>{b(v('inv_criticos'), 'artículo', 'artículos')} con stock crítico</>, sub: 'Inventario', ruta: ruta('inventario'), ts: ahora - 1800000 });
  if (v('pacientes_nuevos') > 0) n.push({ id: 'pac_nuevos', tipo: 'sistema', icono: 'user-plus', tono: 'ok', texto: <>{b(v('pacientes_nuevos'), 'paciente nuevo', 'pacientes nuevos')} esta semana</>, sub: 'Esta semana · Pacientes', ruta: ruta('pacientes'), ts: ahora - 3600000 });
  if (v('rec_hoy') > 0) n.push({ id: 'rec_hoy', tipo: 'clinico', icono: 'pill', tono: 'info', base: true, texto: <>{b(v('rec_hoy'), 'receta emitida', 'recetas emitidas')} hoy</>, sub: 'Hoy · Recetas', ruta: ruta('recetas'), ts: ahora - 7200000 });
  if (v('ord_hoy') > 0) n.push({ id: 'ord_hoy', tipo: 'clinico', icono: 'clipboard-list', tono: 'info', base: true, texto: <>{b(v('ord_hoy'), 'orden o referimiento', 'órdenes y referimientos')} hoy</>, sub: 'Hoy · Órdenes y referimientos', ruta: ruta('ordenes'), ts: ahora - 7300000 });
  if (v('cert_semana') > 0) n.push({ id: 'cert_sem', tipo: 'clinico', icono: 'scroll-text', tono: 'info', base: true, texto: <>{b(v('cert_semana'), 'certificado emitido', 'certificados emitidos')} esta semana</>, sub: 'Esta semana · Certificados', ruta: ruta('certificados'), ts: ahora - 86400000 });
  if (v('papelera_total') > 0) n.push({ id: 'papelera', tipo: 'sistema', icono: 'trash-2', tono: 'muted', base: true, texto: <>{b(v('papelera_total'), 'registro', 'registros')} en la papelera</>, sub: 'Papelera', ruta: ruta('papelera'), ts: ahora - 172800000 });
  if (!n.length) n.push({ id: 'sinActividad', tipo: 'sistema', icono: 'circle-check', tono: 'ok', base: true, texto: 'Todo al día — no hay pendientes', sub: 'Sin actividad pendiente', ruta: null, ts: ahora });
  return n;
}

const leerLeidas = (): string[] => {
  try {
    return JSON.parse(sessionStorage.getItem('notif_leidas') ?? '[]') as string[];
  } catch {
    return [];
  }
};
const guardarLeidas = (ids: string[]) => {
  try {
    sessionStorage.setItem('notif_leidas', JSON.stringify(ids));
  } catch {
    /* sin almacenamiento */
  }
};
function hace(ts: number) {
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 60000);
  const hrs = Math.floor(diff / 3600000);
  const dias = Math.floor(diff / 86400000);
  if (min < 1) return 'Ahora mismo';
  if (min < 60) return `Hace ${min} min`;
  if (hrs < 24) return `Hace ${hrs} h`;
  if (dias === 1) return 'Ayer';
  return `Hace ${dias} días`;
}

const PESTANAS = [
  { valor: 'todas', etiqueta: 'Todas' },
  { valor: 'citas', etiqueta: 'Citas' },
  { valor: 'clinico', etiqueta: 'Clínico' },
  { valor: 'sistema', etiqueta: 'Sistema' },
];

/** Color de cada tipo de aviso (ícono, punto de «sin leer» y tinte): el texto siempre es de lectura (R7). */
const TONO: Record<Notif['tono'], string> = {
  info: 'text-info ',
  danger: 'text-destructive-texto',
  warn: 'text-aviso',
  ok: 'text-ok',
  muted: 'text-muted-foreground',
};

export function Notificaciones({ contadores, verLogs, cuota, ncf, avisosPos, avisosPonche, avisosHonorarios, avisosRecorridos, novedades }: { contadores: ContadoresMenu | null; verLogs: boolean; cuota?: AvisoCuota[]; ncf?: AvisoNcf[]; avisosPos?: AvisoPos[]; avisosPonche?: AvisoPon[]; avisosHonorarios?: AvisoHonorario[]; avisosRecorridos?: AvisoRecorrido[]; novedades?: number }) {
  const [abierto, setAbierto] = useState(false);
  const [tab, setTab] = useState('todas');
  const [leidas, setLeidas] = useState(leerLeidas);
  const [pos, setPos] = useState<{ top?: number; right?: number }>({});
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const navegar = useNavigate();
  useAvisosCuota(cuota, navegar);
  const todas = generar(contadores, cuota, ncf, avisosPos, avisosPonche, avisosHonorarios, avisosRecorridos, novedades).map((x) => ({ ...x, leida: !!x.base || leidas.includes(x.id) }));
  const noLeidas = todas.filter((x) => !x.leida).length;
  const mece = useMecer(noLeidas);
  const filtradas = tab === 'todas' ? todas : todas.filter((x) => x.tipo === tab);

  useLayoutEffect(() => {
    if (!abierto || !btn.current) return;
    const r = btn.current.getBoundingClientRect();
    setPos(window.innerWidth > 768 ? { top: r.bottom + 10, right: Math.max(12, window.innerWidth - r.right) } : {});
  }, [abierto]);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !btn.current?.contains(t)) setAbierto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('click', fuera);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('click', fuera);
      document.removeEventListener('keydown', esc);
    };
  }, [abierto]);

  const marcar = (ids: string[]) => {
    const l = [...new Set([...leerLeidas(), ...ids])];
    guardarLeidas(l);
    setLeidas(l);
  };
  const ir = (x: Notif) => {
    marcar([x.id]);
    setAbierto(false);
    if (x.ruta) navegar(x.ruta);
  };
  const badge = noLeidas > 99 ? '99+' : noLeidas;

  return (
    <>
      <button
        ref={btn}
        className={cn(BOTON_CAB, 'crm-header-notif-btn', noLeidas > 0 && 'has-unread')}
        id="crmNotifBtn"
        title="Notificaciones"
        aria-label="Ver notificaciones"
        aria-haspopup="true"
        aria-expanded={abierto}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setAbierto((a) => !a);
        }}
      >
        <span className={cn(mece, 'inline-flex')}><Icono n="bell" /></span>
        <span
          className={cn(
            'crm-notif-badge absolute top-1 right-1 h-4 min-w-4 items-center justify-center rounded-full border-2 border-card bg-destructive px-0.75 text-xs leading-none font-bold text-destructive-foreground',
            noLeidas > 0 ? 'flex' : 'hidden',
          )}
          id="crmNotifBadge"
          aria-live="polite"
        >
          {badge}
        </span>
      </button>
      {createPortal(
      <div
        ref={panel}
        className={cn(
          VENTANA_CAB,
          'crm-notif-panel fixed top-16 right-4 z-2000 w-97.5 flex-col overflow-hidden rounded-2xl max-md:inset-x-2 max-md:top-15 max-md:w-auto max-md:max-w-none',
          abierto ? 'flex' : 'hidden',
        )}
        id="crmNotifPanel"
        role="dialog"
        aria-label="Notificaciones"
        aria-modal="false"
        style={{ ...pos, left: pos.right !== undefined ? 'auto' : undefined }}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 pt-3.5 pb-2.5">
          <div className="flex items-center gap-1.75">
            <span className="inline-flex text-foreground  [&_svg]:size-4.5">
              <Icono n="bell" />
            </span>
            <h4 className="m-0 text-base font-bold text-foreground">Notificaciones</h4>
            <span
              className={cn('min-w-5 justify-center rounded-full bg-destructive px-1.75 py-0.5 text-xs font-bold text-destructive-foreground', noLeidas > 0 ? 'inline-flex' : 'hidden')}
              id="crmNotifCountLabel"
            >
              {noLeidas}
            </span>
          </div>
          <button
            className="shrink-0 cursor-pointer rounded-md border-0 bg-transparent px-2 py-1 text-xs font-semibold whitespace-nowrap text-muted-foreground transition-colors dur-control hover:bg-accent "
            id="crmNotifMarkAll"
            type="button" onClick={() => marcar(todas.map((x) => x.id))}>
            Marcar todas como leídas
          </button>
        </div>
        <div className="border-b border-border px-2.5 py-2">
          <PestanasGoo pestanas={PESTANAS} activa={tab} onCambiar={setTab} etiqueta="Tipo de notificación" />
        </div>
        <div className="max-h-90 overflow-y-auto py-1" id="crmNotifList">
          {!filtradas.length ? (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground">
              <span className="mb-2 flex justify-center opacity-50 [&_svg]:size-7.5">
                <Icono n="bell-off" />
              </span>
              Sin notificaciones en esta categoría
            </div>
          ) : (
            filtradas.map((x) => (
              <div
                key={x.id}
                className={cn(
                  'crm-notif-item relative mx-1.5 my-0.5 flex cursor-pointer gap-2.5 rounded-lg py-2.5 pr-3 pl-4 transition-colors dur-control hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 pointer-coarse:py-3.25',
                  TONO[x.tono],
                  !x.leida && 'unread bg-current/6 before:absolute before:top-1/2 before:left-1.25 before:size-1.5 before:-translate-y-1/2 before:rounded-full before:bg-current',
                )}
                data-id={x.id}
                data-tono={x.tono}
                role="button"
                tabIndex={0}
                onClick={() => ir(x)}
                onKeyDown={(e) => e.key === 'Enter' && ir(x)}
              >
                <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-current/12 dark:bg-current/18 [&_svg]:size-4.5">
                  <Icono n={x.icono} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm leading-snug text-foreground">{x.texto}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">{`${x.sub} · ${hace(x.ts)}`}</div>
                </div>
              </div>
            ))
          )}
        </div>
        {verLogs && (
          <div className="border-t border-border px-4 py-2.5 text-center">
            <a
              href={BITACORA}
              className="inline-flex items-center gap-1.25 text-xs font-semibold text-foreground no-underline hover:underline  [&_svg]:size-3.5" onClick={(e) => { e.preventDefault(); setAbierto(false); navegar(BITACORA); }}>
              Ver toda la actividad <Icono n="arrow-right" />
            </a>
          </div>
        )}
      </div>,
      document.body,
      )}
    </>
  );
}
