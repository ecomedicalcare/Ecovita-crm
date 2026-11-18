import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { OpcionesDlBandeja, PacienteDl } from '@ecovita/shared';
import { Boton, Icono, Panel, toast } from '@/kit';
import { enviar, pacientes, qs } from './api';
import { urlDoc } from './eventos';
import { iniciales, sinTildes } from './util';

/** DocNuevo (documentos_legales.js): paciente (solo registrados) → procedimiento, plantilla y médico → cómo se firma. */
type Pac = Pick<PacienteDl, 'id' | 'nombre_completo'> & Partial<PacienteDl>;
const TITULOS = ['¿Para quién es?', '¿Qué documento?', '¿Cómo se firma?'];
const MODOS = [['pad', 'signature', 'Firmar aquí con el pad', 'Abres el documento, el paciente firma en esta pantalla o en la tableta de recepción.'],
  ['paciente', 'tablet', 'Entregar al paciente', 'Pantalla completa: lee a su ritmo, letra grande o voz, confirma cada punto y firma. Sale solo manteniendo presionado.'],
  ['pendiente', 'hourglass', 'Dejar por firmar', 'Queda en la pestaña «Por firmar» para cuando llegue el paciente.']];
function Marca({ t, q }: { t: string; q: string }) {
  const i = q ? sinTildes(t).indexOf(sinTildes(q)) : -1;
  return i < 0 ? <>{t}</> : <>{t.slice(0, i)}<mark>{t.slice(i, i + q.length)}</mark>{t.slice(i + q.length)}</>;
}

