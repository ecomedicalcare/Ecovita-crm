import type { OpcionesDocs } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Panel, fecha as fmtFecha, EstadoCarga } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveExp, expediente, tipoDe, type Ambito } from './api';
import { menuDoc } from './acciones';
import { CANAL, abrirEnvio, abrirZip, resumenEnvio, verPdf } from './envio/util';
import { abrirTicket } from './pdf/recibo';
import type { PedidoEmitir } from './emitir/ModalEmitir';

/**
 * Expediente de documentos de un paciente (panel lateral de indicaciones.php): datos, conteos por tipo y cada documento
 * como tarjeta (líneas o medicamentos con su posología, vigencia y acciones). «Nueva» abre el modal con el paciente puesto.
 */
interface Props { pid: number | null; ambito: Ambito; op: OpcionesDocs; onCerrar: () => void; emitir: (p: PedidoEmitir) => void; editar: (id: number) => void }

export function Expediente({ pid, ambito, op, onCerrar, emitir, editar }: Props) {
  const k = pid ? claveExp(pid, ambito) : '';
  const { datos: d, error, recargar } = useConsulta(k, () => expediente(k), { activa: !!pid, mantener: true });
  const p = d?.paciente;
  const pac = p ? { id: p.id, nombre: p.nombre, cedula: p.cedula, edad: p.edad } : undefined;
  return (
    <Panel abierto={!!pid} onCerrar={onCerrar} ancho antetitulo={ambito === 'ordenes' ? 'Órdenes del paciente' : 'Recetas e indicaciones del paciente'} iconoAntetitulo="folder-heart"
      nombre={p?.nombre ?? '—'} meta={p && <span className="dm-exp__meta">{[p.cedula, p.edad != null ? `${p.edad} años` : '', p.telefono, p.seguro ? `ARS ${p.seguro}` : 'Privado', p.expediente ? `Exp. ${p.expediente}` : ''].filter(Boolean).join(' · ')}</span>}
      pie={pac && (op.perm.crear || op.perm.imprimir) && <>
        {op.perm.imprimir && !!d?.docs.length && <Boton variante="ghost" icono="package" onClick={() => abrirZip(d.docs.map((x) => x.id))}>Todo en ZIP</Boton>}
        {op.perm.crear && <>{ambito === 'recetas' && <Boton variante="primary" icono="pill" onClick={() => emitir({ modo: 'receta', pac })}>Nueva receta</Boton>}
        <Boton variante={ambito === 'recetas' ? 'ghost' : 'primary'} icono="clipboard-plus" onClick={() => emitir({ modo: 'indicacion', pac })}>{ambito === 'ordenes' ? 'Nueva orden' : 'Nueva indicación'}</Boton></>}</>}>
      {!d && error ? <EstadoCarga q={{ cargando: false, error, recargar }} titulo="No se pudo cargar el expediente" /> : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : (
        <div className="dm-exp">
          <div className="dm-exp__conteos">{Object.entries(d.conteos).map(([k2, n]) => { const t = tipoDe(op.tipos, k2); return <span key={k2} className="dm-tag" style={{ ['--k' as string]: t.color }}><Icono n={t.ico} /> {t.label} <b>{n}</b></span>; })}</div>
          {!d.docs.length && <p className="dm-vacio">Este paciente todavía no tiene documentos aquí.</p>}
          {d.docs.map((x, i) => {
            const t = tipoDe(op.tipos, x.tipo);
            return (
              <article key={x.id} className={`dm-dcard${x.estado === 'anulada' ? ' is-anulada' : ''}`} style={{ ['--k' as string]: t.color, ['--i' as string]: i }}>
                <header><span className="dm-sym is-mini">{t.simbolo}</span><span className="dm-dcard__t"><b>{t.titulo}</b><small>{x.numero} · {fmtFecha(x.fecha)} · {x.medico}</small></span>
                  <span className={`dm-est is-${x.vig.estado}`}>{{ vigente: `Vigente · ${x.vig.restantes} d`, pronto: `Vence en ${x.vig.restantes} d`, vencida: 'Vencida', anulada: 'Anulada' }[x.vig.estado]}</span>
                  <BotonIcono icono="ellipsis" etiqueta={`Acciones de ${x.numero}`} onClick={(e) => menuDoc(e.currentTarget, x, op, editar)} /></header>
                {x.diagnostico && <p className="dm-dcard__dx"><Icono n="stethoscope" /> {x.diagnostico}</p>}
                {x.meds.length > 0 && <ul className="dm-dcard__meds">{x.meds.map((m) => <li key={m.n}>{m.ctrl && <Icono n="shield-alert" className="dm-ctrl" />}<b>{m.n}</b><small>{m.pos}</small></li>)}</ul>}
                {x.lineas.length > 0 && <ul className="dm-dcard__ls">{x.lineas.map((l, j) => <li key={j}>{l}</li>)}{x.n_lineas > x.lineas.length && <li className="is-mas">+ {x.n_lineas - x.lineas.length} más</li>}</ul>}
                {x.envio && <div className="dm-envio-tag"><Icono n={CANAL[x.envio.canal]?.ico ?? 'send'} /> {resumenEnvio(x.envio)}</div>}
                {op.perm.imprimir && <footer><Boton variante="soft" tamano="sm" icono="file-text" onClick={() => { const g = x.grupo ? d.docs.filter((y) => y.grupo === x.grupo) : [x]; verPdf(g.map((y) => y.id), g.findIndex((y) => y.id === x.id)); }}>Ver PDF</Boton>
                  <Boton variante="ghost" tamano="sm" icono="send" disabled={x.estado === 'anulada'} onClick={() => abrirEnvio(x.id)}>Enviar</Boton>
                  <BotonIcono icono="qr-code" etiqueta="Ticket de acceso para imprimir" onClick={() => void abrirTicket('indicacion', x.id)} />
                  {x.impresa > 0 && <small>Impreso {x.impresa}×</small>}</footer>}
              </article>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
