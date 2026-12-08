import type { CertFila, PaginaCert } from '@ecovita/shared';
import { Bandera, Boton, BotonIcono, Icono } from '@/kit';
import { infoIdioma } from './pdf/otros';
import { urlArchivo } from '@/lib/archivos';
import { descargar, menuFila, ver, type AccCert } from './menus';
import { SelloApostilla } from './SelloApostilla';
import { ESTADOS, TIPOS, cedulaRD, dmy, hora12, iniciales, pctVig, textoVig, DIAS_POR_VENCER } from './util';
import { ChipCobro } from '../ventas/ChipCobro';

/**
 * Tabla de certificados.php con la lista del kit (.ck-filas, la de Órdenes): casilla, paciente, tipo, médico, emitido,
 * vigencia con anillo, estado y acciones; franja con el color del estado y tarjetas cuando no cabe en su ancho.
 */
interface Props { d: PaginaCert; sel: number[]; setSel: (v: number[]) => void; a: AccCert; hayFiltro: boolean; quitarFiltros: () => void; nuevo: () => void }

const EDGE: Record<string, string> = { borrador: 'var(--ck-warn)', activo: '#10b981', por_vencer: '#f59e0b', vencido: '#ef4444', anulado: '#94a3b8' };

export function TablaCert({ d, sel, setSel, a, hayFiltro, quitarFiltros, nuevo }: Props) {
  const ids = d.items.map((c) => c.id), todos = ids.length > 0 && ids.every((x) => sel.includes(x));
  const alternar = (id: number) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  if (!d.items.length) return (
    <div className="ck-empty">
      <div className="ck-empty__ico"><Icono n={hayFiltro ? 'search-x' : 'scroll-text'} /></div>
      <div className="ck-empty__t">{hayFiltro ? 'Ningún certificado coincide con el filtro' : 'Todavía no hay certificados'}</div>
      <div className="ck-empty__s">{hayFiltro ? 'Prueba con otro texto o quita los filtros.' : 'Emite el primero: queda listo para imprimir, enviar y validar por QR.'}</div>
      {hayFiltro ? <Boton variante="soft" icono="filter-x" onClick={quitarFiltros}>Quitar filtros</Boton>
        : a.op.perm.crear && <Boton variante="primary" icono="plus" onClick={nuevo}>Emitir primer certificado</Boton>}
    </div>);
  return (
    <div className="ck-filas-cont"><div className="ck-filas cx-filas" role="table" aria-label="Certificados">
      <div className="ck-fila is-cab" role="row">
        <label className="ck-fila__chk"><input type="checkbox" aria-label="Seleccionar página" checked={todos}
          ref={(el) => { if (el) el.indeterminate = !todos && ids.some((x) => sel.includes(x)); }}
          onChange={() => setSel(todos ? sel.filter((x) => !ids.includes(x)) : [...new Set([...sel, ...ids])])} /></label>
        <span className="ck-fila__cab-tarj">Seleccionar página</span>
        <span>Paciente</span><span>Tipo</span><span>Médico</span><span>Emitido</span><span>Vigencia</span><span>Estado</span><span className="ck-fila__acts">Acciones</span>
      </div>
      {d.items.map((c, i) => <Fila key={c.id} c={c} i={i} marcado={sel.includes(c.id)} alternar={() => alternar(c.id)} a={a} />)}
    </div></div>
  );
}

