import { lazy, Suspense, useState, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PERFILES_DASH, RANGOS_REP, type DatosDash, type PerfilDash, type RangoRep } from '@ecovita/shared';
import { abrirMenu, Boton, BotonIcono, Icono, IndicadorVivo, PestanasGoo, CabeceraPagina } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { cn } from '@/lib/utils';
import { useHace } from '@/components/ecognia/Actualizado';
import { useMarco } from '@/marco/useDatosMarco';
import type { FiltroPanel } from './usePanel';
import { registrarSalida } from './salida';
import { CAB, CAB_FILA, META } from './clases';

/**
 * Capa «Ahora» (plan §1): cabecera con saludo, fecha, período y «Ver como».
 * Dos filas (31-dic-2026): saludo y acciones; período y «Ver como». El período usa PestanasGoo para los 5 rangos principales y un botón aparte, «Más períodos», abre mes anterior,
 * trimestre y personalizado. «Ver como» solo con su
 * permiso: cambia el orden y el foco, nunca los datos.
 */
// El período personalizado usa el calendario del kit: baja solo si se elige (M4, 24-dic-2026)
const RangoPersonalizado = lazy(() => import('./RangoPersonalizado').then((m) => ({ default: m.RangoPersonalizado })));
const PRINCIPALES: RangoRep[] = ['hoy', '7d', '30d', 'mes', 'anio'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function Cabecera({ d, f, setF, privado, onPrivado, auto, onAuto, actualizando, onActualizar, onCsv, onPersonalizar, onInstantanea, onTv }: {
  d: DatosDash | undefined; f: FiltroPanel; setF: (f: FiltroPanel) => void; privado: boolean; onPrivado: () => void; auto: boolean; onAuto: () => void;
  actualizando: boolean; onActualizar: () => void; onCsv: () => void; onPersonalizar: () => void; onInstantanea: () => void; onTv: () => void;
}) {
  const { usuario, puede } = useAuth();
  const ir = useNavigate();
  const ahora = new Date(), h = ahora.getHours();
  const saludo = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  const nombre = (usuario?.nombreCompleto ?? '').trim().split(/\s+/)[0] || 'de nuevo';
  // En el celular el encabezado ya no lleva la clínica: sale aquí, en el saludo (vista app, Carlos 12-dic-2026)
  const clinica = useMarco()?.pie.marca ?? '';
  const perfil = PERFILES_DASH[d?.perfil.id ?? 'general'];
  // Los paneles del médico (con-5) y de Recepción (con-7) son de hoy y de los días que siguen: el período no cambia nada ahí
  const propio = !!d?.medico || !!d?.recepcion;
  // «Personalizado» no pide datos hasta que se aplican dos fechas válidas (BTN-001): antes pedía con fechas vacías y la API
  // caía a «Este mes» mientras el botón decía «Personalizado»
  const [eligiendo, setEligiendo] = useState(false);
  const activa = PRINCIPALES.includes(f.rango) && !eligiendo ? f.rango : 'mas';
  const etqRango = (id: RangoRep) => RANGOS_REP.find(([k]) => k === id)?.[1] ?? id;

  const masRangos = (e: MouseEvent<HTMLElement>) => abrirMenu(e.currentTarget, (['mes_ant', 'trim', 'custom'] as RangoRep[]).map((r) => ({
    txt: etqRango(r), ico: r === 'custom' ? 'calendar-range' : 'calendar', fn: () => { if (r === 'custom') setEligiendo(true); else { setEligiendo(false); setF({ ...f, rango: r }); } },
  })));
  // «Ver como» (31-dic-2026): de una fila de pestañas con su nota a un botón con menú en la fila del período, como el
  // selector de vista de los CRM modernos; cambia el orden y el foco, nunca los datos
  const verComo = (e: MouseEvent<HTMLElement>) => d && abrirMenu(e.currentTarget, (Object.keys(PERFILES_DASH) as PerfilDash[]).map((k) => ({
    txt: PERFILES_DASH[k].nombre, ico: PERFILES_DASH[k].icono, actual: k === d.perfil.id, fn: () => setF({ ...f, vista: k === d.perfil.propio ? '' : k }),
  })));
  const menu = (e: MouseEvent<HTMLElement>) => abrirMenu(e.currentTarget, [
    { txt: 'Actualizar ahora', ico: 'refresh-cw', fn: onActualizar },
    { txt: auto ? 'Actualizar solo: sí' : 'Actualizar solo: no', ico: auto ? 'refresh-cw' : 'pause', fn: onAuto },
    '-',
    { txt: 'Compartir instantánea', ico: 'camera', fn: onInstantanea },
    { txt: 'Exportar CSV', ico: 'download', fn: onCsv },
    { txt: 'Imprimir', ico: 'printer', fn: () => void (d ? registrarSalida(d, 'impresion') : Promise.resolve()).then(() => window.print()) },
    '-',
    puede('puede_usar_kiosco_ponche') && { txt: 'Abrir el kiosco de ponche', ico: 'tablet', fn: () => ir('/kiosco-ponche') },
    !propio && !['medico', 'recepcion'].includes(d?.perfil.propio ?? '') && { txt: 'Modo reunión (pantalla completa)', ico: 'maximize-2', fn: () => window.open('/panel-tv', '_blank', 'noopener') },
    puede('puede_configurar_sistema') && { txt: 'Enlace para TV…', ico: 'monitor', fn: onTv },
    d?.mi_panel.puede && '-',
    d?.mi_panel.puede && { txt: 'Personalizar mi panel', ico: 'sliders-horizontal', fn: onPersonalizar },
  ]);

  return (
    <div className={CAB}>
      <CabeceraPagina clase={cn(CAB_FILA, 'mb-0 lg:mb-0')} claseTexto="min-w-0 flex-1 basis-64" claseSub={META} claseAcciones="self-auto print:hidden"
        icono="house" titulo={`${saludo}, ${nombre}`}
        sub={<>
            {clinica && <span className="font-medium text-foreground md:hidden">{clinica}</span>}
            <span>{DIAS[ahora.getDay()]}, {ahora.getDate()} de {MESES[ahora.getMonth()]}{!propio && <span className="max-sm:hidden"> · {d ? d.rango.etiqueta : etqRango(f.rango)}</span>}</span>
            <IndicadorVivo apagado={actualizando || !d}>{actualizando || !d ? 'Actualizando…' : <Hace en={new Date(d.generado).getTime()} />}</IndicadorVivo>
          </>}
        acciones={<>
          <BotonIcono icono={privado ? 'eye' : 'eye-off'} etiqueta={privado ? 'Mostrar montos y nombres' : 'Modo privado: ocultar montos y nombres'}
            onClick={onPrivado} aria-pressed={privado} />
          {/* En el celular, Ponchar va como ícono para que las cuatro acciones quepan en una fila (ESP-1, 31-dic-2026) */}
          <Boton variante="ghost" icono="fingerprint" className="max-sm:hidden" onClick={() => ir('/ponchar')}>Ponchar</Boton>
          <BotonIcono icono="fingerprint" etiqueta="Ponchar" className="sm:hidden" onClick={() => ir('/ponchar')} />
          {puede('puede_crear_citas') && <Boton variante={d?.medico ? 'ghost' : 'primary'} icono="calendar-plus" onClick={() => ir('/agenda?nueva=1')}>Nueva cita</Boton>}
          <BotonIcono icono="ellipsis" etiqueta="Más acciones" onClick={menu} />
        </>} />
      {(!propio || d?.perfil.ver_como) && <div data-rangos-dash className={cn(CAB_FILA, 'justify-between gap-y-2 max-sm:justify-start print:hidden')}>
        {!propio && <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2 max-sm:contents">
          <PestanasGoo etiqueta="Período del panel" activa={activa} className="max-w-full min-w-0 flex-initial" onCambiar={(v) => { setEligiendo(false); setF({ ...f, rango: v as RangoRep }); }}
            pestanas={PRINCIPALES.map((r) => ({ valor: r, etiqueta: r === 'mes' ? 'Mes' : etqRango(r) }))} />
          <Boton variante={activa === 'mas' ? 'soft' : 'ghost'} icono="calendar" aria-haspopup="menu" aria-label={activa === 'mas' ? `Período: ${etqRango(eligiendo ? 'custom' : f.rango)}` : 'Más períodos'} onClick={masRangos}>
            {activa === 'mas' ? etqRango(eligiendo ? 'custom' : f.rango) : <>Más<span className="max-sm:hidden"> períodos</span></>}<Icono n="chevron-down" />
          </Boton>
        </div>}
        {d?.perfil.ver_como && <Boton variante={d.perfil.id === d.perfil.propio ? 'ghost' : 'soft'} icono="users" aria-haspopup="menu" aria-label={`Ver como: ${perfil.nombre}`} onClick={verComo}
          title="Ver el panel como otro perfil: solo cambia el orden y el foco; los datos siguen siendo los tuyos">
          <span className="max-sm:hidden">Ver como: </span>{perfil.nombre}<Icono n="chevron-down" />
        </Boton>}
        {propio && d?.perfil.ver_como && <small className="basis-full text-xs text-muted-foreground">Este panel enseña solo lo de {d.medico ? 'cada médico' : 'Recepción'}; para los números del centro, elige otra vista.</small>}
        {(f.rango === 'custom' || eligiendo) && !propio && (
          <Suspense fallback={null}><RangoPersonalizado f={f} setF={(n) => { setEligiendo(false); setF({ ...n, rango: 'custom' }); }} /></Suspense>
        )}
      </div>}
    </div>
  );
}

/** «Actualizado hace…» de la pieza común (ui-3 D5); el punto vivo de al lado ya muestra si está al día. */
function Hace({ en }: { en: number }) {
  return <>{useHace(en)}</>;
}
