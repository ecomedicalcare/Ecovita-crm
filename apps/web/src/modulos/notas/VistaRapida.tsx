import { useNavigate } from 'react-router-dom';
import { ESTADOS_NOTA, EVOLUCIONES, VITALES, type NotaFila, type OpcionesNotas } from '@ecovita/shared';
import { Boton, Icono, Panel, fecha } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { anular, eliminar } from './acciones';

/**
 * Vista rápida (NotaEvolDrawer del CRM): SOAP con su formato, signos vitales con interpretación, próximo control, motivo
 * si está anulada, adendas (F2), médico firmante y las acciones. El HTML del SOAP llega saneado por la API.
 */
const fhora = (f: string) => { const [d, h] = f.split(' '); return `${fecha(d!)}${h ? ` ${h}` : ''}`; };

export function VistaRapida({ nota, op, cerrar, listo }: { nota: NotaFila | null; op: OpcionesNotas; cerrar: () => void; listo: () => void }) {
  const k = nota ? `/api/notas/detalle?id=${nota.id}` : '';
  const { datos: d, error } = useConsulta(k, () => api.detalle(nota!.id), { activa: !!nota });
  const n = d?.fila ?? nota, est = n ? ESTADOS_NOTA[n.estado] : null, ev = n?.evolucion ? EVOLUCIONES[n.evolucion] : null;
  const hecho = () => { listo(); cerrar(); }, nav = useNavigate();
  const pie = n && <>
    <Boton variante="primary" icono={n.estado === 'borrador' && op.perm.crear ? 'pencil' : 'eye'} onClick={() => nav(api.rutasNotas.nota(n.id))}>{n.estado === 'borrador' && op.perm.crear ? 'Continuar' : 'Abrir la nota'}</Boton>
    {n.estado !== 'borrador' && <Boton variante="ghost" icono="file-text" onClick={() => api.abrir(api.crm.pdf(n.id))}>PDF</Boton>}
    {op.perm.eliminar && n.estado === 'finalizado' && <Boton variante="ghost" icono="ban" onClick={() => void anular(n).then((ok) => ok && hecho())}>Anular</Boton>}
    {op.perm.eliminar && <Boton variante="danger-ghost" icono="trash-2" onClick={() => void eliminar([n.id], n.codigo).then((ok) => ok && hecho())}>Papelera</Boton>}
  </>;
  return (
    <Panel abierto={!!nota} onCerrar={cerrar} antetitulo={n ? `${n.codigo} · ${fecha(n.fecha)}${n.hora ? ` ${n.hora}` : ''}` : ''} iconoAntetitulo="notebook-pen"
      nombre={n?.paciente.nombre ?? ''} meta={n && <span className="nt-rap__meta">
        {est && <span className={`ck-tag ck-tag--${est.tono}`}><Icono n={est.ico} /> {est.t}</span>}
        {ev && <span className="nt-evo" style={{ ['--k' as string]: ev.color }}><Icono n={ev.ico} /> {ev.t}</span>}
        <span className="ck-muted">{[n.paciente.edad, n.paciente.documento, n.origen_codigo].filter(Boolean).join(' · ')}</span></span>}
      pie={pie}>
      {error ? <p className="ck-hint"><Icono n="triangle-alert" /> {error}</p> : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : (
        <div className="nt-rap ck-apilado">
          {d.fila.estado === 'anulado' && <div className="nt-rap__anul"><Icono n="ban" /> <b>Nota anulada.</b> Motivo: {d.fila.motivo_anulacion || 'no indicado'}</div>}
          {d.fila.firmado_en && <p className="ck-hint"><Icono n="signature" /> Firmada el {fhora(d.fila.firmado_en)}</p>}
          <Bloque t="Subjetivo" html={d.subjetivo} />
          {d.vitales.length > 0 && <section className="nt-rap__b"><h4>Signos vitales</h4><div className="nt-rap__vit">
            {d.vitales.map((v) => <div key={v.k} className={`is-${v.estado}`}><small>{VITALES[v.k].label}</small><b>{v.valor}<i>{VITALES[v.k].unit}</i></b>{v.texto && <em>{v.texto}</em>}</div>)}</div></section>}
          <Bloque t="Objetivo" html={d.objetivo} />
          <Bloque t="Análisis / impresión clínica" html={d.analisis} />
          <Bloque t="Plan / indicaciones" html={d.plan} />
          {d.proximo_control && <p className="nt-rap__ctrl"><Icono n="calendar-clock" /> Próximo control: <b>{fecha(d.proximo_control)}</b></p>}
          {d.adendas.length > 0 && <section className="nt-rap__b"><h4>Adendas</h4>{d.adendas.map((a) => (
            <div key={a.id} className="nt-rap__adenda"><small>{fhora(a.fecha)} · {a.autor} · Motivo: {a.motivo}</small><p>{a.texto}</p></div>))}</section>}
          <section className="nt-rap__b"><h4>Médico firmante</h4>{d.fila.medico
            ? <p><b>{d.fila.medico.sexo === 'F' ? 'Dra.' : 'Dr.'} {d.fila.medico.nombre}</b><br /><small>{[d.fila.medico.especialidad, d.exequatur && `Exequátur ${d.exequatur}`, d.fila.medico.cmd && `CMD ${d.fila.medico.cmd}`].filter(Boolean).join(' · ')}</small></p>
            : <p className="ck-muted">Sin médico firmante{d.fila.redacto ? ` · Redactó: ${d.fila.redacto}` : ''}</p>}</section>
          {d.fila.estudios > 0 && <p className="ck-hint"><Icono n="paperclip" /> {d.fila.estudios} estudio(s): se ven en <a href={api.rutasNotas.episodio(d.fila)}>el episodio</a>.</p>}
        </div>)}
    </Panel>
  );
}
/* El HTML del SOAP viene saneado por la API (sanitize-html con la lista blanca del CRM), por eso se puede pintar. */
function Bloque({ t, html }: { t: string; html: string }) {
  return <section className="nt-rap__b"><h4>{t}</h4>{html ? <div className="nt-rap__html" dangerouslySetInnerHTML={{ __html: html }} /> : <p className="ck-muted">— Sin contenido —</p>}</section>;
}
