import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ESTADOS_NOTA, EVOLUCIONES, NOTAS_POR_PAGINA, evaluarVital, peorTa, type NotaFila } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Paginacion, Vacio, fecha, nf } from '@/kit';
import { invalidar, useConsulta } from '@/lib/consulta';
import { abrir, conPdf, crm } from '../api';
import { anular, eliminar } from '../acciones';
import * as api from '../nota/api';
import { Cabecera } from '../nota/Cabecera';
import { Estudios } from './Estudios';
import { TendenciaVitales } from './Tendencia';
import '../notas.css';
import '../notas-2.css';
import '../nota/nota.css';

/**
 * El episodio (nota-evolucion.php › línea de tiempo): resumen, estudios de la evaluación en vivo, tendencia de signos
 * vitales e historial de notas (10 por página) con continuar/ver, PDF, anular y papelera. Sirve para una evaluación o una
 * consulta de Historia clínica (F1): /notas-evolucion/evaluacion/:id o /notas-evolucion/consulta/:id.
 */
export default function PaginaEpisodio() {
  const { origen: op, id: idp } = useParams(), origen = op === 'consulta' ? 'consulta' : 'evaluacion', id = Number(idp) || 0;
  const k = api.claveEpisodio(origen, id);
  const { datos: e, error } = useConsulta(k, () => api.episodio(k), { cadaMs: 60_000 });
  const [pag, setPag] = useState(1);
  const estilo = { ['--ck-acc' as string]: '#0891b2', ['--ck-acc2' as string]: '#67e8f9' };
  if (error) return <div className="ck-page" style={estilo}><Vacio icono="triangle-alert" error titulo="No se pudo abrir el episodio" detalle={error} /></div>;
  if (!e) return <div className="ck-page" style={estilo}><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  const r = e.resumen, puede = e.perm.crear && e.origen_abierto, listo = () => invalidar(k);
  const dias = r.ultima ? Math.max(0, Math.round((Date.now() - new Date(`${r.ultima}T12:00:00`).getTime()) / 86_400_000)) : null;
  const paginas = Math.max(1, Math.ceil(e.notas.length / NOTAS_POR_PAGINA)), p = Math.min(pag, paginas), vis = e.notas.slice((p - 1) * NOTAS_POR_PAGINA, p * NOTAS_POR_PAGINA);
  const nueva = puede && <Link className="ck-btn ck-btn--primary" to={api.rutas.nueva(origen, id)}><Icono n="plus" /> Nueva nota</Link>;
  return (
    <div className="ck-page ck-apilado nt-page" style={estilo}>
      <Cabecera o={e.origen} ico="files" titulo="Notas de evolución" extra={nueva} />
      <section className="ck-sec"><div className="ck-sec__head"><span className="ck-sec__ico"><Icono n="activity" /></span><h2>Resumen {origen === 'evaluacion' ? 'de la evaluación' : 'de la consulta'}</h2></div>
        <div className="nt-kpis nt-kpis--4">
          {([['files', 'Notas registradas', r.total, 'En este episodio', ''], ['circle-check', 'Firmadas', r.firmadas, 'Listas con PDF', 'ok'], ['hourglass', 'Borradores', r.borradores, 'Por completar y firmar', 'warn'],
            ['calendar-days', 'Última nota', r.ultima ? fecha(r.ultima) : '—', dias == null ? 'Aún sin notas' : dias === 0 ? 'Hoy' : `Hace ${dias} día${dias === 1 ? '' : 's'}`, 'info']] as const).map(([ico, t, v, sub, c]) => (
            <article key={t} className={`ck-card nt-kpi${c ? ` nt-kpi--${c}` : ''}`}><span className="nt-kpi__top"><span className="nt-kpi__ico"><Icono n={ico} /></span><span className="ck-lbl">{t}</span></span>
              <span className="nt-kpi__num">{typeof v === 'number' ? nf(v) : v}</span><span className="nt-kpi__sub">{sub}</span></article>))}
        </div></section>
      {origen === 'evaluacion' && <section className="ck-sec"><div className="ck-sec__head"><span className="ck-sec__ico"><Icono n="folder-heart" /></span><h2>Estudios de la evaluación</h2>
        <span className="ck-live" title="Se revisan cada 15 segundos"><span className="ck-live__dot" /><span>En vivo</span></span></div>
        <div className="ck-card nt-estudios-c"><Estudios evalId={id} puedeSubir={e.perm.crear && e.origen.estado !== 'anulado'} /></div></section>}
      {e.tendencia.length >= 2 && <section className="ck-sec"><div className="ck-sec__head"><span className="ck-sec__ico"><Icono n="trending-up" /></span><h2>Tendencia de signos vitales</h2></div>
        <TendenciaVitales puntos={e.tendencia} /></section>}
      <section className="ck-sec"><div className="ck-sec__head"><span className="ck-sec__ico"><Icono n="history" /></span><h2>Historial de notas</h2><span className="ck-count">{nf(r.total)} nota(s) · 10 por página</span></div>
        {!e.notas.length ? <div className="ck-card"><Vacio icono="notebook-pen" titulo={`Aún no hay notas de evolución para ${origen === 'evaluacion' ? 'esta evaluación' : 'esta consulta'}`}
            extra={nueva || undefined} detalle={!e.origen_abierto ? (origen === 'evaluacion' ? 'La evaluación debe estar finalizada para agregarle notas.' : 'La consulta debe estar cerrada para agregarle notas.') : undefined} /></div>
          : <><div className="nt-tl">{vis.map((n, i) => <Item key={n.id} n={n} i={i} perm={e.perm} listo={listo} />)}</div>
            {paginas > 1 && <Paginacion pagina={p} paginas={paginas} total={e.notas.length} desde={(p - 1) * NOTAS_POR_PAGINA + 1} hasta={Math.min(e.notas.length, p * NOTAS_POR_PAGINA)} onIr={setPag} />}</>}
      </section>
    </div>
  );
}

