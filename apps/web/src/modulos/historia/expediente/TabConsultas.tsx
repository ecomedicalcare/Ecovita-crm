import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ConsultaHistoria, ExpedienteHc } from '@ecovita/shared';
import { Boton, Icono, Vacio, abrirMenu, confirmar, fechaHora, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveConsulta, consulta, enCrm, enviar, pdf } from '../api';
import { CabezaPane, errorDe, fechaLarga, hora, norm, tipoI } from '../util';
import { Detalle } from './Detalle';
import '@/kit/estilos/modulos/historia.css';

/**
 * Consultas: buscador dentro de las consultas, filtro por médico, abrir / cerrar todas y cada consulta plegable con su
 * detalle y acciones (continuar, descartar, PDF, cambios, receta / orden, adenda y reabrir para el superadmin).
 */
interface Props {
  d: ExpedienteHc;
  foco: number | null;
  agenda: boolean;
  nueva: () => void;
  editar: (id: number) => void;
  comparar: (id: number) => void;
}

export function TabConsultas({ d, foco, agenda, nueva, editar, comparar }: Props) {
  const [q, setQ] = useState('');
  const [med, setMed] = useState('');
  const [abiertas, setAbiertas] = useState<Set<number>>(new Set());
  useEffect(() => {
    if (!foco) return;
    setQ(''); setMed('');
    setAbiertas((a) => new Set(a).add(foco));
    window.setTimeout(() => {
      const el = document.querySelector(`.hc-ci[data-cid="${foco}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el?.classList.add('is-flash');
    }, 150);
  }, [foco]);
  const cons = d.consultas;
  const medicos = useMemo(() => [...new Map(cons.filter((c) => c.medico_id).map((c) => [c.medico_id!, c.medico_nombre])).entries()], [cons]);
  const nq = norm(q);
  const ls = cons.filter((c) => (!med || String(c.medico_id) === med)
    && (!nq || norm([c.motivo_consulta, c.diagnostico_nombre, c.diagnostico_cie10, c.plan_tratamiento, c.enfermedad_actual, c.examen_fisico, c.indicaciones].join(' ')).includes(nq)));
  const alternar = (id: number) => setAbiertas((a) => { const n = new Set(a); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <>
      <CabezaPane ico="stethoscope" titulo="Consultas" sub="Cada consulta queda cerrada y firmada; para corregir se agrega una adenda."
        cta={d.puede.consultar && <Boton variante="primary" tamano="sm" icono="plus" onClick={nueva}>Nueva consulta</Boton>} />
      {!cons.length ? <Vacio icono="stethoscope" titulo="Sin consultas" detalle="Cuando registres una consulta, aparecerá aquí con todo su detalle." /> : (
        <>
          <div className="hc-ctools">
            <div className="ck-search"><Icono n="search" /><input type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en las consultas (motivo, diagnóstico, plan…)" aria-label="Buscar en las consultas" /></div>
            {medicos.length > 1 && (
              <select className="ck-select" value={med} onChange={(e) => setMed(e.target.value)} aria-label="Médico">
                <option value="">Todos los médicos</option>{medicos.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
              </select>
            )}
            <Boton variante="ghost" tamano="sm" icono="chevrons-up-down"
              onClick={() => setAbiertas(cons.every((c) => abiertas.has(c.id)) ? new Set() : new Set(cons.map((c) => c.id)))}>Abrir / cerrar todas</Boton>
          </div>
          <div className="hc-clist">
            {ls.length ? ls.map((c, i) => <Item key={c.id} d={d} c={c} i={i} abierta={abiertas.has(c.id)} alternar={alternar} agenda={agenda} editar={editar} comparar={comparar} />)
              : <div className="hc-box__vacio hc-pad"><Icono n="search-x" /> Ninguna consulta coincide.</div>}
          </div>
        </>
      )}
    </>
  );
}

function Item({ d, c, i, abierta, alternar, agenda, editar, comparar }: { d: ExpedienteHc; c: ConsultaHistoria; i: number; abierta: boolean; alternar: (id: number) => void } & Pick<Props, 'agenda' | 'editar' | 'comparar'>) {
  const t = tipoI(c.tipo_consulta);
  const borr = c.estado === 'borrador';
  return (
    <article className={`hc-ci${borr ? ' is-draft' : ''}${abierta ? ' is-open' : ''}`} data-cid={c.id} style={{ ['--k' as string]: t.c, ['--i' as string]: Math.min(i, 12) }}>
      <button type="button" className="hc-ci__h" aria-expanded={abierta} onClick={() => alternar(c.id)}>
        <span className="hc-ci__ico"><Icono n={t.ico} /></span>
        <span className="hc-ci__t">
          <b>{c.diagnostico_nombre || c.motivo_consulta || 'Consulta'}{c.diagnostico_cie10 && <> <span className="ck-code">{c.diagnostico_cie10}</span></>}</b>
          <small>{fechaLarga(c.fecha_consulta)} · {hora(c.fecha_consulta)} · {t.l} · {c.medico_nombre || 'Sin médico'}</small>
        </span>
        <span className="hc-ci__tags">
          {borr ? <span className="ck-tag ck-tag--warn"><Icono n="file-pen-line" /> Borrador</span> : <span className="ck-tag ck-tag--ok"><Icono n="lock" /> Cerrada</span>}
          {c.n_adendas > 0 && <span className="ck-tag ck-tag--info" title="Adendas"><Icono n="message-square-plus" /> {c.n_adendas}</span>}
          {c.tiene_privadas && c.ve_privadas && <span className="ck-tag" title="Tiene notas privadas"><Icono n="lock-keyhole" /></span>}
          {c.cita_id && <span className="ck-tag" title="Vinculada a una cita"><Icono n="calendar-check" /></span>}
        </span>
        <span className="hc-ci__chev"><Icono n="chevron-down" /></span>
      </button>
      {abierta && <div className="hc-ci__b"><Cuerpo d={d} c={c} agenda={agenda} editar={editar} comparar={comparar} /></div>}
    </article>
  );
}

function Cuerpo({ d, c, agenda, editar, comparar }: { d: ExpedienteHc; c: ConsultaHistoria } & Pick<Props, 'agenda' | 'editar' | 'comparar'>) {
  const { datos: r, error, recargar } = useConsulta(claveConsulta(c.id), () => consulta(c.id), { frescoMs: 5_000 });
  const pid = d.paciente.id;
  const accion = async (fn: () => Promise<{ msg?: string }>, despues?: () => void) => {
    try { const x = await fn(); toast('ok', x.msg ?? 'Listo.'); despues?.(); } catch (e) { toast('error', errorDe(e)); }
  };
  const descartar = async () => {
    if ((await confirmar({ title: '¿Descartar este borrador?', text: 'La consulta no se guardó como cerrada. Se quitará del expediente.', icon: 'warning', confirmButtonText: 'Descartar' })).isConfirmed)
      void accion(() => enviar('consulta_eliminar', { id: c.id }));
  };
  const adenda = async () => {
    const x = await confirmar({ title: 'Agregar adenda', input: 'textarea', inputLabel: 'La consulta cerrada no se modifica: la adenda queda registrada con tu nombre, fecha y hora.',
      inputPlaceholder: 'Resultado recibido, aclaración, corrección…', confirmButtonText: 'Agregar', inputValidator: (v: string) => (!v.trim() ? 'Escribe el texto de la adenda' : null) });
    if (x.isConfirmed) void accion(() => enviar('adenda_agregar', { id: c.id, texto: x.value }), recargar);
  };
  const reabrir = async () => {
    const x = await confirmar({ title: '¿Reabrir la consulta?', icon: 'warning', input: 'text', inputLabel: 'Queda registrado en el expediente como adenda. Los medicamentos que generó vuelven al borrador.',
      inputPlaceholder: 'Motivo de la corrección', confirmButtonText: 'Reabrir', inputValidator: (v: string) => (!v.trim() ? 'Indica el motivo' : null) });
    if (x.isConfirmed) void accion(() => enviar('consulta_reabrir', { id: c.id, motivo: x.value }), () => editar(c.id));
  };
  const docs = (b: HTMLElement) => abrirMenu(b, [
    { ico: 'pill', txt: 'Receta con los medicamentos de esta consulta', href: enCrm.receta(pid, { consulta: c.id }) },
    { ico: 'flask-conical', txt: 'Orden de laboratorio / imágenes', href: enCrm.orden(pid, c.id) },
    { ico: 'award', txt: 'Certificado médico', href: enCrm.certificadoNuevo(pid) },
  ]);
  const cerrada = c.estado === 'cerrada';
  return (
    <>
      <div className="hc-ci__det">
        {r ? <Detalle r={r} agenda={agenda} /> : error ? <p className="hc-err">{error}</p> : <div className="ck-skel__bar" />}
      </div>
      <div className="hc-ci__foot">
        <span className="ck-muted hc-ci__sig">
          {cerrada ? <><Icono n="lock" /> Cerrada{c.cerrada_en ? ` el ${fechaHora(c.cerrada_en)}` : ''}</> : <><Icono n="file-pen-line" /> Borrador · {c.es_mia ? 'tuyo' : 'de otro usuario'}</>}
        </span>
        <div className="ck-acts">
          {c.puede_editar && <Boton variante="primary" tamano="sm" icono="pencil" onClick={() => editar(c.id)}>Continuar</Boton>}
          {c.puede_editar && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void descartar()}>Descartar</Boton>}
          {cerrada && <Boton variante="ghost" tamano="sm" icono="file-text" onClick={() => void pdf(pid, c.id).catch((e) => toast('error', errorDe(e)))}>PDF</Boton>}
          {cerrada && r?.anterior && <Boton variante="ghost" tamano="sm" icono="git-compare-arrows" onClick={() => comparar(c.id)}>Cambios</Boton>}
          {cerrada && <Boton variante="ghost" tamano="sm" icono="file-plus-2" onClick={(e) => docs(e.currentTarget)}>Receta / orden</Boton>}
          {cerrada && <Link className="ck-btn ck-btn--ghost ck-btn--sm" to={`/notas-evolucion/consulta/${c.id}`}><Icono n="notebook-pen" /> Notas de evolución</Link>}
          {cerrada && d.puede.editar && <Boton variante="ghost" tamano="sm" icono="message-square-plus" onClick={() => void adenda()}>Adenda</Boton>}
          {cerrada && d.puede.admin && <Boton variante="ghost" tamano="sm" icono="lock-open" onClick={() => void reabrir()}>Reabrir</Boton>}
        </div>
      </div>
    </>
  );
}
