import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { FilaDl, PaginaDl } from '@ecovita/shared';
import { Boton, BotonIcono, Cargando, Celda, CeldaAcciones, CeldaPrincipal, Fila, Icono, Marca, Tabla } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { menuDoc, type PermDl } from './acciones';
import { emitir, urlDoc } from './eventos';
import { verPdf } from './pdf/archivo';
import { CELDA, CODIGO, COLOR_ESTADO, ETIQUETA, ICONO_ACC } from './clases';
import { PildoraDl } from './Estado';
import { EST, aFecha, dmy, fDur, hace, hora, tit } from './util';

/**
 * Lista de documentos con la tabla del kit (la de Órdenes): casilla, documento, paciente, procedimiento y médico, fecha,
 * estado y acciones; franja con el color del estado y tarjetas cuando no cabe. La paginación va dentro.
 */
interface Props { pie?: ReactNode; d: PaginaDl | undefined; error: unknown; sel: number[]; setSel: (v: number[]) => void; p: PermDl; pendDias: number; estado: string; hayFiltro: boolean; limpiar: () => void; reintentar: () => void }
const COLS = 'minmax(12rem, 1.3fr) minmax(9rem, 1.1fr) minmax(0, 1fr) 6.5rem minmax(8rem, 0.9fr) 7rem';

export function Lista({ pie, d, error, sel, setSel, p, pendDias, estado, hayFiltro, limpiar, reintentar }: Props) {
  if (error && !d) return <Vacio caso="error" titulo="No se pudo cargar la lista" detalle={String(error)} onReintentar={reintentar} />;
  if (!d) return <Cargando n={3} clase="p-4" />;
  if (!d.documentos.length) return estado === 'pendiente' && !hayFiltro
    ? <Vacio icono="hourglass" titulo="Nada por firmar" detalle="Cuando prepares un documento con «Dejar por firmar» aparecerá aquí." />
    : hayFiltro ? <Vacio caso="sinResultados" titulo="Sin resultados con estos filtros" detalle="Quita algún filtro o cambia la búsqueda." onLimpiar={limpiar} />
    : <Vacio icono="file-signature" titulo="Todavía no hay documentos" detalle="Crea el primero con «Nuevo documento»." />;
  const ids = d.documentos.map((x) => x.id), todos = ids.every((x) => sel.includes(x));
  return (
    <Tabla etiqueta="Documentos" cols={COLS} paginacion={pie} cabeceras={['Documento', 'Paciente', 'Procedimiento · médico', 'Fecha', 'Estado']}
      seleccion={{ todos, parcial: !todos && ids.some((x) => sel.includes(x)), alternar: () => setSel(todos ? sel.filter((x) => !ids.includes(x)) : [...new Set([...sel, ...ids])]) }}>
      {d.documentos.map((x) => <FilaDoc key={x.id} x={x} marcado={sel.includes(x.id)} p={p} pendDias={pendDias}
        alternar={() => setSel(sel.includes(x.id) ? sel.filter((y) => y !== x.id) : [...sel, x.id])} />)}
    </Tabla>
  );
}

function FilaDoc({ x, marcado, alternar, p, pendDias }: { x: FilaDl; marcado: boolean; alternar: () => void; p: PermDl; pendDias: number }) {
  const nav = useNavigate(), e = EST[x.estado_ef] ?? EST.firmado, pend = x.estado === 'pendiente';
  const det = [x.pac_edad != null ? `${x.pac_edad} años` : '', x.pac_sexo === 'F' || x.pac_sexo === 'M' ? x.pac_sexo : ''].filter(Boolean).join(' · ');
  const dEsp = pend && x.fecha_firma ? Math.floor((Date.now() - aFecha(x.fecha_firma).getTime()) / 864e5) : 0;
  const abrir = () => emitir('detalle', x.id);
  return (
    <Fila marcada={marcado} color={COLOR_ESTADO[e.c]} onAbrir={abrir}>
      <Marca marcada={marcado} alternar={alternar} etiqueta={`Seleccionar ${x.codigo}`} />
      <CeldaPrincipal onAbrir={abrir} inicio={<span className={ICONO_ACC}><Icono n="file-signature" /></span>} nombre={x.tipo_doc} detalle={<span className={CODIGO}>{x.codigo}</span>} />
      <Celda etiqueta="Paciente"><span className={CELDA}><b>{x.pac_completo}</b><small>{det} {x.firmante_tipo === 'representante' && <span className={cn(ETIQUETA, 'border-revocado/25 text-revocado dark:text-revocado-oscuro')} title={`Firmó ${x.firmante_nombre}`}><Icono n="users" /> Representante</span>}</small></span></Celda>
      <Celda etiqueta="Procedimiento · médico"><span className={CELDA}><b className={cn(!x.procedimiento && 'font-medium text-muted-foreground')}>{x.procedimiento || 'No aplica'}</b><small>{x.medico_nombre ? `${tit(x.medico_sexo)} ${x.medico_nombre}` : ' '}</small></span></Celda>
      <Celda etiqueta="Fecha"><span className={CELDA}>{pend ? <><b>Preparado</b><small>{hace(x.fecha_firma)}</small></> : <><b className="tabular-nums">{dmy(x.fecha_firma)}</b><small>{hora(x.fecha_firma)}</small></>}</span></Celda>
      <Celda etiqueta="Estado" clase="flex-wrap gap-1"><PildoraDl c={e.c} ico={e.ico} t={e.t} />
        {x.modo_firma === 'paciente' && !pend && <span className={ETIQUETA} title="Leído y firmado por el paciente"><Icono n="tablet" /> {fDur(x.lectura_seg)}</span>}
        {dEsp >= (pendDias || 3) && <span className={cn(ETIQUETA, 'border-aviso/30 bg-aviso/10 text-aviso-texto animable:animate-latido')} title={`Preparado hace ${dEsp} días y sin firmar`}><Icono n="alarm-clock" /> {dEsp} días</span>}</Celda>
      <CeldaAcciones>
        {pend && p.crear ? <Boton variante="soft" tamano="sm" icono="tablet" title="Entregar al paciente" onClick={() => nav(urlDoc(x.id, true))}>Firmar</Boton>
          : !pend ? <BotonIcono icono="file-text" etiqueta={`Abrir el PDF de ${x.codigo}`} onClick={() => void verPdf(x.id)} /> : null}
        <BotonIcono icono="ellipsis-vertical" etiqueta={`Acciones de ${x.codigo}`} onClick={(ev) => menuDoc(ev.currentTarget, x, p, nav)} />
      </CeldaAcciones>
    </Fila>
  );
}
