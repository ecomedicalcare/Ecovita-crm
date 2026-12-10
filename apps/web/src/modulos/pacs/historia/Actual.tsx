import { Link } from 'react-router-dom';
import type { EstudioLineaPacs, OpcionesPacs } from '@ecovita/shared';
import { MODALIDAD_PACS } from '@ecovita/shared';
import { Boton, BotonEnlace, Icono, fecha, hace } from '@/kit';
import * as api from '../api';
import { ImagenPrivada, InformeVig, TagEstado, TagModal, nombreMed } from '../comun/piezas';
import * as pdf from '../pdf';
import { abrirEnvio } from '../envio/host';

/** El estudio elegido de la historia (grande, arriba) y su pie de acciones (visor, informe, PDF, comparar). */
export function Actual({ e, reciente, volver, meses }: { e: EstudioLineaPacs; reciente: EstudioLineaPacs | null; volver: () => void; meses: number }) {
  const esRec = reciente?.id === e.id, firmo = e.informe?.firmante && e.informe.firmante !== e.interpreta;
  return (
    <div className="px-hi__cur" style={{ ['--k' as string]: MODALIDAD_PACS[e.modalidad]?.color }}>
      <div className={`px-hi__badge${esRec ? '' : ' is-sel'}`}>{esRec ? 'Más reciente' : 'Seleccionado'}</div>
      {!esRec && <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm px-hi__volver" onClick={volver}><Icono n="undo-2" /> Volver al más reciente</button>}
      <h3 className="px-hi__t"><TagModal m={e.modalidad} /> {e.tipo}{e.region && <small> · {e.region}</small>}</h3>
      <div className="px-hi__meta"><span className="ck-code">{e.numero}</span><span><Icono n="calendar" /> {fecha(e.solicitado)} · {hace(e.solicitado)}</span>
        <TagEstado e={e.estado} />{e.urgente && <span className="ck-tag ck-tag--danger"><Icono n="siren" /> Urgente</span>}</div>
      <div className="px-hi__thumbs">{e.thumb ? <ImagenPrivada id={e.thumb} respaldo={<span className="px-hi__noimg"><Icono n="image" /> {e.imagenes} imagen(es) sin vista previa</span>} />
        : <span className="px-hi__noimg"><Icono n={e.imagenes ? 'images' : 'image-off'} /> {e.imagenes ? `${e.imagenes} imagen(es): se ven en el visor` : 'Sin imágenes'}</span>}</div>
      <div className="px-hi__docs">
        <div className="px-hi__doc"><span className="ck-lbl">Realizado por</span><b>{e.interpreta ? nombreMed(e.interpreta, e.interpreta_sexo) : <span className="ck-muted">Sin asignar</span>}</b>{e.interpreta_esp && <small>{e.interpreta_esp}</small>}</div>
        {firmo && <div className="px-hi__doc"><span className="ck-lbl">Firmó el informe</span><b>{nombreMed(e.informe!.firmante, e.informe!.firmante_sexo)}</b></div>}
        <div className="px-hi__doc"><span className="ck-lbl">Solicitado por</span><b>{e.solicitante || <span className="ck-muted">—</span>}</b></div>
      </div>
      <div className="px-hi__inf"><InformeVig e={e} meses={meses} />{e.conclusion && <p className="px-hi__concl">{e.conclusion}</p>}</div>
    </div>
  );
}

export function PieActual({ e, reciente, L, op }: { e: EstudioLineaPacs; reciente: EstudioLineaPacs | null; L: EstudioLineaPacs[]; op: OpcionesPacs }) {
  const esRec = reciente?.id === e.id, otro = L.find((x) => x.id !== e.id && x.modalidad === e.modalidad && x.estado !== 'cancelado');
  const cmp = !esRec && reciente ? api.rutas.ver(reciente.id, e.id) : otro ? api.rutas.ver(e.id, otro.id) : '';
  return <>
    <Link className="ck-btn ck-btn--primary" to={api.rutas.ver(e.id)}><Icono n="monitor" /> Abrir visor</Link>
    {op.perm.informar && e.estado !== 'cancelado' && <BotonEnlace variante="ghost" icono={e.informe ? 'file-text' : 'signature'} href={api.rutas.informe(e.id)}>{e.informe ? 'Informe' : 'Crear informe'}</BotonEnlace>}
    {e.informe && <Boton variante="ghost" icono="file-text" onClick={() => pdf.verPdf(e.id)}>PDF</Boton>}
    {e.informe?.estado === 'final' && op.perm.informar && <Boton variante="ghost" icono="send" onClick={() => abrirEnvio(e.id)}>Enviar</Boton>}
    {cmp && <Link className="ck-btn ck-btn--ghost" to={cmp} title={esRec ? 'Comparar con el anterior de la misma modalidad' : 'Comparar con el más reciente'}><Icono n="columns-2" /> Comparar</Link>}
  </>;
}