export function Asistente({ inicial, op, cerrar, alPendiente }: { inicial: Pac | null; op: OpcionesDlBandeja; cerrar: () => void; alPendiente: () => void }) {
  const nav = useNavigate();
  const [paso, setPaso] = useState(inicial ? 2 : 1);
  const [pac, setPac] = useState<Pac | null>(inicial);
  const [q, setQ] = useState(''), [res, setRes] = useState<{ l: PacienteDl[]; rec: boolean; q: string } | null>(null), [foco, setFoco] = useState(-1);
  const [proc, setProc] = useState(''), [med, setMed] = useState(''), [tpl, setTpl] = useState<number | null>(null), [modo, setModo] = useState(''), [enviando, setEnviando] = useState(false);
  const req = useRef(0), dir = useRef(1);
  useEffect(() => {
    if (paso !== 1) return;
    const n = ++req.current, t = window.setTimeout(() => {
      const b = q.trim().length >= 2 ? q.trim() : '';
      setRes(null);
      pacientes(b).then((r) => { if (n === req.current) { setRes({ l: r.pacientes, rec: r.recientes, q: b }); setFoco(-1); } }).catch((e: Error) => n === req.current && toast('error', e.message));
    }, q ? 260 : 0);
    return () => window.clearTimeout(t);
  }, [q, paso]);
  const procNom = op.procedimientos.find((x) => String(x.id) === proc)?.nombre ?? '';
  const sug = new Set(procNom ? op.plantillas.filter((t) => t.claves.split(',').map((x) => sinTildes(x.trim())).filter(Boolean).some((k) => sinTildes(procNom).includes(k))).map((t) => t.id) : []);
  const tpls = [...op.plantillas].sort((a, b) => Number(sug.has(b.id)) - Number(sug.has(a.id)));
  useEffect(() => { if (paso === 2 && tpl === null && (sug.size === 1 || tpls.length === 1)) setTpl(tpls[0]?.id ?? null); }, [paso, proc]); // eslint-disable-line react-hooks/exhaustive-deps
  const plantilla = op.plantillas.find((t) => t.id === tpl) ?? null;
  const ir = (n: number) => { dir.current = n > paso ? 1 : -1; setPaso(n); };
  const elegir = (p: Pac) => { setPac(p); ir(2); };
  const ok = paso === 1 ? !!pac : paso === 2 ? !!plantilla : !!modo;
  const siguiente = async () => {
    if (paso < 3) return ir(paso + 1);
    if (!pac || !plantilla) return;
    if (modo !== 'pendiente') {
      nav(`/medico-legales/firmar?${qs({ paciente: pac.id, plantilla: plantilla.id, proc, medico: med, modo: modo === 'paciente' ? 'paciente' : '' })}`); return;
    }
    setEnviando(true);
    try {
      const j = await enviar<{ doc_id: number; codigo: string }>('crear_pendiente', { patient_id: pac.id, template_id: plantilla.id, procedimiento: procNom, medico_id: med });
      cerrar(); alPendiente();
      toast('ok', `${j.codigo} quedó «por firmar».`, { accion: { txt: 'Entregar ahora', fn: () => nav(urlDoc(j.doc_id, true)) }, ms: 8000 });
    } catch (e) { toast('error', (e as Error).message); } finally { setEnviando(false); }
  };
  const teclas = (e: React.KeyboardEvent) => {
    const l = res?.l ?? [];
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && l.length) { e.preventDefault(); setFoco((f) => (f + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length); }
    if (e.key === 'Enter' && l.length) { e.preventDefault(); elegir(l[foco >= 0 ? foco : 0]!); }
  };
  const pista = ok ? '' : ['Elige un paciente', 'Elige el tipo de documento', 'Elige cómo se firma'][paso - 1];
  return (
    <Panel abierto onCerrar={cerrar} ancho acento="#4f46e5" className="dlg-nv" iconoAntetitulo="wand-sparkles" antetitulo="Nuevo documento"
      nombre={<>{TITULOS[paso - 1]}<ol className="dlg-steps" aria-label="Pasos">{['Paciente', 'Documento', 'Firma'].map((t, i) =>
        <li key={t} className={i + 1 === paso ? 'is-on' : i + 1 < paso ? 'is-done' : ''}><span>{i + 1}</span> {t}</li>)}</ol></>}
      pie={<div className="dlg-nv__foot">{paso > 1 && <Boton variante="ghost" icono="arrow-left" onClick={() => ir(paso - 1)}>Atrás</Boton>}
        <span className="dlg-nv__hint">{pista}</span>
        <Boton variante="primary" disabled={!ok || enviando} ocupado={enviando} icono={paso === 3 ? MODOS.find((m) => m[0] === modo)?.[1] : undefined} onClick={() => void siguiente()}>
          {paso < 3 ? <>Siguiente <Icono n="arrow-right" /></> : modo === 'pendiente' ? 'Dejar por firmar' : modo === 'paciente' ? 'Entregar al paciente' : 'Abrir para firmar'}</Boton></div>}>
      <div className="dlg-nv__body"><section className="dlg-nv__paso is-on" key={paso} style={{ ['--dir' as string]: dir.current }}>
        {paso === 1 && <>
          <label className="ck-search dlg-nv__buscar"><Icono n="search" /><input type="search" className="ck-input" data-autofocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={teclas}
            placeholder="Nombre o cédula del paciente" autoComplete="off" aria-label="Buscar paciente" /></label>
          <div className="dlg-nv__res" role="listbox" aria-label="Pacientes">
            {!res ? <div className="dlg-nv__cargando"><i /><i /><i /></div>
              : !res.l.length ? <div className="dlg-nv__vacio"><Icono n={res.q ? 'user-round' : 'search'} /><span>{res.q ? <>No hay pacientes registrados con «{res.q}». Revisa el nombre o la cédula; si es nuevo, regístralo primero en <a href="/pacientes">Pacientes</a>.</> : 'Escribe al menos 2 letras del nombre o de la cédula del paciente registrado.'}</span></div>
              : <>{res.rec && <span className="dlg-nv__grupo"><Icono n="history" /> Recientes</span>}
                {res.l.map((p, i) => <button key={p.id} type="button" className={`dlg-pac${i === foco ? ' is-foco' : ''}`} role="option" aria-selected={i === foco} style={{ ['--i' as string]: i }} onClick={() => elegir(p)}>
                  <span className="dlg-av">{iniciales(p.nombre_completo)}</span>
                  <div><b><Marca t={p.nombre_completo} q={res.q} /></b><small>{[p.cedula, p.edad != null ? `${p.edad} años` : '', p.sexo].filter(Boolean).join(' · ')}</small></div>
                  {p.docs > 0 && <span className="dlg-tag"><Icono n="file-text" /> {p.docs}</span>}</button>)}</>}
          </div>
          <p className="dlg-nv__ayuda"><Icono n="info" /> Solo pacientes ya registrados. Usa ↑ ↓ y Enter para elegir.</p></>}
        {paso === 2 && pac && <>
          <div className="dlg-nv__pac"><span className="dlg-av">{iniciales(pac.nombre_completo)}</span><div><b>{pac.nombre_completo}</b><small>Paciente elegido</small></div>
            <Boton variante="ghost" tamano="sm" icono="refresh-cw" onClick={() => { setPac(null); ir(1); }}>Cambiar</Boton></div>
          <label className="ck-field"><span className="ck-label">Procedimiento a realizar <small>(solo si aplica)</small></span>
            <select className="ck-select" value={proc} onChange={(e) => { setProc(e.target.value); setTpl(null); }}><option value="">— No aplica —</option>
              {op.procedimientos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label>
          <p className="ck-label dlg-nv__lbl">Tipo de documento</p>
          <div className="dlg-tpls" role="radiogroup" aria-label="Tipo de documento">
            {tpls.length ? tpls.map((t) => <button key={t.id} type="button" className={`dlg-tpl${tpl === t.id ? ' is-on' : ''}`} role="radio" aria-checked={tpl === t.id} onClick={() => setTpl(t.id)}>
              <span className="dlg-tpl__ico"><Icono n="file-signature" /></span><b>{t.nombre}</b><small>{t.desc}</small>
              <span className="dlg-tpl__tags">{sug.has(t.id) && <em className="dlg-tag dlg-tag--sug"><Icono n="sparkles" /> Sugerido</em>}
                {t.lectura && <em className="dlg-tag"><Icono n="book-open" /> Lectura guiada</em>}{t.puntos > 0 && <em className="dlg-tag"><Icono n="list-checks" /> {t.puntos} {t.puntos === 1 ? 'punto' : 'puntos'}</em>}</span></button>)
              : <div className="dlg-nv__vacio"><Icono n="file-text" /><span>No hay plantillas activas.{op.perm.plantillas && <> <a href="/medico-legales/plantillas">Crear una</a></>}</span></div>}
          </div>
          <label className="ck-field"><span className="ck-label">Médico que realiza el procedimiento</span>
            <select className="ck-select" value={med} onChange={(e) => setMed(e.target.value)}><option value="">— Seleccionar médico —</option>
              {op.medicos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></label></>}
        {paso === 3 && pac && plantilla && <>
          <div className="dlg-nv__resumen"><div><span className="ck-label">Paciente</span><b>{pac.nombre_completo}</b></div><div><span className="ck-label">Documento</span><b>{plantilla.nombre}</b></div>
            <div><span className="ck-label">Procedimiento</span><b>{procNom || <span className="is-muted">No aplica</span>}</b></div>
            <div><span className="ck-label">Médico</span><b>{op.medicos.find((m) => String(m.id) === med)?.nombre || <span className="is-muted">Sin elegir</span>}</b></div></div>
          <div className="dlg-modos" role="radiogroup" aria-label="Cómo se firma">
            {MODOS.map(([k, ico, t, s]) => <button key={k} type="button" className={`dlg-modo${k === 'paciente' ? ' dlg-modo--star' : ''}${modo === k ? ' is-on' : ''}`} role="radio" aria-checked={modo === k} onClick={() => setModo(k!)}>
              <span className="dlg-modo__ico"><Icono n={ico!} /></span><b>{t}</b><small>{s}</small></button>)}
          </div></>}
      </section></div>
    </Panel>
  );
}