function Fila({ c, i, marcado, alternar, a }: { c: CertFila; i: number; marcado: boolean; alternar: () => void; a: AccCert }) {
  const t = TIPOS[c.tipo] ?? { corto: c.tipo, ico: 'file-text', color: '#64748b' }, p = c.paciente, e = ESTADOS[c.efectivo];
  const doc = p.documento ? cedulaRD(p.documento) : '', dRest = c.dias_restantes, foto = urlArchivo(p.foto);
  const ref = { id: c.id, numero: c.numero, estado: c.estado, qr_token: c.qr_token, paciente_id: p.id, renovable: c.renovable };
  return (
    <div role="row" className={`ck-fila is-click cx-fila cx-fila--${c.efectivo}${marcado ? ' is-sel' : ''}`} style={{ ['--i' as string]: i, ['--k' as string]: EDGE[c.efectivo] ?? t.color }}
      onClick={(ev) => { if (!(ev.target as HTMLElement).closest('a, button, input, label')) a.ir(c.id); }}>
      <label className="ck-fila__chk"><input type="checkbox" checked={marcado} onChange={alternar} aria-label={`Seleccionar ${c.numero || 'borrador'}`} /></label>
      <div className="ck-fila__main ck-rec">
        {foto ? <img src={foto} className="ck-rec__ico cx-foto" alt="" />
          : <span className="ck-rec__ico ck-rec__ico--av" style={{ ['--k' as string]: p.sexo === 'F' ? '#db2777' : '#2563eb' }}>{iniciales(p.nombre, p.apellido)}</span>}
        <div className="ck-rec__t">
          <a className="ck-rec__name cx-link" href={`/certificados/${c.id}`} onClick={(ev) => { ev.preventDefault(); a.ir(c.id); }}>{`${p.nombre} ${p.apellido}`.trim()}</a>
          <span className="ck-rec__sub">{p.edad ? `${p.edad} años · ` : ''}{doc ? `${doc} · ` : ''}<span className="ck-code">{c.numero || 'Borrador'}</span></span>
        </div>
      </div>
      <div><span className="cx-tipo" style={{ ['--k' as string]: t.color }}><Icono n={t.ico} /> {t.corto}</span>
        {c.idioma !== 'es' && <span className="cx-idi" title={infoIdioma(c.idioma).nombre_es}><Bandera pais={infoIdioma(c.idioma).bandera} tamano="sm" /> {c.idioma.toUpperCase()}</span>}
        {!c.apto && <span className="ck-tag ck-tag--warn cx-mini">No apto</span>}
        {(c.destino || c.apostillar) && (
          <span className={`ap-chip${c.apostillar && !c.apostillado ? ' ap-chip--pend' : ''}`}
            title={c.apostillar ? (c.apostillado ? 'Apostillado por el MIREX' : 'Para apostillar: esperando el MIREX') : `Destino: ${c.destino}`}>
            {c.destino ? <><Icono n="plane" /> {c.destino}</> : 'Apostilla'}
            {c.apostillar && <SelloApostilla estado={c.apostillado ? 'listo' : 'pendiente'} tam={24} animar={false} />}
          </span>)}</div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Médico</span><span className="cx-med">{c.medico}</span></div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Emitido</span>{c.fecha_emision ? <><b>{dmy(c.fecha_emision)}</b><small>{hora12(c.fecha_emision)}</small></> : <span className="ck-muted">Sin emitir</span>}</div>
      <div>{c.estado === 'anulado' || c.estado === 'borrador' ? <span className="ck-muted">—</span> : dRest === null ? <span className="ck-muted">Sin vencimiento</span> : (
        <div className={`ck-ringwrap${dRest < 0 ? ' is-danger' : dRest <= DIAS_POR_VENCER ? ' is-warn' : ''}`}>
          <span className="ck-ring" style={{ ['--ck-p' as string]: pctVig(dRest, c.dias_vigencia) }}><b>{dRest < 0 ? '!' : dRest}</b></span>
          <span className="ck-ringwrap__t"><b>{textoVig(dRest)}</b><small>{dmy(c.fecha_vencimiento)}</small></span>
        </div>)}</div>
      <div><span className={`ck-tag ck-tag--${e.tono}`}><Icono n={e.ico} /> {e.lbl}</span><ChipCobro c={c.cobro} /></div>
      <div className="ck-fila__acts">
        <BotonIcono icono="file-text" etiqueta="Ver PDF" onClick={() => ver(c.id)} onContextMenu={(ev) => { ev.preventDefault(); descargar(c.id); }} />
        {(c.estado === 'activo' || c.estado === 'borrador') && a.op.perm.editar ? <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => a.editar(c.id)} />
          : c.renovable && a.op.perm.crear ? <BotonIcono icono="refresh-cw" etiqueta="Renovar" className="cx-renov" onClick={() => a.renovar(c.id, c.numero)} /> : null}
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(ev) => menuFila(ev.currentTarget, ref, a)} />
      </div>
    </div>
  );
}
