import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CLAVES_VITALES, VITALES, evaluarVital, type ContextoNota } from '@ecovita/shared';
import { Boton, Icono, Modal, fecha, toast } from '@/kit';
import { invalidar } from '@/lib/consulta';
import { conPdf, pdf } from '../api';
import { anular, eliminar } from '../acciones';
import * as api from './api';
import { TarjetaMedico } from './Medico';

/**
 * Lectura de una nota firmada o anulada (nota-evolucion.php › lectura): SOAP con signos interpretados, próximo control,
 * adendas (F2) con «Agregar adenda», la firma (fecha y hora, F4) y el médico firmante con firma y sello. Sin «Reeditar».
 */
const fh = (f: string) => { const [d, h] = f.split(' '); return `${fecha(d!)}${h ? ` a las ${h}` : ''}`; };

export function Lectura({ c, clave }: { c: ContextoNota; clave: string }) {
  const n = c.nota!, o = c.origen, nav = useNavigate();
  const [adenda, setAdenda] = useState(false);
  const recargar = () => invalidar(clave);
  const vit = CLAVES_VITALES.filter((k) => n.vitales[k] != null).map((k) => ({ k, v: n.vitales[k]!, r: evaluarVital(k, n.vitales[k]) }));
  const Bloque = ({ num, t, html }: { num: number; t: string; html: string }) => (
    <section className="nt-lec__b"><h4><span className="nt-sec__num">{num}</span> {t}</h4>
      {html ? <div className="nt-rap__html" dangerouslySetInnerHTML={{ __html: html }} /> : <p className="ck-muted">— Sin contenido —</p>}</section>);
  return (
    <div className="nt-form">
      <div className="nt-form__main ck-apilado">
        <article className="ck-card nt-lec">
          {n.estado === 'anulado' && <div className="nt-rap__anul"><Icono n="ban" /> <b>Nota anulada.</b> Motivo: {n.motivo_anulacion || 'no indicado'}</div>}
          <p className="nt-lec__meta"><Icono n="calendar" /> {fecha(n.fecha)}{n.hora ? ` · ${n.hora}` : ''}{n.proximo_control && <> · Próximo control: <b>{fecha(n.proximo_control)}</b></>}
            {n.firmado_en && <> · <Icono n="signature" /> Firmada el {fh(n.firmado_en)}</>}</p>
          {/* El HTML viene saneado por la API (lista blanca del CRM). */}
          <Bloque num={1} t="Subjetivo — motivo y evolución referida" html={n.subjetivo} />
          {vit.length > 0 && <section className="nt-lec__b"><h4><span className="nt-sec__num">2</span> Signos vitales</h4><div className="nt-rap__vit">
            {vit.map(({ k, v, r }) => <div key={k} className={`is-${r?.estado ?? 'ok'}`}><small>{VITALES[k].label}</small><b>{v}<i>{VITALES[k].unit}</i></b>{r && <em>{r.texto}</em>}</div>)}</div></section>}
          <Bloque num={3} t="Objetivo — hallazgos del examen" html={n.objetivo} />
          <Bloque num={4} t="Análisis / impresión clínica" html={n.analisis} />
          <Bloque num={5} t="Plan / indicaciones" html={n.plan} />
          <section className="nt-lec__b"><h4><span className="nt-sec__num">6</span> Adendas</h4>
            {n.adendas.length ? n.adendas.map((a) => <div key={a.id} className="nt-rap__adenda"><small>{fh(a.fecha)} · {a.autor} · Motivo: {a.motivo}</small><p>{a.texto}</p></div>)
              : <p className="ck-muted">Sin adendas. Una nota firmada no se edita: si hay que corregir o completar algo, se agrega una adenda.</p>}</section>
          <div className="nt-lec__acts">
            {conPdf(n) && <><Boton variante="primary" icono="file-text" onClick={() => pdf(n.id)}>Ver PDF</Boton>
              <Boton variante="ghost" icono="download" onClick={() => pdf(n.id, true)}>Descargar</Boton></>}
            {c.perm.crear && n.estado === 'finalizado' && <Boton variante="soft" icono="file-plus-2" onClick={() => setAdenda(true)}>Agregar adenda</Boton>}
            {c.perm.eliminar && n.estado === 'finalizado' && <Boton variante="ghost" icono="ban" onClick={() => void anular(n).then((ok) => ok && recargar())}>Anular</Boton>}
            {c.perm.eliminar && <Boton variante="danger-ghost" icono="trash-2" onClick={() => void eliminar([n.id], n.codigo).then((ok) => ok && nav(api.rutas.episodio(o.origen, o.id), { replace: true }))}>Papelera</Boton>}
            <Link className="ck-btn ck-btn--ghost" to={api.rutas.episodio(o.origen, o.id)}><Icono n="files" /> Todas las notas de {o.origen === 'evaluacion' ? 'la evaluación' : 'la consulta'}</Link>
          </div>
        </article>
      </div>
      <aside className="nt-rail"><section className="ck-card nt-rail__c"><h3><Icono n="stethoscope" /> Médico firmante</h3>
        {n.medico_firma_id ? <TarjetaMedico id={n.medico_firma_id} /> : <p className="ck-muted">Sin médico firmante. Redactó: {n.redacto || '—'}</p>}</section></aside>
      <ModalAdenda abierto={adenda} id={n.id} codigo={n.codigo} cerrar={() => setAdenda(false)} listo={recargar} />
    </div>
  );
}

function ModalAdenda({ abierto, id, codigo, cerrar, listo }: { abierto: boolean; id: number; codigo: string; cerrar: () => void; listo: () => void }) {
  const [texto, setTexto] = useState(''), [motivo, setMotivo] = useState(''), [ocupado, setOcupado] = useState(false);
  const guardar = async () => {
    setOcupado(true);
    try { toast('ok', (await api.adenda(id, texto.trim(), motivo.trim())).msg); setTexto(''); setMotivo(''); cerrar(); listo(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={cerrar} titulo={`Adenda a la nota ${codigo}`} icono="file-plus-2" subtitulo="Queda debajo de la nota con la fecha, la hora, tu nombre y el motivo. La nota firmada no cambia."
      pie={<><Boton onClick={cerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} disabled={!texto.trim() || !motivo.trim()} onClick={() => void guardar()}>Agregar adenda</Boton></>}>
      <div className="ck-apilado">
        <label className="ck-field"><span className="ck-label">Motivo</span><input className="ck-input" maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej. error de transcripción, resultado que llegó después…" /></label>
        <label className="ck-field"><span className="ck-label">Texto de la adenda</span><textarea className="ck-textarea" rows={6} maxLength={4000} value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
      </div>
    </Modal>
  );
}
