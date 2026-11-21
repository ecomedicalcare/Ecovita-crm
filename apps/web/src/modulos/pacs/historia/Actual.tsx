import type { EstudioLineaPacs, OpcionesPacs } from '@ecovita/shared';
import { MODALIDAD_PACS } from '@ecovita/shared';
import { BotonEnlace, Icono, fecha, hace } from '@/kit';
import * as api from '../api';
import { ImagenPrivada, InformeVig, TagEstado, TagModal, nombreMed } from '../comun/piezas';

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
      <div className="px-hi__thumbs">{e.thumb ? <ImagenPrivada id={e.thumb} respaldo={<span className="px-hi__noimg"><Icono n="image" /> {e.imagenes} imagen(es) en el CRM</span>} />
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
  const cmp = !esRec && reciente ? `${api.rutas.ver(reciente.id)}&cmp=${e.id}` : otro ? `${api.rutas.ver(e.id)}&cmp=${otro.id}` : '';
  return <>
    <BotonEnlace variante="primary" icono="monitor" href={api.rutas.ver(e.id)} target="_blank" rel="noopener">Abrir visor</BotonEnlace>
    {op.perm.informar && e.estado !== 'cancelado' && <BotonEnlace variante="ghost" icono={e.informe ? 'file-text' : 'signature'} href={api.rutas.informe(e.id)} target="_blank" rel="noopener">{e.informe ? 'Informe' : 'Crear informe'}</BotonEnlace>}
    {e.informe && <BotonEnlace variante="ghost" icono="file-text" href={api.rutas.pdf(e.id)} target="_blank" rel="noopener">PDF</BotonEnlace>}
    {cmp && <BotonEnlace variante="ghost" icono="columns-2" href={cmp} target="_blank" rel="noopener" title={esRec ? 'Comparar con el anterior de la misma modalidad' : 'Comparar con el más reciente'}>Comparar</BotonEnlace>}
  </>;
}