function Item({ n, i, perm, listo }: { n: NotaFila; i: number; perm: { crear: boolean; eliminar: boolean }; listo: () => void }) {
  const est = ESTADOS_NOTA[n.estado], ev = n.evolucion ? EVOLUCIONES[n.evolucion] : null, v = n.vitales;
  const chips: [string, string, string][] = [];
  if (v.ta) chips.push(['TA', v.ta, peorTa(v.ta_s, v.ta_d)?.estado ?? 'ok']);
  if (v.fc != null) chips.push(['FC', String(v.fc), evaluarVital('fc', v.fc)?.estado ?? 'ok']);
  if (v.spo2 != null) chips.push(['SpO₂', `${v.spo2}%`, evaluarVital('spo2', v.spo2)?.estado ?? 'ok']);
  if (v.temperatura != null) chips.push(['T', `${v.temperatura}°`, evaluarVital('temperatura', v.temperatura)?.estado ?? 'ok']);
  const editar = n.estado === 'borrador' && perm.crear;
  return (
    <article className={`ck-card nt-tl__i nt-tl__i--${n.estado}`} style={{ ['--i' as string]: i, ['--k' as string]: est.color }}>
      <div className="nt-tl__head"><span><span className="ck-code">{n.codigo}</span> <b>{fecha(n.fecha)}</b>{n.hora && <small> {n.hora}</small>}</span>
        <span className="nt-tags">{ev && <span className="nt-evo" style={{ ['--k' as string]: ev.color }}><Icono n={ev.ico} /> {ev.t}</span>}
          <span className={`ck-tag ck-tag--${est.tono}`}><Icono n={est.ico} /> {est.t}</span>{n.adendas > 0 && <span className="ck-tag ck-tag--info">{n.adendas} adenda(s)</span>}</span></div>
      <p className="nt-tl__txt">{n.extracto || 'Sin contenido'}</p>
      {(chips.length > 0 || n.estudios > 0) && <div className="nt-tl__meta">{chips.length > 0 && <span className="nt-vit">{chips.map(([k, val, s]) => <span key={k} className={`nt-vit__c is-${s}`}><small>{k}</small> {val}</span>)}</span>}
        {n.estudios > 0 && <span className="nt-adj"><Icono n="paperclip" /> {n.estudios}</span>}</div>}
      <div className="nt-tl__pie"><span className="ck-muted">{n.medico ? `${n.medico.sexo === 'F' ? 'Dra.' : 'Dr.'} ${n.medico.nombre}${n.medico.especialidad ? ` · ${n.medico.especialidad}` : ''}` : `Redactó: ${n.redacto || '—'}`}</span>
        <span className="ck-acts">
          <Link className="ck-btn ck-btn--soft ck-btn--sm" to={api.rutas.nota(n.id)}><Icono n={editar ? 'pencil' : 'eye'} /> {editar ? 'Continuar' : 'Ver'}</Link>
          {conPdf(n) && <Boton variante="ghost" tamano="sm" icono="file-text" onClick={() => abrir(crm.pdf(n.legacy_id!))}>PDF</Boton>}
          {perm.eliminar && n.estado === 'finalizado' && <Boton variante="ghost" tamano="sm" icono="ban" onClick={() => void anular(n).then((ok) => ok && listo())}>Anular</Boton>}
          {perm.eliminar && <BotonIcono icono="trash-2" tono="danger" etiqueta={`Enviar ${n.codigo} a la papelera`} onClick={() => void eliminar([n.id], n.codigo).then((ok) => ok && listo())} />}
        </span></div>
    </article>
  );
}
