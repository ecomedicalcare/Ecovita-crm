import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { OpcionesDlBandeja, PacienteDl } from '@ecovita/shared';
import { Boton, Buscador, Cargando, Icono, Panel, Seleccion, preguntarDescartar, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { AVATAR, ELEGIBLE, ELEGIDA, ETIQUETA, ICONO_ACC, ROTULO, SUAVE } from './clases';
import { enviar, pacientes, qs } from './api';
import { urlDoc } from './eventos';
import { iniciales, sinTildes } from './util';

/** Asistente «Nuevo documento»: paciente (solo registrados) → procedimiento, plantilla y médico → cómo se firma. */
type Pac = Pick<PacienteDl, 'id' | 'nombre_completo'> & Partial<PacienteDl>;
const TITULOS = ['¿Para quién es?', '¿Qué documento?', '¿Cómo se firma?'];
const MODOS = [['pad', 'signature', 'Firmar aquí con el pad', 'Abres el documento, el paciente firma en esta pantalla o en la tableta de recepción.'],
  ['paciente', 'tablet', 'Entregar al paciente', 'Pantalla completa: lee a su ritmo, letra grande o voz, confirma cada punto y firma. Sale solo manteniendo presionado.'],
  ['pendiente', 'hourglass', 'Dejar por firmar', 'Queda en la pestaña «Por firmar» para cuando llegue el paciente.']];
const VACIO = 'flex items-center gap-2 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground [&>svg]:size-4 [&>svg]:flex-none';
function Marca({ t, q }: { t: string; q: string }) {
  const i = q ? sinTildes(t).indexOf(sinTildes(q)) : -1;
  return i < 0 ? <>{t}</> : <>{t.slice(0, i)}<mark className="rounded-sm bg-primary/22 px-0.5 text-inherit">{t.slice(i, i + q.length)}</mark>{t.slice(i + q.length)}</>;
}

export function Asistente({ inicial, op, cerrar, alPendiente }: { inicial: Pac | null; op: OpcionesDlBandeja; cerrar: () => void; alPendiente: () => void }) {
  const nav = useNavigate();
  const [paso, setPaso] = useState(inicial ? 2 : 1);
  const [pac, setPac] = useState<Pac | null>(inicial);
  const [q, setQ] = useState(''), [res, setRes] = useState<{ l: PacienteDl[]; rec: boolean; q: string } | null>(null), [foco, setFoco] = useState(-1);
  const [proc, setProc] = useState(''), [med, setMed] = useState(''), [tpl, setTpl] = useState<number | null>(null), [modo, setModo] = useState(''), [enviando, setEnviando] = useState(false);
  const req = useRef(0);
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
  const ir = (n: number) => setPaso(n);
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
    <Panel abierto onCerrar={cerrar} antesDeCerrar={async () => (paso === 1 && !pac) || preguntarDescartar('Se perderá lo que elegiste para este documento.')} ancho iconoAntetitulo="wand-sparkles" antetitulo="Nuevo documento"
      nombre={<>{TITULOS[paso - 1]}<ol className="m-0 mt-2 flex list-none flex-wrap gap-1 p-0 text-base" aria-label="Pasos">{['Paciente', 'Documento', 'Firma'].map((t, i) =>
        <li key={t} className={cn('inline-flex items-center gap-1 rounded-full py-1 pr-2 pl-1 text-xs font-semibold', i + 1 === paso ? 'bg-primary/10 text-primary dark:text-primary-claro' : 'bg-muted text-muted-foreground')}>
          <span className={cn('grid size-5 place-items-center rounded-full text-xs', i + 1 === paso ? 'bg-primary text-primary-foreground' : i + 1 < paso ? 'bg-ok text-white' : 'bg-border text-muted-foreground')}>{i + 1}</span> {t}</li>)}</ol></>}
      pie={<div className="flex w-full items-center gap-2">{paso > 1 && <Boton variante="ghost" icono="arrow-left" onClick={() => ir(paso - 1)}>Atrás</Boton>}
        <span className="flex-1 text-right text-sm text-muted-foreground">{pista}</span>
        <Boton variante="primary" disabled={!ok || enviando} ocupado={enviando} icono={paso === 3 ? MODOS.find((m) => m[0] === modo)?.[1] : undefined} onClick={() => void siguiente()}>
          {paso < 3 ? <>Siguiente <Icono n="arrow-right" /></> : modo === 'pendiente' ? 'Dejar por firmar' : modo === 'paciente' ? 'Entregar al paciente' : 'Abrir para firmar'}</Boton></div>}>
      <div className="flex flex-col"><section className="flex flex-col gap-4 animable:animate-in animable:fade-in" key={paso}>
        {paso === 1 && <>
          <div onKeyDown={teclas}><Buscador id="dlgPac" valor={q} onCambiar={setQ} etiqueta="Buscar paciente" placeholder="Nombre o cédula del paciente" clase="basis-auto" refEntrada={(el) => el?.setAttribute("data-autofocus", "")} /></div>
          <div className="grid min-h-30 gap-2" role="listbox" aria-label="Pacientes">
            {!res ? <Cargando n={3} />
              : !res.l.length ? <div className={VACIO}><Icono n={res.q ? 'user-round' : 'search'} /><span>{res.q ? <>No hay pacientes registrados con «{res.q}». Revisa el nombre o la cédula; si es nuevo, regístralo primero en <a className="font-bold text-primary dark:text-primary-claro" href="/pacientes">Pacientes</a>.</> : 'Escribe al menos 2 letras del nombre o de la cédula del paciente registrado.'}</span></div>
              : <>{res.rec && <span className={cn(ROTULO, 'inline-flex items-center gap-1 [&>svg]:size-3.5')}><Icono n="history" /> Recientes</span>}
                {res.l.map((p, i) => <button key={p.id} type="button" className={cn('flex w-full items-center gap-4 rounded-lg border border-border bg-card px-4 py-2 text-left transition-colors hover:border-primary/45 focus-visible:outline-2 focus-visible:outline-ring', i === foco && 'border-primary ring-2 ring-primary/18')} role="option" aria-selected={i === foco} onClick={() => elegir(p)}>
                  <span className={AVATAR}>{iniciales(p.nombre_completo)}</span>
                  <div className="flex min-w-0 flex-1 flex-col"><b><Marca t={p.nombre_completo} q={res.q} /></b><small className="text-xs text-muted-foreground">{[p.cedula, p.edad != null ? `${p.edad} años` : '', p.sexo].filter(Boolean).join(' · ')}</small></div>
                  {p.docs > 0 && <span className={ETIQUETA}><Icono n="file-text" /> {p.docs}</span>}</button>)}</>}
          </div>
          <p className="m-0 flex items-center gap-2 text-xs text-muted-foreground [&>svg]:size-3.5 [&>svg]:flex-none"><Icono n="info" /> Solo pacientes ya registrados. Usa ↑ ↓ y Enter para elegir.</p></>}
        {paso === 2 && pac && <>
          <div className={cn(SUAVE, 'flex items-center gap-4 py-2')}><span className={AVATAR}>{iniciales(pac.nombre_completo)}</span><div className="flex min-w-0 flex-1 flex-col"><b className="truncate">{pac.nombre_completo}</b><small className="text-xs text-muted-foreground">Paciente elegido</small></div>
            <Boton variante="ghost" tamano="sm" icono="refresh-cw" onClick={() => { setPac(null); ir(1); }}>Cambiar</Boton></div>
          <Seleccion etiqueta="Procedimiento a realizar (solo si aplica)" valor={proc} onCambiar={(v) => { setProc(v); setTpl(null); }}
            opciones={[{ valor: '', etiqueta: '— No aplica —' }, ...op.procedimientos.map((x) => ({ valor: String(x.id), etiqueta: x.nombre }))]} />
          <p className={cn(ROTULO, 'm-0')}>Tipo de documento</p>
          <div className="grid grid-cols-tpls-dl gap-2" role="radiogroup" aria-label="Tipo de documento">
            {tpls.length ? tpls.map((t) => <button key={t.id} type="button" className={cn(ELEGIBLE, tpl === t.id && ELEGIDA)} role="radio" aria-checked={tpl === t.id} onClick={() => setTpl(t.id)}>
              <span className={ICONO_ACC}><Icono n="file-signature" /></span>{tpl === t.id && <span className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground [&>svg]:size-3"><Icono n="check" /></span>}<b className="pr-6 text-sm">{t.nombre}</b><small className="text-xs text-muted-foreground">{t.desc}</small>
              <span className="mt-1 flex flex-wrap gap-1">{sug.has(t.id) && <em className={cn(ETIQUETA, 'border-primary/30 bg-primary/8 text-primary dark:text-primary-claro not-italic')}><Icono n="sparkles" /> Sugerido</em>}
                {t.lectura && <em className={cn(ETIQUETA, 'not-italic')}><Icono n="book-open" /> Lectura guiada</em>}{t.puntos > 0 && <em className={cn(ETIQUETA, 'not-italic')}><Icono n="list-checks" /> {t.puntos} {t.puntos === 1 ? 'punto' : 'puntos'}</em>}</span></button>)
              : <div className={VACIO}><Icono n="file-text" /><span>No hay plantillas activas.{op.perm.plantillas && <> <a className="font-bold text-primary dark:text-primary-claro" href="/plantillas?pestana=legales">Crear una</a></>}</span></div>}
          </div>
          <Seleccion etiqueta="Médico que realiza el procedimiento" valor={med} onCambiar={setMed}
            opciones={[{ valor: '', etiqueta: '— Seleccionar médico —' }, ...op.medicos.map((m) => ({ valor: String(m.id), etiqueta: m.nombre }))]} /></>}
        {paso === 3 && pac && plantilla && <>
          <div className={cn(SUAVE, 'grid gap-4 sm:grid-cols-2 [&>div]:flex [&>div]:min-w-0 [&>div]:flex-col [&>div]:gap-1 [&_b]:text-sm [&>div>span]:text-xs [&>div>span]:font-bold [&>div>span]:tracking-wider [&>div>span]:text-muted-foreground [&>div>span]:uppercase')}><div><span>Paciente</span><b>{pac.nombre_completo}</b></div><div><span>Documento</span><b>{plantilla.nombre}</b></div>
            <div><span>Procedimiento</span><b>{procNom || <span className="font-medium text-muted-foreground">No aplica</span>}</b></div>
            <div><span>Médico</span><b>{op.medicos.find((m) => String(m.id) === med)?.nombre || <span className="font-medium text-muted-foreground">Sin elegir</span>}</b></div></div>
          <div className="grid gap-2" role="radiogroup" aria-label="Cómo se firma">
            {MODOS.map(([k, ico, t, s]) => <button key={k} type="button" className={cn(ELEGIBLE, 'grid grid-cols-modo-dl grid-rows-2 gap-x-4 gap-y-0', modo === k && ELEGIDA)} role="radio" aria-checked={modo === k} onClick={() => setModo(k!)}>
              <span className={cn('row-span-2 grid size-12 place-items-center rounded-lg [&>svg]:size-5', modo === k ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary dark:text-primary-claro')}><Icono n={ico!} /></span>
              <b className="flex flex-wrap items-center gap-2 self-end text-sm">{t}{k === 'paciente' && <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary dark:text-primary-claro">Recomendado</span>}</b><small className="text-sm leading-snug text-muted-foreground">{s}</small></button>)}
          </div></>}
      </section></div>
    </Panel>
  );
}
