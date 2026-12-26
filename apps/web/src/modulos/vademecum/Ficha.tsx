import { Link } from 'react-router-dom';
import type { FichaVad, MedFicha, PermisosVad } from '@ecovita/shared';
import { Boton, BotonEnlace, BotonIcono, Cargando, Icono, Panel, nf, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { CLINICO, COLOR, CONC, DATO, SUB, TITULO, conK } from './clases';
import { useConsulta } from '@/lib/consulta';
import { ficha } from './api';
import { VIAS, colorCat, icoForma, sig, tipoMed, urlRecetar } from './util';
import { copiarTexto } from '@/lib/portapapeles';

/** Ficha técnica (vademecum.js · Ficha): tipo, uso real en recetas, pautas más usadas, pacientes recientes, posología y datos clínicos. */
interface Props { id: number | null; perm: PermisosVad; onCerrar: () => void; editar: (id: number, enfocar?: string) => void; estado: (m: MedFicha, activar: boolean) => void }
const hace = (f: string) => { const d = Math.round((Date.now() - new Date(`${f}T12:00:00`).getTime()) / 864e5); return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : d < 30 ? `hace ${d} días` : d < 365 ? `hace ${Math.round(d / 30)} meses` : `hace ${Math.round(d / 365)} años`; };
/** Texto clínico con sus saltos de línea; rótulo de una sublista. */
const TEXTO = 'm-0 text-sm leading-relaxed whitespace-pre-line';
const SUB_T = 'mt-1 text-xs font-bold text-muted-foreground';
const ini = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]!.toUpperCase()).join('');

