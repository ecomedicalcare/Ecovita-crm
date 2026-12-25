import { lazy, Suspense, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PERFILES_DASH, RANGOS_REP, type DatosDash, type PerfilDash, type RangoRep } from '@ecovita/shared';
import { abrirMenu, Boton, BotonIcono, Icono, IndicadorVivo, PestanasGoo, CabeceraPagina } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { cn } from '@/lib/utils';
import { useHace } from '@/components/ecognia/Actualizado';
import { useMarco } from '@/marco/useDatosMarco';
import type { FiltroPanel } from './usePanel';
import { CAB, CAB_FILA, META, PERFIL, VER_COMO, VER_COMO_ETQ } from './clases';

/**
 * Capa «Ahora» (plan §1): cabecera fija con saludo, fecha, perfil y período.
 * El período usa PestanasGoo para los 5 rangos principales y un botón aparte, «Más períodos», abre mes anterior,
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
  const activa = PRINCIPALES.includes(f.rango) ? f.rango : 'mas';
  const etqRango = (id: RangoRep) => RANGOS_REP.find(([k]) => k === id)?.[1] ?? id;

  const masRangos = (e: MouseEvent<HTMLElement>) => abrirMenu(e.currentTarget, (['mes_ant', 'trim', 'custom'] as RangoRep[]).map((r) => ({
    txt: etqRango(r), ico: r === 'custom' ? 'calendar-range' : 'calendar', fn: () => setF({ ...f, rango: r }),
  })));
  const menu = (e: MouseEvent<HTMLElement>) => abrirMenu(e.currentTarget, [
    { txt: 'Actualizar ahora', ico: 'refresh-cw', fn: onActualizar },
    { txt: auto ? 'Actualizar solo: sí' : 'Actualizar solo: no', ico: auto ? 'refresh-cw' : 'pause', fn: onAuto },
    '-',
    { txt: 'Compartir instantánea', ico: 'camera', fn: onInstantanea },
    { txt: 'Exportar CSV', ico: 'download', fn: onCsv },
    { txt: 'Imprimir', ico: 'printer', fn: () => window.print() },
    '-',
    puede('puede_usar_kiosco_ponche') && { txt: 'Abrir el kiosco de ponche', ico: 'tablet', fn: () => ir('/kiosco-ponche') },
    !propio && !['medico', 'recepcion'].includes(d?.perfil.propio ?? '') && { txt: 'Modo reunión (pantalla completa)', ico: 'maximize-2', fn: () => window.open('/panel-tv', '_blank', 'noopener') },
    puede('puede_configurar_sistema') && { txt: 'Enlace para TV…', ico: 'monitor', fn: onTv },
    d?.mi_panel.puede && '-',
    d?.mi_panel.puede && { txt: 'Personalizar mi panel', ico: 'sliders-horizontal', fn: onPersonalizar },
  ]);

  return (
    <div className={CAB}>
      <CabeceraPagina clase={CAB_FILA} claseTexto="min-w-0 flex-1 basis-64" claseSub={META} claseAcciones="self-auto print:hidden"
        icono="layout-dashboard" titulo={`${saludo}, ${nombre}`}
        sub={<>
            {clinica && <span className="font-medium text-foreground md:hidden">{clinica}</span>}
            <span className={PERFIL}><Icono n={perfil.icono} />{perfil.nombre}</span><span>{perfil.lema}</span>
            {/* Mientras carga ya muestra el período y «Actualizando…»: si aparecían al llegar los datos, la línea crecía y
                empujaba todo el panel (plan de rendimiento, 8-dic-2026) */}
            <span>{DIAS[ahora.getDay()]}, {ahora.getDate()} de {MESES[ahora.getMonth()]} {!propio && ` · ${d ? d.rango.etiqueta : etqRango(f.rango)}`}</span>
            <IndicadorVivo apagado={actualizando || !d}>{actualizando || !d ? 'Actualizando…' : <Hace en={new Date(d.generado).getTime()} />}</IndicadorVivo>
          </>}
        acciones={<>
          <BotonIcono icono={privado ? 'eye' : 'eye-off'} etiqueta={privado ? 'Mostrar montos y nombres' : 'Modo privado: ocultar montos y nombres'}
            onClick={onPrivado} aria-pressed={privado} />
          <Boton variante="ghost" icono="fingerprint" onClick={() => ir('/ponchar')}>Ponchar</Boton>
          {puede('puede_crear_citas') && <Boton variante={d?.medico ? 'ghost' : 'primary'} icono="calendar-plus" onClick={() => ir('/agenda?nueva=1')}>Nueva cita</Boton>}
          <BotonIcono icono="ellipsis" etiqueta="Más acciones" onClick={menu} />
        </>} />
      {!propio && <div data-rangos-dash className={cn(CAB_FILA, 'justify-between gap-y-2')}>
        <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2 print:hidden">
          <PestanasGoo etiqueta="Período del panel" activa={activa} className="max-w-full min-w-0 flex-initial" onCambiar={(v) => setF({ ...f, rango: v as RangoRep })}
            pestanas={PRINCIPALES.map((r) => ({ valor: r, etiqueta: r === 'mes' ? 'Mes' : etqRango(r) }))} />
          <Boton variante={activa === 'mas' ? 'soft' : 'ghost'} icono="chevron-down" aria-haspopup="menu" onClick={masRangos}>{activa === 'mas' ? etqRango(f.rango) : 'Más períodos'}</Boton>
        </div>
        {f.rango === 'custom' && (
          <Suspense fallback={null}><RangoPersonalizado f={f} setF={setF} /></Suspense>
        )}
      </div>}
      {d?.perfil.ver_como && (
        <nav className={cn(VER_COMO, 'print:hidden')} aria-label="Ver el panel como otro perfil">
          <span className={VER_COMO_ETQ}><Icono n="eye" />Ver como</span>
          <PestanasGoo etiqueta="Ver el panel como" activa={d.perfil.id} className="max-w-full min-w-0" onCambiar={(k) => setF({ ...f, vista: k === d.perfil.propio ? '' : k as PerfilDash })}
            pestanas={(Object.keys(PERFILES_DASH) as PerfilDash[]).map((k) => ({ valor: k, etiqueta: PERFILES_DASH[k].nombre, icono: PERFILES_DASH[k].icono }))} />
          <small className="basis-full text-xs text-muted-foreground">{propio ? `Este panel enseña solo lo de ${d.medico ? 'cada médico' : 'Recepción'}; para los números del centro, vuelve a otra vista.` : 'Solo cambia el orden y el foco; los datos siguen siendo los tuyos.'}</small>
        </nav>
      )}
    </div>
  );
}

/** «Actualizado hace…» de la pieza común (ui-3 D5); el punto vivo de al lado ya muestra si está al día. */
function Hace({ en }: { en: number }) {
  return <>{useHace(en)}</>;
}
