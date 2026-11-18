import type { DocFila, OpcionesDocs, PacienteDocsFila, PaginaDocs } from '@ecovita/shared';
import { BotonIcono, Icono, Vacio, fecha as fmtFecha } from '@/kit';
import { tipoDe } from './api';
import { menuDoc } from './acciones';
import { abrirEnvio, resumenEnvio } from './envio/util';

/**
 * Lista de documentos o de pacientes (las dos vistas de indicaciones.php). Documentos: casilla para seleccionar,
 * tipo con su color, número, paciente, médico, resumen, vigencia con anillo y menú ⋯. Pacientes: una fila por paciente
 * con sus conteos por tipo y el último documento; abre su expediente.
 */
const anillo = (pct: number, est: string) => (
  <span className={`dm-anillo is-${est}`} style={{ ['--p' as string]: `${pct}%` }} title={{ vigente: 'Vigente', pronto: 'Vence pronto', vencida: 'Vencida', anulada: 'Anulada' }[est]} />
);
export const ini = (n: string | null | undefined) => (n ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]!.toUpperCase()).join('');

export function TablaDocs({ d, op, sel, setSel, editar, verPac }: { d: PaginaDocs<DocFila>; op: OpcionesDocs; sel: number[]; setSel: (s: number[]) => void; editar: (id: number) => void; verPac: (pid: number) => void }) {
  if (!d.items.length) return <Vacio icono="file-search" titulo="Sin documentos" detalle="Cambia los filtros o emite uno nuevo." />;
  const todos = d.items.every((x) => sel.includes(x.id));
  return (
    <div className="dm-tabla-cont"><div className="dm-tabla" role="table">
      <div className="dm-fila is-cab" role="row">
        <label className="dm-chk"><input type="checkbox" checked={todos} onChange={() => setSel(todos ? sel.filter((x) => !d.items.some((y) => y.id === x)) : [...new Set([...sel, ...d.items.map((x) => x.id)])])} aria-label="Seleccionar página" /></label>
        <span className="dm-cab-tarj">Seleccionar página</span>
        <span>Documento</span><span>Paciente</span><span className="is-ocultable">Contenido</span><span>Vigencia</span><span className="dm-acts-cab">Acciones</span>
      </div>
      {d.items.map((x, i) => {
        const t = tipoDe(op.tipos, x.tipo), on = sel.includes(x.id);
        return (
          <div key={x.id} role="row" className={`dm-fila${on ? ' is-sel' : ''}${x.estado === 'anulada' ? ' is-anulada' : ''}`} style={{ ['--k' as string]: t.color, ['--i' as string]: i }}>
            <label className="dm-chk"><input type="checkbox" checked={on} onChange={() => setSel(on ? sel.filter((y) => y !== x.id) : [...sel, x.id])} aria-label={`Seleccionar ${x.numero}`} /></label>
            <span className="dm-doc"><span className="dm-sym is-mini">{t.simbolo}</span><span><b>{x.numero}</b><small>{t.label} · {fmtFecha(x.fecha)}{x.impresa ? ` · impreso ${x.impresa}×` : ''}</small></span></span>
            <button type="button" className="dm-pac" onClick={() => verPac(x.paciente.id)}><span className="dm-av">{ini(x.paciente.nombre)}</span>
              <span><b>{x.paciente.nombre}</b><small>{[x.paciente.cedula, x.paciente.edad != null ? `${x.paciente.edad} años` : '', x.medico].filter(Boolean).join(' · ')}</small></span></button>
            <span className="dm-res is-ocultable">{x.controlado && <Icono n="shield-alert" className="dm-ctrl" />}{x.diagnostico && <em>{x.diagnostico}</em>}{x.resumen || '—'}</span>
            <span className="dm-vig">{anillo(x.vig.pct, x.vig.estado)}<small>{x.estado === 'anulada' ? 'Anulada' : x.vig.restantes < 0 ? 'Vencida' : `${x.vig.restantes} d`}</small></span>
            <span className="dm-acts">{op.perm.imprimir && x.estado !== 'anulada' && <BotonIcono icono="send" className={`dm-btn-enviar${x.envio ? ' is-enviado' : ''}`}
              etiqueta={x.envio ? resumenEnvio(x.envio) : 'Enviar al paciente'} onClick={() => abrirEnvio(x.id)} />}
              <BotonIcono icono="ellipsis" etiqueta={`Acciones de ${x.numero}`} onClick={(e) => menuDoc(e.currentTarget, x, op, editar, () => verPac(x.paciente.id))} /></span>
          </div>
        );
      })}
    </div></div>
  );
}

export function TablaPacientes({ d, op, verPac }: { d: PaginaDocs<PacienteDocsFila>; op: OpcionesDocs; verPac: (pid: number) => void }) {
  if (!d.items.length) return <Vacio icono="users" titulo="Sin pacientes" detalle="Nadie tiene documentos con estos filtros." />;
  return (
    <div className="dm-cards">
      {d.items.map((p, i) => (
        <button key={p.id} type="button" className="dm-pcard ck-card" style={{ ['--i' as string]: i }} onClick={() => verPac(p.id)}>
          <span className="dm-av is-g" data-sexo={p.sexo ?? ''}>{ini(p.nombre)}</span>
          <span className="dm-pcard__t"><b>{p.nombre}</b><small>{[p.cedula, p.edad != null ? `${p.edad} años` : ''].filter(Boolean).join(' · ')}</small></span>
          <span className="dm-pcard__n"><b>{p.total}</b><small>{p.vigentes} vigente{p.vigentes === 1 ? '' : 's'}</small></span>
          <span className="dm-pcard__tipos">{Object.entries(p.conteos).map(([k, n]) => { const t = tipoDe(op.tipos, k); return <span key={k} className="dm-tag" style={{ ['--k' as string]: t.color }}>{t.simbolo} {n}</span>; })}</span>
          <span className="dm-pcard__ult"><Icono n="clock" /> {fmtFecha(p.ultima)} · {p.ultimo.numero}{p.ultimo.medico ? ` · ${p.ultimo.medico}` : ''}</span>
        </button>
      ))}
    </div>
  );
}
