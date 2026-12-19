import { Link } from 'react-router-dom';
import type { FilaPacs, OpcionesPacs } from '@ecovita/shared';
import { LADO_PACS, MODALIDAD_PACS } from '@ecovita/shared';
import { Boton, BotonEnlace, Icono, Panel, fecha, fechaHora, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { ImagenPrivada, TagEstado, cedula, nombreMed, nombrePac } from '../comun/piezas';
import * as pdf from '../pdf';
import { abrirEnvio } from '../envio/host';

/**
 * Vista rápida del estudio (Rapida de pacs.js): panel lateral sin salir de la lista con imágenes (8), datos, la
 * impresión diagnóstica y quién firmó; abre el visor, el informe, el PDF o la historia del paciente.
 */
export function VistaRapida({ fila, op, onCerrar, historia }: { fila: FilaPacs | null; op: OpcionesPacs; onCerrar: () => void; historia: (f: FilaPacs) => void }) {
  const k = fila ? api.claveEstudio(fila.id) : '';
  const { datos: e, error, recargar } = useConsulta(k, () => api.estudio(k), { activa: !!fila });
  const m = MODALIDAD_PACS[fila?.modalidad ?? 'OTR'];
  const inf = e?.informe, fin = inf?.estado === 'final', imgs = (e?.archivos ?? []).filter((a) => a.es_imagen);
  const puedeInf = op.perm.informar && fila?.estado !== 'cancelado';
  const pie = fila && <>
    <Link className="ck-btn ck-btn--primary" to={api.rutas.ver(fila.id)}><Icono n="monitor" /> Abrir visor</Link>
    {puedeInf && <BotonEnlace variante="ghost" icono={inf ? 'file-text' : 'signature'} href={api.rutas.informe(fila.id)}>{inf ? 'Informe' : 'Crear informe'}</BotonEnlace>}
    {inf && <Boton variante="ghost" icono="file-text" onClick={() => pdf.verPdf(fila.id)}>PDF</Boton>}
    {fin && op.perm.informar && <Boton variante="ghost" icono="send" onClick={() => abrirEnvio(fila.id)}>Enviar</Boton>}
    <Boton variante="ghost" icono="history" onClick={() => historia(fila)}>Historial{fila.hist && fila.hist.total > 1 ? ` (${nf(fila.hist.total)})` : ''}</Boton>
  </>;
  return (
    <Panel abierto={!!fila} onCerrar={onCerrar} antetitulo={`${fila?.modalidad ?? ''} · ${m.l}`} iconoAntetitulo={m.ico} acento={m.color}
      nombre={fila ? nombrePac(fila.paciente) : 'Estudio'} className="px-drawer" pie={pie}
      meta={fila && <><span><Icono n="hash" /> {fila.numero}</span><span><Icono n="calendar" /> {fecha(fila.solicitado)}</span><TagEstado e={fila.estado} /></>}>
      {error ? <div className="ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div><div className="ck-empty__t">No se pudo cargar</div>
        <div className="ck-empty__s">{String(error)}</div><Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={recargar}>Reintentar</Boton></div>
        : !e ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : <div className="px-rap">
          <section><h4><Icono n="images" /> Imágenes{imgs.length ? ` · ${nf(imgs.length)}` : ''}</h4>
            {imgs.length ? <div className="px-rap__thumbs">{imgs.slice(0, 8).map((a) => <span key={a.id} className="px-rap__th" title={a.nombre}><ImagenPrivada id={a.id} /></span>)}
              {imgs.length > 8 && <span className="px-rap__mas">+{nf(imgs.length - 8)}</span>}</div> : <p className="ck-muted">{e.imagenes ? `${nf(e.imagenes)} imagen(es): se ven en el visor.` : 'Todavía no hay imágenes.'}</p>}</section>
          <section><h4><Icono n="file-text" /> Datos</h4><div className="ck-kvgrid">
            <div className="ck-kv ck-kv--wide"><span>Tipo de estudio</span><b>{e.tipo}{e.region ? ` · ${e.region}` : ''}{e.lado ? ` · lado ${LADO_PACS[e.lado].l.toLowerCase()}` : ''}</b></div>
            <div className="ck-kv"><span>Cédula</span><b>{cedula(e.paciente.cedula) || '—'}</b></div>
            <div className="ck-kv"><span>Edad · sexo</span><b>{e.paciente.edad != null ? `${e.paciente.edad} años` : '—'} · {e.paciente.sexo === 'F' || e.paciente.sexo === 'M' ? e.paciente.sexo : '—'}</b></div>
            <div className="ck-kv"><span>Solicitante</span><b>{e.solicitante || '—'}</b></div>
            <div className="ck-kv"><span>Realizado por</span><b>{e.interpreta ? nombreMed(e.interpreta.nombre, e.interpreta.sexo) : 'Sin asignar'}</b></div>
            {e.indicacion && <div className="ck-kv ck-kv--wide"><span>Indicación clínica</span><b className="px-pre">{e.indicacion}</b></div>}
          </div></section>
          <section><h4><Icono n="clipboard-list" /> Informe{inf ? ` · ${fin ? 'firmado' : inf.estado === 'corregido' ? 'en corrección' : 'borrador'}` : ''}</h4>
            {!inf ? <p className="ck-muted">Pendiente.</p> : <>
              {inf.conclusion ? <p className="px-conclu">{inf.conclusion}</p> : <p className="ck-muted">Sin impresión diagnóstica todavía.</p>}
              {inf.firmante && <p className="px-rap__firm"><Icono n={fin ? 'badge-check' : 'user-round'} /> {nombreMed(inf.firmante, inf.firmante_sexo)}{fin && inf.firmado ? ` · ${fechaHora(inf.firmado)}` : ''}</p>}
            </>}</section>
        </div>}
    </Panel>
  );
}
