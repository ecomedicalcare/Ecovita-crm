import type { CitaAgenda, MedicoAgenda } from '@ecovita/shared';
import { Origen } from '../Origen';
import { Icono } from '@/kit';
import { colorDe, dinero, estudiosDe, estudiosTxt, h12, nombreEstado, vis } from '../util';
import { CITA, burbujas, cita } from './clasesCita';

/**
 * Una cita en la rejilla (ag-week-event / ag-day-event del CRM): hora, paciente y estudio; la burbuja con la inicial del
 * médico que la hace (con su color); en la vista Día, además, el costo, el método de pago, el médico, el origen y el
 * asiento. Al pasar el puntero se levanta con su sombra.
 */
export interface MarcaMedico { ini: string; color: string; nombre: string }

/**
 * Inicial (primer apellido) y color de cada médico, para la burbuja de las citas. COL-AG-006 (auditoría 29-dic-2026): los
 * colores son las series de Personalizar › Gráficos (siguen la paleta), no hex fijos que repetían los de estado.
 */
export function marcasMedicos(medicos: MedicoAgenda[], series: readonly string[]): Map<number, MarcaMedico> {
  return new Map(medicos.map((m, i) => [m.id, { ini: (m.apellido || m.nombre).trim().charAt(0).toUpperCase(), color: series[i % series.length] ?? 'var(--ck-acc)', nombre: `${m.titulo} ${m.nombre} ${m.apellido}`.trim() }]));
}
export function medicosDe(c: CitaAgenda, marcas?: Map<number, MarcaMedico>) {
  const ids = [...new Set([c.medico_id, ...c.estudios.map((e) => e.medico_id)].filter((x): x is number => !!x))];
  return ids.map((id) => marcas?.get(id)).filter((x): x is MarcaMedico => !!x);
}
export function Burbujas({ c, marcas, donde = 'chip' }: { c: CitaAgenda; marcas?: Map<number, MarcaMedico>; donde?: 'detalle' | 'compacta' | 'chip' }) {
  const ms = medicosDe(c, marcas);
  if (!ms.length) return null;
  return <span className={burbujas(donde)}>{ms.slice(0, 3).map((m) => <i key={m.nombre} style={{ ['--m' as string]: m.color }} title={m.nombre}>{m.ini}</i>)}</span>;
}

interface Props {
  c: CitaAgenda; abrir: (c: CitaAgenda, el?: HTMLElement) => void; estilo?: React.CSSProperties; plano?: boolean; corto?: boolean; detalle?: boolean;
  arrastrable?: boolean; estado?: 'hueco' | 'provisional'; agarrar?: (e: React.PointerEvent, modo: 'mover' | 'estirar') => void; marcas?: Map<number, MarcaMedico>;
  /** Columna de un médico (pestaña Médicos): solo sus estudios y «+N» por los de los demás. */ medico?: number | null;
}
export function Bloque({ c, abrir, estilo, plano, corto, detalle, arrastrable, estado, agarrar, marcas, medico }: Props) {
  const meds = medicosDe(c, marcas);
  const est = estudiosDe(c, medico);
  const mas = est.otros ? ` (+${est.otros} de otro médico)` : '';
  return (
    <button type="button" onPointerDown={arrastrable ? (e) => agarrar?.(e, 'mover') : undefined} data-vis={vis(c)} data-cita={c.id}
      className={cita({ plano, corto, detalle, urgente: !!c.urgente, movible: arrastrable, estado })}
      style={{ ...estilo, ['--k' as string]: colorDe(c) }} onClick={(e) => abrir(c, e.currentTarget)}
      title={`${h12(c.hora)} · ${c.nombre} · ${estudiosTxt(c)}${mas} · ${nombreEstado(c)}${meds.length ? ` · ${meds.map((m) => m.nombre).join(', ')}` : ''}`}>
      {detalle && <Burbujas c={c} marcas={marcas} donde="detalle" />}
      {detalle ? (
        <>
          <span className={CITA.linea1}><b className={CITA.horaDet}>{c.hora ? h12(c.hora) : 'Sin hora'}</b><span className={CITA.separador}> — </span>
            <b className={CITA.nombreDet}>{c.urgente && <Icono n="siren" />}<span className="min-w-0 truncate">{c.nombre}</span></b>{c.turno && <em className={CITA.turnoDet}>{c.turno}</em>}<small>· {c.duracion} min</small></span>
          <span className={CITA.estudio(false, true)}>{est.txt}{est.costo != null && est.costo > 0 ? ` · ${dinero(est.costo)}` : ''}</span>
          <span className={CITA.datos}>
            {meds.length > 0 && <span><Icono n="stethoscope" /> {meds.map((m) => m.nombre).join(', ')}</span>}
            {c.pagado ? <span className={CITA.pagado}><Icono n="wallet" /> {c.metodo_pago_nombre ?? 'Cobrada'}</span> : c.costo_final ? <span className={CITA.pendiente}><Icono n="hourglass" /> Por cobrar</span> : null}
            <Origen c={c} />
            {c.estado === 'completada' && c.asiento_id && <span><Icono n="notebook" /> Asiento #{c.asiento_id}</span>}
          </span>
        </>
      ) : (
        <>
          {/* compacto: la hora y la burbuja del médico van en la misma línea (no tapan el nombre); lo demás se oculta si no cabe */}
          <span className={CITA.hora}><span className={CITA.horaTexto}>{c.hora ? h12(c.hora) : 'Sin hora'}</span>{c.turno && <em className={CITA.turno}>{c.turno}</em>}<Burbujas c={c} marcas={marcas} donde="compacta" /></span>
          <b className={CITA.nombre(corto)}>{c.urgente && <Icono n="siren" />}<span className="min-w-0 truncate">{c.nombre}</span></b>
          <span className={CITA.estudio(corto)}>{est.txt}</span>
        </>
      )}
      {arrastrable && !plano && <span className={CITA.asa(!!c.duracion_manual)} aria-hidden="true" title="Arrastra para cambiar la duración" onPointerDown={(e) => agarrar?.(e, 'estirar')} onClick={(e) => e.stopPropagation()} />}
    </button>
  );
}
