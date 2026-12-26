import type { EstudioLineaPacs, ModalidadPacs, OpcionesPacs } from '@ecovita/shared';
import { Boton, BotonEnlace, Codigo, fecha, hace, Icono, plural } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import * as api from '../api';
import { BORDE_MOD } from '../comun/clases';
import { ImagenPrivada, InformeVig, TagEstado, TagModal, nombreMed } from '../comun/piezas';
import * as pdf from '../pdf';
import { abrirEnvio } from '../envio/host';

/** El estudio elegido de la historia (grande, arriba) y su pie de acciones (visor, informe, PDF, comparar). */
export function Actual({ e, reciente, volver, meses }: { e: EstudioLineaPacs; reciente: EstudioLineaPacs | null; volver: () => void; meses: number }) {
  const esRec = reciente?.id === e.id, firmo = e.informe?.firmante && e.informe.firmante !== e.interpreta;
  const doc = 'grid min-w-0 content-center gap-1 sm:border-l sm:border-border sm:pl-4 sm:first:border-l-0 sm:first:pl-0';
  return (
    <div className={cn('relative grid gap-4 rounded-xl border border-t-4 border-border bg-card p-4', BORDE_MOD[e.modalidad as ModalidadPacs] ?? BORDE_MOD.OTR)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Insignia tono={esRec ? 'info' : 'neutro'}>{esRec ? 'Más reciente' : 'Seleccionado'}</Insignia>
        {!esRec && <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={volver}>Volver al más reciente</Boton>}
      </div>
      <h3 className="m-0 flex flex-wrap items-center gap-2 text-base font-bold"><TagModal m={e.modalidad} /> {e.tipo}{e.region && <small className="font-normal text-muted-foreground"> · {e.region}</small>}</h3>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground [&_svg]:size-3.5"><Codigo>{e.numero}</Codigo>
        <span className="inline-flex items-center gap-2"><Icono n="calendar" /> {fecha(e.solicitado)} · {hace(e.solicitado)}</span>
        <TagEstado e={e.estado} />{e.urgente && <Insignia tono="peligro" icono="siren">Urgente</Insignia>}</div>
      {e.thumb ? <div className="grid max-h-56 overflow-hidden rounded-lg bg-visor [&_img]:max-h-56 [&_img]:w-full [&_img]:object-contain">
        <ImagenPrivada id={e.thumb} respaldo={<span className={SIN_VISTA}><Icono n="image" /> {plural(e.imagenes, 'imagen', 'imágenes')} sin vista previa</span>} /></div>
        : <p className="m-0 flex items-center gap-2 rounded-md bg-muted p-4 text-sm text-muted-foreground [&>svg]:size-4"><Icono n={e.imagenes ? 'images' : 'image-off'} /> {e.imagenes ? `${plural(e.imagenes, 'imagen', 'imágenes')}: se ven en el visor` : 'Sin imágenes'}</p>}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className={doc}><span className="text-xs text-muted-foreground">Realizado por</span><b className="truncate text-sm">{e.interpreta ? nombreMed(e.interpreta, e.interpreta_sexo) : <span className="text-muted-foreground">Sin asignar</span>}</b>{e.interpreta_esp && <small className="text-xs text-muted-foreground">{e.interpreta_esp}</small>}</div>
        {firmo && <div className={doc}><span className="text-xs text-muted-foreground">Firmó el informe</span><b className="truncate text-sm">{nombreMed(e.informe!.firmante, e.informe!.firmante_sexo)}</b></div>}
        <div className={doc}><span className="text-xs text-muted-foreground">Solicitado por</span><b className="truncate text-sm">{e.solicitante || <span className="text-muted-foreground">—</span>}</b></div>
      </div>
      <div className="grid gap-2"><InformeVig e={e} meses={meses} />{e.conclusion && <p className="m-0 rounded-md border-l-3 border-border bg-muted p-2 pl-4 text-sm leading-relaxed">{e.conclusion}</p>}</div>
    </div>
  );
}

const SIN_VISTA = 'flex min-h-18 items-center justify-center gap-2 text-xs text-visor-tenue';

export function PieActual({ e, reciente, L, op }: { e: EstudioLineaPacs; reciente: EstudioLineaPacs | null; L: EstudioLineaPacs[]; op: OpcionesPacs }) {
  const esRec = reciente?.id === e.id, otro = L.find((x) => x.id !== e.id && x.modalidad === e.modalidad && x.estado !== 'cancelado');
  const cmp = !esRec && reciente ? api.rutas.ver(reciente.id, e.id) : otro ? api.rutas.ver(e.id, otro.id) : '';
  return <>
    <BotonEnlace variante="primary" icono="monitor" href={api.rutas.ver(e.id)}>Abrir visor</BotonEnlace>
    {op.perm.informar && e.estado !== 'cancelado' && <BotonEnlace variante="ghost" icono={e.informe ? 'file-text' : 'signature'} href={api.rutas.informe(e.id)}>{e.informe ? 'Informe' : 'Crear informe'}</BotonEnlace>}
    {e.informe && <Boton variante="ghost" icono="file-text" onClick={() => pdf.verPdf(e.id)}>Ver PDF</Boton>}
    {e.informe?.estado === 'final' && op.perm.informar && <Boton variante="ghost" icono="send" onClick={() => abrirEnvio(e.id)}>Enviar informe</Boton>}
    {cmp && <BotonEnlace variante="ghost" icono="columns-2" href={cmp} title={esRec ? 'Comparar con el anterior de la misma modalidad' : 'Comparar con el más reciente'}>Comparar</BotonEnlace>}
  </>;
}
