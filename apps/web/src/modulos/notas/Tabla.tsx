import { ESTADOS_NOTA, EVOLUCIONES, evaluarVital, peorTa, type NotaFila, type OpcionesNotas, type PaginaNotas } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, fecha, iniciales, nf } from '@/kit';
import { useNavigate } from 'react-router-dom';
import { abrir, conPdf, crm, rutasNotas } from './api';
import { menuFila } from './acciones';

/**
 * Tabla de notas (la de Órdenes: .ck-lista + .ck-filas; renderRow del CRM): nota (código, fecha y hora, extracto),
 * paciente (edad a la fecha de la nota, sexo, documento), origen, médico firmante, evolución, signos vitales con color,
 * estudios, estado y acciones. Clic en la fila = vista rápida.
 */
interface Props { d: PaginaNotas; op: OpcionesNotas; sel: number[]; setSel: (v: number[]) => void; filtrado: boolean; limpiar: () => void; nueva: () => void; rapida: (n: NotaFila) => void; listo: () => void }

const sexo = (s: string) => (s === 'F' ? 'Femenino' : s === 'M' ? 'Masculino' : '');
function Vitales({ v }: { v: NotaFila['vitales'] }) {
  const chips: [string, string, string][] = [];
  if (v.ta) chips.push(['TA', v.ta, peorTa(v.ta_s, v.ta_d)?.estado ?? '']);
  if (v.fc != null) chips.push(['FC', String(v.fc), evaluarVital('fc', v.fc)?.estado ?? '']);
  if (v.spo2 != null) chips.push(['SpO₂', `${v.spo2}%`, evaluarVital('spo2', v.spo2)?.estado ?? '']);
  if (v.temperatura != null) chips.push(['T', `${v.temperatura}°`, evaluarVital('temperatura', v.temperatura)?.estado ?? '']);
  if (!chips.length) return <span className="ck-muted">Sin registrar</span>;
  return <span className="nt-vit">{chips.map(([k, val, e]) => <span key={k} className={`nt-vit__c is-${e || 'ok'}`}><small>{k}</small> {val}</span>)}</span>;
}

export function TablaNotas({ d, op, sel, setSel, filtrado, limpiar, nueva, rapida, listo }: Props) {
  const ids = d.items.map((n) => n.id), todos = ids.length > 0 && ids.every((x) => sel.includes(x));
  if (!d.items.length) return (
    <div className="ck-empty"><div className="ck-empty__ico"><Icono n="notebook-pen" /></div>
      <div className="ck-empty__t">{filtrado ? 'Ninguna nota coincide' : 'Aún no hay notas de evolución'}</div>
      <div className="ck-empty__s">{filtrado ? 'Cambia la búsqueda o quita algún filtro.' : 'Crea la primera desde una evaluación o una consulta con «Nueva nota».'}</div>
      {filtrado ? <Boton variante="ghost" tamano="sm" icono="filter-x" onClick={limpiar}>Quitar filtros</Boton> : op.perm.crear && <Boton variante="primary" icono="plus" onClick={nueva}>Nueva nota</Boton>}
    </div>);
  return (
    <div className="ck-filas-cont"><div className="ck-filas nt-filas" role="table" aria-label="Notas de evolución">
      <div className="ck-fila is-cab" role="row">
        <label className="ck-fila__chk"><input type="checkbox" aria-label="Seleccionar página" checked={todos}
          ref={(el) => { if (el) el.indeterminate = !todos && ids.some((x) => sel.includes(x)); }}
          onChange={() => setSel(todos ? sel.filter((x) => !ids.includes(x)) : [...new Set([...sel, ...ids])])} /></label>
        <span className="ck-fila__cab-tarj">Seleccionar página</span>
        <span role="columnheader">Nota y paciente</span><span role="columnheader">Origen</span><span role="columnheader">Médico firmante</span>
        <span role="columnheader">Evolución</span><span role="columnheader">Signos vitales</span><span role="columnheader">Estudios</span><span role="columnheader">Estado</span>
        <span role="columnheader" className="ck-fila__acts">Acciones</span>
      </div>
      {d.items.map((n, i) => <Fila key={n.id} n={n} i={i} op={op} marcada={sel.includes(n.id)} alternar={() => setSel(sel.includes(n.id) ? sel.filter((x) => x !== n.id) : [...sel, n.id])}
        rapida={() => rapida(n)} listo={listo} />)}
    </div></div>
  );
}

