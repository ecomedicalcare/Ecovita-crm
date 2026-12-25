import type { FilaPaciente as Datos } from '@ecovita/shared';
import { BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Codigo, EnlaceIcono, Fila, Icono, Marca, Rotulo, Tarjeta, hace } from '@/kit';
import { cn } from '@/lib/utils';
import { FOCO } from '@/components/ecognia/tonos';
import { rutaCarnet } from './api';
import { APAGADO, CONTACTO, DATO_TARJETA, ENLACE, tarjeta } from './clases';
import { AvatarPaciente, EdadSexo, Etiquetas, Hc, Nuevo, Progreso, Seguimiento, documento, menuPaciente, sexoClase, type AccionesFila, type Permisos } from './piezas';

/**
 * Fila de la tabla: selección, paciente (cara con el color del sexo y el anillo del expediente, nombre, «Nuevo»,
 * etiquetas, edad y sexo, alta), identificación, contacto, seguimiento, expediente y acciones (expediente, vista rápida,
 * más). Es una fila de la lista del kit: en poco ancho pasa sola a tarjeta.
 */
interface Props extends AccionesFila {
  p: Datos;
  i: number;
  sel: boolean;
  alternar: (id: number) => void;
  puede: Permisos;
}
const COLOR: Record<string, string> = { F: 'var(--sexo-f)', M: 'var(--sexo-m)' };

export function FilaPaciente({ p, i, sel, alternar, puede, ...acc }: Props) {
  const doc = documento(p);
  return (
    <Fila elegida={sel} indice={i} color={COLOR[p.sexo ?? ''] ?? 'var(--ck-acc)'} clase="@4xl/ckfilas:py-2">
      <Marca marcada={sel} alternar={() => alternar(p.id)} etiqueta={`Seleccionar a ${p.nombreCompleto}`} />
      <CeldaPrincipal inicio={<AvatarPaciente p={p} />} nombre={p.nombreCompleto || 'Sin nombre'} onAbrir={() => acc.rapida(p)}
        junto={<span className="inline-flex items-center gap-1 self-center">{p.nuevo && <Nuevo />}<Etiquetas p={p} mini /></span>}
        detalle={<span className="flex flex-wrap gap-x-2"><EdadSexo p={p} />{p.alta && <span>Alta {hace(p.alta)}</span>}</span>} />
      <Celda etiqueta="Identificación" clase="gap-1">
        <Codigo>{p.codigo ?? '—'}</Codigo>
        <span className={cn('text-xs', doc ? 'font-mono' : 'text-muted-foreground')}>{doc || 'Sin documento'}</span>
      </Celda>
      <Celda etiqueta="Contacto">
        {p.telefono && <a href={`tel:${p.telefono}`} className={cn(CONTACTO, ENLACE, 'pointer-coarse:min-h-12')}><Icono n="phone" /> {p.telefono}</a>}
        {p.email && <span className={cn(CONTACTO, 'text-muted-foreground')} title={p.email}><Icono n="mail" /><span className="truncate">{p.email}</span></span>}
        {!p.telefono && !p.email && <span className={APAGADO}>Sin contacto</span>}
      </Celda>
      <Celda etiqueta="Seguimiento"><Seguimiento p={p} /></Celda>
      <Celda etiqueta="Expediente" clase="gap-2"><Hc p={p} puede={puede} /><Progreso p={p} /></Celda>
      <CeldaAcciones>
        <EnlaceIcono href={`/pacientes/${p.id}`} icono="eye" etiqueta="Abrir expediente" />
        <BotonIcono icono="panel-right" etiqueta="Vista rápida" onClick={() => acc.rapida(p)} />
        <BotonIcono icono="ellipsis" etiqueta="Más acciones" aria-haspopup="menu" onClick={(e) => menuPaciente(e.currentTarget, p, puede, acc)} />
      </CeldaAcciones>
    </Fila>
  );
}

/** Última visita: verde hasta 90 días, ámbar hasta un año, roja después, gris si nunca vino. */
const visita = (d: number | null) => (d === null ? 'bg-muted-foreground' : d <= 90 ? 'bg-ok' : d <= 365 ? 'bg-aviso' : 'bg-destructive');

/** Tarjeta de la otra vista: centrada, tinte del sexo, caja de datos, última visita y avance. */
export function TarjetaPaciente({ p, sel, alternar, puede, ...acc }: Props) {
  const dato = (t: string, v: string | null) => (
    <div className="min-w-0"><dt><Rotulo clase="font-medium text-muted-foreground">{t}</Rotulo></dt><dd className={cn(DATO_TARJETA, 'm-0 truncate')} title={v ?? undefined}>{v || '—'}</dd></div>
  );
  return (
    <Tarjeta como="article" libre clase={tarjeta(sel)} data-sexo={sexoClase(p.sexo)} aria-label={p.nombreCompleto || 'Sin nombre'}>
      <div className="absolute top-2 left-2 flex size-8 items-center justify-center pointer-coarse:size-12">
        <Marca marcada={sel} alternar={() => alternar(p.id)} etiqueta={`Seleccionar a ${p.nombreCompleto}`} suelta />
      </div>
      <button type="button" className={cn('cursor-pointer rounded-full border-0 bg-transparent p-0', FOCO)} onClick={() => acc.rapida(p)} tabIndex={-1} aria-hidden="true"><AvatarPaciente p={p} tamano="lg" /></button>
      <button type="button" className={cn('max-w-full cursor-pointer rounded-sm border-0 bg-transparent p-0 text-base leading-tight font-extrabold break-words text-foreground hover:text-primary pointer-coarse:min-h-12', FOCO)} onClick={() => acc.rapida(p)}>{p.nombreCompleto || 'Sin nombre'}</button>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <EdadSexo p={p} />
        {p.tipoSangre && p.tipoSangre !== 'Desconocido' && <b className="text-xs text-destructive-texto" title="Tipo de sangre">{p.tipoSangre}</b>}
      </div>
      {(p.nuevo || !!p.etiquetas.length) && <div className="flex max-w-full flex-wrap justify-center gap-1">{p.nuevo && <Nuevo />}<Etiquetas p={p} /></div>}
      <dl className="m-0 grid w-full grid-cols-2 gap-2 rounded-md bg-muted p-2 text-left">
        {dato('Código', p.codigo)}{dato('Documento', documento(p))}{dato('Teléfono', p.telefono)}{dato('Seguro', p.seguro)}
      </dl>
      <span className={cn(APAGADO, 'inline-flex items-center gap-2')}><i className={cn('size-2 flex-none rounded-full', visita(p.diasVisita))} aria-hidden="true" />
        {p.ultimaVisita ? `Última visita ${hace(p.ultimaVisita)}` : 'Sin visitas registradas'}</span>
      <Progreso p={p} />
      <div className="flex w-full items-center justify-center gap-2 border-t border-border pt-2">
        <BotonIcono icono="panel-right" etiqueta="Vista rápida" onClick={() => acc.rapida(p)} />
        <EnlaceIcono href={rutaCarnet(p.id)} nueva icono="id-card" etiqueta="Carnet con QR" />
        <BotonIcono icono="ellipsis" etiqueta="Más acciones" aria-haspopup="menu" onClick={(e) => menuPaciente(e.currentTarget, p, puede, acc)} />
      </div>
    </Tarjeta>
  );
}
