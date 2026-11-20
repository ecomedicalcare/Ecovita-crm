import { Link } from 'react-router-dom';
import type { FichaVad, MedFicha, PermisosVad } from '@ecovita/shared';
import { Boton, BotonEnlace, BotonIcono, Icono, Panel, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { ficha } from './api';
import { VIAS, colorCat, icoForma, sig, tipoMed, urlRecetar } from './util';
import { copiarTexto } from '@/lib/portapapeles';

/** Ficha técnica (vademecum.js · Ficha): tipo, uso real en recetas, pautas más usadas, pacientes recientes, posología y datos clínicos. */
interface Props { id: number | null; perm: PermisosVad; onCerrar: () => void; editar: (id: number, enfocar?: string) => void; estado: (m: MedFicha, activar: boolean) => void }
const hace = (f: string) => { const d = Math.round((Date.now() - new Date(`${f}T12:00:00`).getTime()) / 864e5); return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : d < 30 ? `hace ${d} días` : d < 365 ? `hace ${Math.round(d / 30)} meses` : `hace ${Math.round(d / 365)} años`; };
const ini = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]!.toUpperCase()).join('');

export function Ficha({ id, perm, onCerrar, editar, estado }: Props) {
  const { datos, error } = useConsulta(id ? `/api/vademecum/ficha?id=${id}` : '', () => ficha(id!), { activa: !!id });
  const f: FichaVad | null = datos && datos.medicamento.id === id ? datos : null;
  const m = f?.medicamento, u = f?.uso, t = m ? tipoMed(m) : null, s = m ? sig(m) : '';
  const copiar = (l: string) => void copiarTexto(l).then(() => toast('ok', 'Pauta copiada'), () => toast('error', 'No se pudo copiar'));
  const txt = (v: string | null) => (v?.trim() ? <p className="vd-txt">{v}</p> : <p className="vd-txt vd-mut">Sin información registrada.</p>);
  const incompleta = m && (!m.principio_activo || !m.dosis_usual || !m.frecuencia_usual);
  return (
    <Panel abierto={!!id} onCerrar={onCerrar} acento="#059669" antetitulo="Ficha técnica" iconoAntetitulo="book-open" ancho
      nombre={m ? <>{m.nombre_comercial}{m.concentracion && <span className="vd-conc"> {m.concentracion}</span>}</> : error ? 'No se pudo abrir la ficha' : 'Cargando…'}
      meta={m && <span className="vd-dr-meta">{m.principio_activo && <span><Icono n="flask-conical" /> {m.principio_activo}</span>}{m.forma_farmaceutica && <span><Icono n={icoForma(m.forma_farmaceutica)} /> {m.forma_farmaceutica}</span>}{m.laboratorio && <span><Icono n="factory" /> {m.laboratorio}</span>}</span>}
      pie={m && <>{perm.recetar && m.activo && <BotonEnlace variante="primary" icono="pill" href={urlRecetar(m.id)}>Recetar</BotonEnlace>}
        {perm.gestionar && <Boton variante="ghost" icono="pencil" onClick={() => editar(m.id)}>Editar</Boton>}
        {perm.gestionar && (m.activo ? <Boton variante="danger-ghost" icono="eye-off" onClick={() => estado(m, false)}>Desactivar</Boton> : <Boton variante="soft" icono="rotate-ccw" onClick={() => estado(m, true)}>Reactivar</Boton>)}</>}>
      {!m || !u || !t ? (error ? <p className="vd-txt">{error}</p> : <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>) : (
        <div className="vd-ficha">
          <div className="vd-hero" style={{ ['--k' as string]: t.k }}>
            <span className="vd-hero__ico"><Icono n={icoForma(m.forma_farmaceutica)} /></span>
            <div className="vd-tags"><span className={`ck-tag ${t.c}`}><Icono n={t.i} /> {t.t}</span>{m.categoria && <span className="ck-tag vd-cat" style={{ ['--k' as string]: colorCat(m.categoria) }}><i />{m.categoria}</span>}{!m.activo && <span className="ck-tag"><Icono n="eye-off" /> Desactivado</span>}</div>
            {m.es_controlado && <p className="vd-hero__warn"><Icono n="shield-alert" /> Al recetarlo se pedirá confirmación. Verifica la normativa de sustancias controladas.</p>}
          </div>
          <section><h4><Icono n="activity" /> Uso en recetas</h4>
            <div className="vd-stats"><div><b>{nf(u.total)}</b><span>en total</span></div><div><b>{nf(u.n90)}</b><span>últimos 90 días</span></div><div><b>{u.ultima ? hace(u.ultima) : '—'}</b><span>última vez</span></div></div>
            {u.pautas.length > 0 && <><div className="vd-sub">Pautas que más usan los médicos</div><ul className="vd-pautas">{u.pautas.map((p, i) => {
              const l = [p.dosis, p.frecuencia, p.duracion && `por ${p.duracion}`].filter(Boolean).join(' · ');
              return <li key={i}><span>{l}</span><small>{nf(p.n)} vez{p.n === 1 ? '' : 'es'}</small><BotonIcono icono="copy" etiqueta="Copiar pauta" onClick={() => copiar(l)} /></li>; })}</ul></>}
            {u.pacientes.length > 0 ? <><div className="vd-sub">Pacientes recientes</div><div className="vd-pacs">{u.pacientes.map((p) => (
              <Link key={p.id} className="vd-pac" to={`/recetas?pid=${p.id}`}><span className="vd-av">{ini(p.nombre)}</span><span className="vd-pac__t"><b>{p.nombre}</b><small>{hace(p.fecha)}{p.veces > 1 ? ` · ${nf(p.veces)} recetas` : ''}</small></span><Icono n="chevron-right" /></Link>))}</div></>
              : !u.total && <p className="vd-txt vd-mut">Aún no se ha recetado desde Recetas.</p>}
          </section>
          <section><h4><Icono n="sparkles" /> Posología sugerida</h4>
            <div className={`vd-sigcard${s ? '' : ' is-empty'}`}>{m.dosis_usual && <div className="vd-sigcard__dosis">{m.dosis_usual}</div>}<div className="vd-sigcard__line">{s || 'Sin vía, frecuencia ni duración sugeridas.'}</div></div>
            {incompleta && perm.gestionar && <><Boton variante="warn" tamano="sm" icono="clipboard-pen-line" onClick={() => editar(m.id, 'dosis_usual')}>Completar posología</Boton>
              <p className="vd-hint">Con la posología completa, la receta se llena sola al elegir el medicamento.</p></>}
          </section>
          <section><h4><Icono n="info" /> Datos del producto</h4>
            <div className="vd-kv">{([['Principio activo', m.principio_activo], ['Concentración', m.concentracion], ['Forma farmacéutica', m.forma_farmaceutica], ['Categoría', m.categoria], ['Laboratorio', m.laboratorio],
              ['Vía usual', m.via_usual ? VIAS[m.via_usual] ?? m.via_usual : null]] as const).map(([k, v]) => <div key={k}><span>{k}</span><b>{v || '—'}</b></div>)}</div>
          </section>
          <section className="vd-clin is-ok"><h4><Icono n="circle-check" /> Indicaciones</h4>{txt(m.indicaciones)}</section>
          <section className="vd-clin is-danger"><h4><Icono n="octagon-alert" /> Contraindicaciones</h4>{txt(m.contraindicaciones)}</section>
          <section className="vd-clin is-warn"><h4><Icono n="triangle-alert" /> Reacciones adversas</h4>{txt(m.reacciones_adversas)}</section>
        </div>
      )}
    </Panel>
  );
}