function Fila({ n, i, op, marcada, alternar, rapida, listo }: { n: NotaFila; i: number; op: OpcionesNotas; marcada: boolean; alternar: () => void; rapida: () => void; listo: () => void }) {
  const est = ESTADOS_NOTA[n.estado], ev = n.evolucion ? EVOLUCIONES[n.evolucion] : null, m = n.medico, nav = useNavigate();
  return (
    <div role="row" className={`ck-fila is-click nt-fila nt-fila--${n.estado}${marcada ? ' is-sel' : ''}`} style={{ ['--i' as string]: Math.min(i, 12), ['--k' as string]: est.color }}
      title="Clic para la vista rápida" onClick={(e) => { if (!(e.target as HTMLElement).closest('a, button, input, label')) rapida(); }}>
      <label className="ck-fila__chk"><input type="checkbox" checked={marcada} onChange={alternar} aria-label={`Seleccionar ${n.codigo}`} /></label>
      <div className="ck-fila__main ck-rec">
        <span className="ck-rec__ico ck-rec__ico--av" style={{ ['--k' as string]: n.paciente.sexo === 'F' ? '#db2777' : '#2563eb' }}>{iniciales(n.paciente.nombre)}</span>
        <div className="ck-rec__t">
          <b className="ck-rec__name">{n.paciente.nombre}</b>
          <span className="ck-rec__sub">{[n.paciente.edad || 'Edad N/D', sexo(n.paciente.sexo), n.paciente.documento].filter(Boolean).join(' · ')}</span>
          <span className="ck-rec__sub"><span className="ck-code">{n.codigo}</span> · {fecha(n.fecha)}{n.hora ? ` ${n.hora}` : ''}</span>
          {n.extracto && <span className="nt-extracto">{n.extracto}</span>}
        </div>
      </div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Origen</span>
        <span className="nt-origen"><Icono n={n.origen === 'consulta' ? 'dna' : 'stethoscope'} /> {n.origen_codigo || '—'}</span>
        <small>{n.origen === 'consulta' ? 'Consulta HC' : 'Evaluación'}</small></div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Médico</span>
        {m ? <><b>{m.sexo === 'F' ? 'Dra.' : 'Dr.'} {m.nombre}</b><small>{[m.especialidad, m.cmd && `CMD ${m.cmd}`].filter(Boolean).join(' · ')}</small></>
          : <><span className="ck-muted">Sin médico firmante</span>{n.redacto && <small>Redactó: {n.redacto}</small>}</>}</div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Evolución</span>
        {ev ? <span className="nt-evo" style={{ ['--k' as string]: ev.color }}><Icono n={ev.ico} /> {ev.t}</span> : <span className="ck-muted">Sin definir</span>}</div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Signos vitales</span><Vitales v={n.vitales} /></div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Estudios</span>
        {n.estudios ? <span className="nt-adj" title="Adjuntos de la nota y estudios de su evaluación"><Icono n="paperclip" /> {nf(n.estudios)}</span> : <span className="ck-muted">—</span>}</div>
      <div className="nt-tags">
        <span className={`ck-tag ck-tag--${est.tono}`}><Icono n={est.ico} /> {est.t}</span>
        {n.viejo && <span className="ck-tag ck-tag--danger" title="Borrador con más de 3 días sin firmar"><Icono n="triangle-alert" /> +3 días</span>}
        {n.adendas > 0 && <span className="ck-tag ck-tag--info" title="Correcciones agregadas después de firmar"><Icono n="file-plus-2" /> {nf(n.adendas)} adenda(s)</span>}
      </div>
      <div className="ck-fila__acts">
        <BotonIcono icono={n.estado === 'borrador' && op.perm.crear ? 'pencil' : 'eye'} etiqueta={n.estado === 'borrador' && op.perm.crear ? 'Continuar la nota' : 'Ver la nota'} onClick={() => nav(rutasNotas.nota(n.id))} />
        {conPdf(n) && <BotonIcono icono="file-text" etiqueta="Abrir el PDF" onClick={() => abrir(crm.pdf(n.legacy_id!))} />}
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(e) => menuFila(e.currentTarget, n, op, rapida, listo)} />
      </div>
    </div>
  );
}