export function Ficha({ id, perm, onCerrar, editar, estado }: Props) {
  const { datos, error } = useConsulta(id ? `/api/vademecum/ficha?id=${id}` : '', () => ficha(id!), { activa: !!id });
  const f: FichaVad | null = datos && datos.medicamento.id === id ? datos : null;
  const m = f?.medicamento, u = f?.uso, t = m ? tipoMed(m) : null, s = m ? sig(m) : '';
  const copiar = (l: string) => void copiarTexto(l).then(() => toast('ok', 'Pauta copiada'), () => toast('error', 'No se pudo copiar'));
  const txt = (v: string | null) => (v?.trim() ? <p className={TEXTO}>{v}</p> : <p className={cn(TEXTO, 'text-muted-foreground')}>Sin información registrada.</p>);
  const incompleta = m && (!m.principio_activo || !m.dosis_usual || !m.frecuencia_usual);
  return (
    <Panel abierto={!!id} onCerrar={onCerrar} antetitulo="Ficha técnica" iconoAntetitulo="book-open" ancho
      nombre={m ? <>{m.nombre_comercial}{m.concentracion && <span className={CONC}> {m.concentracion}</span>}</> : error ? 'No se pudo abrir la ficha' : 'Cargando…'}
      meta={m && <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground [&_span]:inline-flex [&_span]:items-center [&_span]:gap-1 [&_svg]:size-3.5">{m.principio_activo && <span><Icono n="flask-conical" /> {m.principio_activo}</span>}{m.forma_farmaceutica && <span><Icono n={icoForma(m.forma_farmaceutica)} /> {m.forma_farmaceutica}</span>}{m.laboratorio && <span><Icono n="factory" /> {m.laboratorio}</span>}</span>}
      pie={m && <>{perm.recetar && m.activo && <BotonEnlace variante="primary" icono="pill" href={urlRecetar(m.id)}>Recetar</BotonEnlace>}
        {perm.gestionar && <Boton variante="ghost" icono="pencil" onClick={() => editar(m.id)}>Editar</Boton>}
        {perm.gestionar && (m.activo ? <Boton variante="danger-ghost" icono="eye-off" onClick={() => estado(m, false)}>Desactivar</Boton> : <Boton variante="soft" icono="rotate-ccw" onClick={() => estado(m, true)}>Reactivar</Boton>)}</>}>
      {!m || !u || !t ? (error ? <p className={TEXTO}>{error}</p> : <Cargando />) : (
        <div className="flex flex-col gap-4 [&>section]:flex [&>section]:flex-col [&>section]:gap-2">
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-k/8 p-4" style={conK(t.k)}>
            <span className="grid size-12 place-items-center rounded-md bg-k text-white [&>svg]:size-6" aria-hidden="true"><Icono n={icoForma(m.forma_farmaceutica)} /></span>
            <div className="flex flex-wrap gap-1"><Insignia tono={t.tono} icono={t.i}>{t.t}</Insignia>{m.categoria && <Insignia color={colorCat(m.categoria)} punto>{m.categoria}</Insignia>}{!m.activo && <Insignia icono="eye-off">Desactivado</Insignia>}</div>
            {m.es_controlado && <p className="m-0 flex gap-2 text-sm font-semibold text-destructive-texto [&>svg]:size-4 [&>svg]:flex-none"><Icono n="shield-alert" /> Al recetarlo se pedirá confirmación. Verifica la normativa de sustancias controladas.</p>}
          </div>
          <section><h4 className={TITULO}><Icono n="activity" /> Uso en recetas</h4>
            <div className="grid grid-cols-3 gap-2 text-center">{([[nf(u.total), 'en total'], [nf(u.n90), 'últimos 90 días'], [u.ultima ? hace(u.ultima) : '—', 'última vez']] as const).map(([v, l]) => <div key={l} className={cn(DATO, '[&>b]:text-lg')}><b>{v}</b><span>{l}</span></div>)}</div>
            {u.pautas.length > 0 && <><div className={SUB_T}>Pautas que más usan los médicos</div><ul className="m-0 grid list-none gap-1 p-0">{u.pautas.map((p, i) => {
              const l = [p.dosis, p.frecuencia, p.duracion && `por ${p.duracion}`].filter(Boolean).join(' · ');
              return <li key={i} className="flex items-center gap-2 rounded-md bg-muted py-1 pr-1 pl-3 text-sm"><span className="flex-1">{l}</span><small className={cn(SUB, 'whitespace-nowrap')}>{nf(p.n)} vez{p.n === 1 ? '' : 'es'}</small><BotonIcono icono="copy" etiqueta="Copiar pauta" onClick={() => copiar(l)} /></li>; })}</ul></>}
            {u.pacientes.length > 0 ? <><div className={SUB_T}>Pacientes recientes</div><div className="grid gap-1">{u.pacientes.map((p) => (
              <Link key={p.id} className="flex min-h-12 items-center gap-2 rounded-md p-2 text-foreground no-underline outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 [&>svg]:ml-auto [&>svg]:size-4 [&>svg]:text-muted-foreground" to={`/recetas?pid=${p.id}`}><span className="grid size-8 flex-none place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground" aria-hidden="true">{ini(p.nombre)}</span><span className="grid min-w-0"><b>{p.nombre}</b><small className={SUB}>{hace(p.fecha)}{p.veces > 1 ? ` · ${nf(p.veces)} recetas` : ''}</small></span><Icono n="chevron-right" /></Link>))}</div></>
              : !u.total && <p className={cn(TEXTO, 'text-muted-foreground')}>Aún no se ha recetado desde Recetas.</p>}
          </section>
          <section><h4 className={TITULO}><Icono n="sparkles" /> Posología sugerida</h4>
            <div className={cn('rounded-lg border border-dashed p-4', s ? 'border-primary/45 bg-primary/6' : 'border-border bg-muted text-muted-foreground')}>{m.dosis_usual && <div className="font-bold">{m.dosis_usual}</div>}<div className="text-sm">{s || 'Sin vía, frecuencia ni duración sugeridas.'}</div></div>
            {incompleta && perm.gestionar && <><Boton variante="warn" tamano="sm" icono="clipboard-pen-line" onClick={() => editar(m.id, 'dosis_usual')}>Completar posología</Boton>
              <p className={cn(SUB, 'm-0')}>Con la posología completa, la receta se llena sola al elegir el medicamento.</p></>}
          </section>
          <section><h4 className={TITULO}><Icono n="info" /> Datos del producto</h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{([['Principio activo', m.principio_activo], ['Concentración', m.concentracion], ['Forma farmacéutica', m.forma_farmaceutica], ['Categoría', m.categoria], ['Laboratorio', m.laboratorio],
              ['Vía usual', m.via_usual ? VIAS[m.via_usual] ?? m.via_usual : null]] as const).map(([k, v]) => <div key={k} className={DATO}><span>{k}</span><b>{v || '—'}</b></div>)}</div>
          </section>
          <section className={CLINICO} style={conK(COLOR.ok)}><h4 className={TITULO}><Icono n="circle-check" /> Indicaciones</h4>{txt(m.indicaciones)}</section>
          <section className={CLINICO} style={conK(COLOR.peligro)}><h4 className={TITULO}><Icono n="octagon-alert" /> Contraindicaciones</h4>{txt(m.contraindicaciones)}</section>
          <section className={CLINICO} style={conK(COLOR.aviso)}><h4 className={TITULO}><Icono n="triangle-alert" /> Reacciones adversas</h4>{txt(m.reacciones_adversas)}</section>
        </div>
      )}
    </Panel>
  );
}
