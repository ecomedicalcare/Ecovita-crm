import type { ReactNode } from 'react';
import type { FilaPaciente as DatosFila } from '@ecovita/shared';
import { BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Fila, Icono, Marca, hace } from '@/kit';
import { cn } from '@/lib/utils';
import { Insignia } from '@/components/ecognia/Insignias';
import { APAGADO, FOCO } from './clases';
import { rutaCarnet } from './api';
import { precargarFicha } from './ficha/transicion';
import { Avatar, Cara, Etiquetas, Hc, Progreso, Seguimiento, documento, edadSexo, menuPaciente, sexoClase, type AccionesFila, type Permisos } from './piezas';

/**
 * Fila de la tabla (renderRow de pacientes_lista.js): selección, paciente (avatar del color del sexo con su anillo de
 * completitud, nombre, «Nuevo», etiquetas, edad · sexo, alta), identificación, contacto, seguimiento, expediente y
 * acciones (expediente, vista rápida, más). Es una fila de la lista del kit (.ck-filas, la de Órdenes): en poco ancho
 * pasa sola a tarjeta.
 */
interface Props extends AccionesFila {
  p: DatosFila;
  i: number;
  sel: boolean;
  alternar: (id: number) => void;
  puede: Permisos;
}

const Check = ({ p, sel, alternar }: Pick<Props, 'p' | 'sel' | 'alternar'>) => (
  <input type="checkbox" className="size-4 accent-primary" checked={sel} onChange={() => alternar(p.id)} aria-label={`Seleccionar a ${p.nombreCompleto}`} />
);

/** «Nuevo» junto al nombre: el paciente entró en los últimos 30 días. */
export const Nuevo = () => <Insignia tono="info" className="px-1.5 text-2xs font-extrabold tracking-wide uppercase">Nuevo</Insignia>;

export function FilaPaciente({ p, sel, alternar, puede, ...acc }: Props) {
  const doc = documento(p);
  return (
    <Fila marcada={sel} color={p.sexo === 'F' ? '#db2777' : p.sexo === 'M' ? '#2563eb' : 'var(--ck-acc)'}>
      <Marca marcada={sel} alternar={() => alternar(p.id)} etiqueta={`Seleccionar a ${p.nombreCompleto}`} />
      <CeldaPrincipal inicio={<Avatar p={p} />} nombre={p.nombreCompleto || 'Sin nombre'} onAbrir={() => acc.rapida(p)}
        junto={<>{p.nuevo && <Nuevo />}<Etiquetas p={p} mini /></>}
        detalle={<><span className="flex items-center gap-1">{edadSexo(p)}</span>{p.alta && <span className="block text-2xs opacity-80">Alta {hace(p.alta)}</span>}</>} />
      <Celda etiqueta="Identificación">
        <span className="inline-block rounded-md bg-muted-foreground/12 px-2 py-0.5 text-xs font-bold tracking-wide text-muted-foreground">{p.codigo ?? '—'}</span>
        <div className="mt-1 font-mono text-xs">{doc || <span className={APAGADO}>Sin documento</span>}</div>
      </Celda>
      <Celda etiqueta="Contacto">
        {p.telefono || p.email ? (
          <>
            {p.telefono && <a href={`tel:${p.telefono}`} className={cn('flex items-center gap-2 text-xs leading-normal text-foreground no-underline hover:text-primary', FOCO)}><Icono n="phone" /> {p.telefono}</a>}
            {p.email && <span className="flex max-w-52 items-center gap-2 text-xs leading-normal text-muted-foreground @4xl/ckfilas:max-w-none" title={p.email}><Icono n="mail" /> <span className="truncate">{p.email}</span></span>}
          </>
        ) : <span className={APAGADO}>Sin contacto</span>}
      </Celda>
      <Celda etiqueta="Seguimiento"><Seguimiento p={p} /></Celda>
      <Celda etiqueta="Expediente">
        <div className="flex min-w-32 flex-col gap-2"><Hc p={p} puede={puede} /><Progreso p={p} /><small className="text-2xs font-semibold text-muted-foreground">{p.completitud} % completo</small></div>
      </Celda>
      <CeldaAcciones>
        <BotonIcono icono="eye" etiqueta="Abrir expediente" onClick={() => acc.abrir(p)} onPointerEnter={() => precargarFicha(p.id)} onFocus={() => precargarFicha(p.id)} />
        <BotonIcono icono="panel-right" etiqueta="Vista rápida" onClick={() => acc.rapida(p)} />
        <BotonIcono icono="ellipsis" etiqueta="Más acciones" aria-haspopup="menu" onClick={(e) => menuPaciente(e.currentTarget, p, puede, acc)} />
      </CeldaAcciones>
    </Fila>
  );
}

