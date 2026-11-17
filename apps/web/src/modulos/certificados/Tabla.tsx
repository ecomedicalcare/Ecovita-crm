import type { CertFila, PaginaCert } from '@ecovita/shared';
import { Boton, BotonIcono, Icono } from '@/kit';
import { urlCrm } from '@/lib/crm';
import { descargar, menuFila, ver, type AccCert } from './menus';
import { ESTADOS, IDIOMAS, TIPOS, cedulaRD, dmy, hora12, iniciales, pctVig, textoVig, DIAS_POR_VENCER } from './util';

/** Tabla de certificados.php (en celular, tarjetas): casilla, paciente, tipo, médico, emitido, vigencia con anillo, estado y acciones. */
interface Props { d: PaginaCert; sel: number[]; setSel: (v: number[]) => void; a: AccCert; hayFiltro: boolean; quitarFiltros: () => void; nuevo: () => void }

export function TablaCert({ d, sel, setSel, a, hayFiltro, quitarFiltros, nuevo }: Props) {
  const ids = d.items.map((c) => c.id), todos = ids.length > 0 && ids.every((x) => sel.includes(x));
  const alternar = (id: number) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  return (
    <div className="ck-tablewrap">
      <table className="ck-table cx-table">
        <thead><tr>
          <th className="c-chk"><input type="checkbox" className="ck-chk" aria-label="Seleccionar página" checked={todos}
            ref={(el) => { if (el) el.indeterminate = !todos && ids.some((x) => sel.includes(x)); }}
            onChange={() => setSel(todos ? sel.filter((x) => !ids.includes(x)) : [...new Set([...sel, ...ids])])} /></th>
          <th>Paciente</th><th>Tipo</th><th>Médico</th><th>Emitido</th><th>Vigencia</th><th>Estado</th><th className="c-act" />
        </tr></thead>
        <tbody>
          {!d.items.length && <tr className="ck-row--msg"><td colSpan={8}><div className="ck-empty">
            <div className="ck-empty__ico"><Icono n={hayFiltro ? 'search-x' : 'scroll-text'} /></div>
            <div className="ck-empty__t">{hayFiltro ? 'Ningún certificado coincide con el filtro' : 'Todavía no hay certificados'}</div>
            <div className="ck-empty__s">{hayFiltro ? 'Prueba con otro texto o quita los filtros.' : 'Emite el primero: queda listo para imprimir, enviar y validar por QR.'}</div>
            {hayFiltro ? <Boton variante="soft" icono="filter-x" onClick={quitarFiltros}>Quitar filtros</Boton>
              : a.op.perm.crear && <Boton variante="primary" icono="plus" onClick={nuevo}>Emitir primer certificado</Boton>}
          </div></td></tr>}
          {d.items.map((c, i) => <Fila key={c.id} c={c} i={i} marcado={sel.includes(c.id)} alternar={() => alternar(c.id)} a={a} />)}
        </tbody>
      </table>
    </div>
  );
}

function Fila({ c, i, marcado, alternar, a }: { c: CertFila; i: number; marcado: boolean; alternar: () => void; a: AccCert }) {
  const t = TIPOS[c.tipo] ?? { corto: c.tipo, ico: 'file-text', color: '#64748b' }, p = c.paciente, e = ESTADOS[c.efectivo];
  const doc = p.documento ? cedulaRD(p.documento) : '', dRest = c.dias_restantes, foto = urlCrm(p.foto);
  const ref = { id: c.id, numero: c.numero, estado: c.estado, qr_token: c.qr_token, paciente_id: p.id, renovable: c.renovable };
  return (
    <tr className={`ck-row cx-row cx-row--${c.efectivo}${marcado ? ' is-sel' : ''}`} style={{ ['--i' as string]: i }}
      onClick={(ev) => { if (!(ev.target as HTMLElement).closest('a, button, input, label')) a.ir(c.id); }}>
      <td className="c-chk"><input type="checkbox" className="ck-chk" checked={marcado} onChange={alternar} aria-label={`Seleccionar ${c.numero}`} /></td>
      <td className="c-main" data-label="Paciente"><div className="ck-rec">
        {foto ? <img src={foto} className="ck-rec__ico cx-foto" alt="" />
          : <span className="ck-rec__ico ck-rec__ico--av" style={{ ['--k' as string]: p.sexo === 'F' ? '#db2777' : '#2563eb' }}>{iniciales(p.nombre, p.apellido)}</span>}
        <div className="ck-rec__t">
          <a className="ck-rec__name cx-link" href={`/certificados/${c.id}`} onClick={(ev) => { ev.preventDefault(); a.ir(c.id); }}>{`${p.nombre} ${p.apellido}`.trim()}</a>
          <span className="ck-rec__sub">{p.edad ? `${p.edad} años · ` : ''}{doc ? `${doc} · ` : ''}<span className="ck-code">{c.numero}</span></span>
        </div>
      </div></td>
      <td data-label="Tipo"><span className="cx-tipo" style={{ ['--k' as string]: t.color }}><Icono n={t.ico} /> {t.corto}</span>
        {c.idioma !== 'es' && <span className="cx-idi" title={IDIOMAS[c.idioma]?.lbl}>{c.idioma.toUpperCase()}</span>}
        {!c.apto && <span className="ck-tag ck-tag--warn cx-mini">No apto</span>}</td>
      <td data-label="Médico"><span className="cx-med">{c.medico}</span></td>
      <td data-label="Emitido"><div className="ck-when">{dmy(c.fecha_emision)}<small>{hora12(c.fecha_emision)}</small></div></td>
      <td data-label="Vigencia">
        {c.estado === 'anulado' ? <span className="ck-muted">—</span> : dRest === null ? <span className="ck-muted">Sin vencimiento</span> : (
          <div className={`ck-ringwrap${dRest < 0 ? ' is-danger' : dRest <= DIAS_POR_VENCER ? ' is-warn' : ''}`}>
            <span className="ck-ring" style={{ ['--ck-p' as string]: pctVig(dRest, c.dias_vigencia) }}><b>{dRest < 0 ? '!' : dRest}</b></span>
            <span className="ck-ringwrap__t"><b>{textoVig(dRest)}</b><small>{dmy(c.fecha_vencimiento)}</small></span>
          </div>)}
      </td>
      <td className="c-wide" data-label="Estado"><span className={`ck-tag ck-tag--${e.tono}`}><Icono n={e.ico} /> {e.lbl}</span></td>
      <td className="c-act"><div className="ck-acts">
        <BotonIcono icono="file-text" etiqueta="Ver PDF" onClick={() => ver(c.id)} onContextMenu={(ev) => { ev.preventDefault(); descargar(c.id); }} />
        {c.estado === 'activo' && a.op.perm.editar ? <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => a.editar(c.id)} />
          : c.renovable && a.op.perm.crear ? <BotonIcono icono="refresh-cw" etiqueta="Renovar" className="cx-renov" onClick={() => a.renovar(c.id, c.numero)} /> : null}
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(ev) => menuFila(ev.currentTarget, ref, a)} />
      </div></td>
    </tr>
  );
}
