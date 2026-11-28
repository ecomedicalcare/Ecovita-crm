import { useEffect, useState, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PERFILES_DASH, RANGOS_REP, type DatosDash, type PerfilDash, type RangoRep } from '@ecovita/shared';
import { abrirMenu, Boton, BotonIcono, Icono, IndicadorVivo, PestanasGoo } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import type { FiltroPanel } from './usePanel';

/**
 * Capa «Ahora» (plan §1): cabecera fija con saludo, fecha, perfil y período (dashboard.php › dash-hero).
 * El período usa PestanasGoo como el PHP; «Más» abre mes anterior, trimestre y personalizado. «Ver como» solo con su
 * permiso: cambia el orden y el foco, nunca los datos.
 */
const PRINCIPALES: RangoRep[] = ['hoy', '7d', '30d', 'mes', 'anio'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function Cabecera({ d, f, setF, privado, onPrivado, auto, onAuto, actualizando, onActualizar, onCsv, onPersonalizar, onInstantanea, onTv }: {
  d: DatosDash | undefined; f: FiltroPanel; setF: (f: FiltroPanel) => void; privado: boolean; onPrivado: () => void; auto: boolean; onAuto: () => void;
  actualizando: boolean; onActualizar: () => void; onCsv: () => void; onPersonalizar: () => void; onInstantanea: () => void; onTv: () => void;
}) {
  const { usuario, puede } = useAuth();
  const ir = useNavigate();
  const [desde, setDesde] = useState(f.desde), [hasta, setHasta] = useState(f.hasta);
  const ahora = new Date(), h = ahora.getHours();
  const saludo = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  const nombre = (usuario?.nombreCompleto ?? '').trim().split(/\s+/)[0] || 'de nuevo';
  const perfil = PERFILES_DASH[d?.perfil.id ?? 'general'];
  const activa = PRINCIPALES.includes(f.rango) ? f.rango : 'mas';
  const etqRango = (id: RangoRep) => RANGOS_REP.find(([k]) => k === id)?.[1] ?? id;

  const masRangos = (e: MouseEvent<HTMLElement>) => abrirMenu(e.currentTarget, (['mes_ant', 'trim', 'custom'] as RangoRep[]).map((r) => ({
    txt: etqRango(r), ico: r === 'custom' ? 'calendar-range' : 'calendar', fn: () => setF({ ...f, rango: r }),
  })));
  const menu = (e: MouseEvent<HTMLElement>) => abrirMenu(e.currentTarget, [
    { txt: 'Actualizar ahora', ico: 'refresh-cw', fn: onActualizar },
    { txt: auto ? 'Auto-actualizar: activado' : 'Auto-actualizar: desactivado', ico: auto ? 'refresh-cw' : 'pause', fn: onAuto },
    '-',
    { txt: 'Compartir instantánea', ico: 'camera', fn: onInstantanea },
    { txt: 'Exportar CSV', ico: 'download', fn: onCsv },
    { txt: 'Imprimir', ico: 'printer', fn: () => window.print() },
    '-',
    { txt: 'Modo reunión (pantalla completa)', ico: 'maximize-2', fn: () => window.open('/panel-tv', '_blank', 'noopener') },
    puede('puede_configurar_sistema') && { txt: 'Enlace para TV…', ico: 'monitor', fn: onTv },
    d?.mi_panel.puede && '-',
    d?.mi_panel.puede && { txt: 'Personalizar mi panel', ico: 'sliders-horizontal', fn: onPersonalizar },
  ]);

  return (
    <div className="dsh-cab">
      <header className="dsh-cab__fila">
        <span className="ck-title__ico" aria-hidden="true"><Icono n="layout-dashboard" /></span>
        <div className="dsh-cab__id">
          <h1 className="dsh-cab__hola">{saludo}, {nombre}</h1>
          <p className="dsh-cab__meta">
            <span className="dsh-perfil" title={perfil.lema}><Icono n={perfil.icono} />{perfil.nombre}</span>
            <span>{DIAS[ahora.getDay()]}, {ahora.getDate()} de {MESES[ahora.getMonth()]}{d ? ` · ${d.rango.etiqueta}` : ''}</span>
            {d && <IndicadorVivo apagado={actualizando}>{actualizando ? 'Actualizando…' : <Hace iso={d.generado} />}</IndicadorVivo>}
          </p>
        </div>
        <div className="dsh-cab__acc">
          <BotonIcono icono={privado ? 'eye' : 'eye-off'} etiqueta={privado ? 'Mostrar montos y nombres' : 'Modo privado: ocultar montos y nombres'}
            onClick={onPrivado} aria-pressed={privado} />
          {puede('puede_crear_citas') && <Boton variante="primary" icono="calendar-plus" onClick={() => ir('/agenda?nueva=1')}>Nueva cita</Boton>}
          <BotonIcono icono="ellipsis" etiqueta="Más acciones" onClick={menu} />
        </div>
      </header>
      <div className="dsh-cab__fila is-filtros">
        <PestanasGoo etiqueta="Período del panel" activa={activa} className="dsh-rangos" onCambiar={(v) => {
          if (v === 'mas') { const b = document.querySelector<HTMLElement>('.dsh-rangos [data-v="mas"]'); if (b) masRangos({ currentTarget: b } as never); return; }
          setF({ ...f, rango: v as RangoRep });
        }} pestanas={[...PRINCIPALES.map((r) => ({ valor: r, etiqueta: r === 'mes' ? 'Mes' : etqRango(r) })),
          { valor: 'mas', etiqueta: activa === 'mas' ? etqRango(f.rango) : 'Más', icono: 'chevron-down' }]} />
        {f.rango === 'custom' && (
          <form className="dsh-custom" onSubmit={(e) => { e.preventDefault(); if (desde && hasta) setF({ ...f, desde, hasta }); }}>
            <label className="ck-field"><span className="ck-label">Desde</span><input type="date" className="ck-input" value={desde} onChange={(e) => setDesde(e.target.value)} required /></label>
            <label className="ck-field"><span className="ck-label">Hasta</span><input type="date" className="ck-input" value={hasta} onChange={(e) => setHasta(e.target.value)} required /></label>
            <Boton variante="primary" type="submit">Aplicar</Boton>
          </form>
        )}
      </div>
      {d?.perfil.ver_como && (
        <nav className="dsh-vercomo" aria-label="Ver el panel como otro perfil">
          <span className="dsh-vercomo__l"><Icono n="eye" />Ver como</span>
          <div className="dsh-vercomo__lista">
            {(Object.keys(PERFILES_DASH) as PerfilDash[]).map((k) => (
              <button key={k} type="button" className={`ck-btn ck-btn--ghost ck-btn--sm ${k === d.perfil.id ? 'is-on' : ''}`} aria-pressed={k === d.perfil.id}
                onClick={() => setF({ ...f, vista: k === d.perfil.propio ? '' : k })}>
                <Icono n={PERFILES_DASH[k].icono} />{PERFILES_DASH[k].nombre}
              </button>
            ))}
          </div>
          <small className="dsh-vercomo__n">Solo cambia el orden y el foco; los datos siguen siendo los tuyos.</small>
        </nav>
      )}
    </div>
  );
}

/** «Actualizado ahora / hace N s / hace N min» (dashboard.js), se refresca cada 15 s. */
function Hace({ iso }: { iso: string }) {
  const [, tic] = useState(0);
  useEffect(() => { const id = window.setInterval(() => tic((x) => x + 1), 15_000); return () => window.clearInterval(id); }, []);
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  return <>{s < 10 ? 'Actualizado ahora' : s < 60 ? `Actualizado hace ${s} s` : `Actualizado hace ${Math.round(s / 60)} min`}</>;
}