/** Tarjeta (renderCards · pm-pcard): centrada, tinte del sexo, punto de la última visita, caja de datos y barra. */
export function TarjetaPaciente({ p, sel, alternar, puede, ...acc }: Props) {
  const dv = p.diasVisita;
  const rec = dv === null ? 'nunca' : dv <= 90 ? 'reciente' : dv <= 365 ? 'media' : 'lejana';
  const recTxt = p.ultimaVisita ? `Última visita ${hace(p.ultimaVisita)}` : 'Sin visitas registradas';
  const dato = (t: string, v: ReactNode) => (
    <div className="min-w-0"><dt className="text-2xs font-extrabold tracking-wider text-muted-foreground uppercase">{t}</dt><dd className="m-0 mt-px truncate text-xs font-bold text-foreground">{v}</dd></div>
  );
  return (
    <article data-sexo={sexoClase(p.sexo)} className={cn('pac-tarjeta relative grid min-w-0 content-start justify-items-center gap-2 rounded-lg border border-border p-4 text-center shadow-card transition animable:animate-pac-entra animable:hover:-translate-y-1 hover:shadow-card-hover',
      sel && 'border-primary ring-3 ring-primary/20')}>
      <label className="absolute top-1 left-1 grid size-11 place-items-center"><Check p={p} sel={sel} alternar={alternar} /></label>
      <span data-rec={rec} className="pac-reciente absolute top-3 right-3 size-2.5 rounded-full" title={recTxt} />
      <button type="button" className={cn('pac-tarjeta-cara grid size-18.5 cursor-pointer place-items-center rounded-full border-0 p-1 text-2xl font-extrabold text-white transition-transform active:scale-96', FOCO)} style={{ ['--p' as string]: p.completitud }}
        onClick={() => acc.rapida(p)} title={`Expediente completo al ${p.completitud} %`}><Cara p={p} /></button>
      <button type="button" className={cn('mt-2 cursor-pointer border-0 bg-transparent p-0 text-base leading-tight font-extrabold wrap-anywhere text-foreground hover:text-primary', FOCO)} onClick={() => acc.rapida(p)}>{p.nombreCompleto || 'Sin nombre'}</button>
      {p.nuevo && <Nuevo />}
      <div className="inline-flex flex-wrap items-center justify-center gap-1 text-xs text-muted-foreground">
        {edadSexo(p)}
        {p.tipoSangre && p.tipoSangre !== 'Desconocido' && <> · <b className="text-destructive-texto">{p.tipoSangre}</b></>}
      </div>
      {!!p.etiquetas.length && <div className="mt-1 flex flex-wrap justify-center gap-1"><Etiquetas p={p} /></div>}
      <dl className="mt-2 grid w-full grid-cols-2 gap-2 rounded-md bg-muted p-2 text-left">
        {dato('Código', p.codigo ?? '—')}
        {dato('Documento', documento(p) || 'Sin documento')}
        {dato('Teléfono', p.telefono ? <a className="text-inherit no-underline" href={`tel:${p.telefono}`}>{p.telefono}</a> : '—')}
        {dato('Seguro', p.seguro ?? '—')}
      </dl>
      <div className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Icono n="calendar-check" /> {recTxt}</div>
      <div className="mt-2 flex w-full items-center gap-2">
        <div className="flex-1"><Progreso p={p} /></div>
        <div className="flex items-center gap-2">
          <BotonIcono icono="panel-right" etiqueta="Vista rápida" onClick={() => acc.rapida(p)} />
          <BotonIcono icono="id-card" etiqueta="Carnet con QR" onClick={() => window.open(rutaCarnet(p.id), '_blank', 'noopener')} />
          <BotonIcono icono="ellipsis" etiqueta="Más acciones" aria-haspopup="menu" onClick={(e) => menuPaciente(e.currentTarget, p, puede, acc)} />
        </div>
      </div>
    </article>
  );
}
