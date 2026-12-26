import type { ReactNode } from 'react';
import type { CertFila, PaginaCert } from '@ecovita/shared';
import { Bandera, Boton, BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Fila, Marca, Tabla } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { urlArchivo } from '@/lib/archivos';
import { infoIdioma } from './pdf/otros';
import { descargar, menuFila, ver, type AccCert } from './menus';
import { SelloApostilla } from './SelloApostilla';
import { COLOR_ESTADO, INICIALES, SEXO, SUB, TONO, conK } from './clases';
import { ESTADOS, TIPOS, cedulaRD, dmy, hora12, iniciales, pctVig, textoVig, DIAS_POR_VENCER } from './util';
import { ChipCobro } from '../ventas/ChipCobro';

/**
 * Lista de certificados con la tabla del kit (la de Órdenes): casilla, paciente, tipo, médico, emitido, vigencia con
 * anillo, estado y acciones; franja con el color del estado y tarjetas cuando no cabe en su ancho.
 */
interface Props { d: PaginaCert; sel: number[]; setSel: (v: number[]) => void; a: AccCert; hayFiltro: boolean; quitarFiltros: () => void; nuevo: () => void; paginacion: ReactNode }
const COLS = 'minmax(13rem, 1.6fr) minmax(8rem, 1fr) minmax(7rem, 0.8fr) 6.5rem minmax(8rem, 0.9fr) minmax(7rem, 0.8fr) 6rem';

export function TablaCert({ d, sel, setSel, a, hayFiltro, quitarFiltros, nuevo, paginacion }: Props) {
  if (!d.items.length) return hayFiltro
    ? <Vacio caso="sinResultados" titulo="Ningún certificado coincide con el filtro" detalle="Prueba con otro texto o quita los filtros." onLimpiar={quitarFiltros} />
    : <Vacio icono="scroll-text" titulo="Todavía no hay certificados" detalle="Emite el primero: queda listo para imprimir, enviar y validar por QR."
      accion={a.op.perm.crear ? <Boton variante="primary" icono="plus" onClick={nuevo}>Emitir primer certificado</Boton> : undefined} />;
  const ids = d.items.map((c) => c.id), todos = ids.every((x) => sel.includes(x));
  return (
    <Tabla etiqueta="Certificados" cols={COLS} paginacion={paginacion} cabeceras={['Paciente', 'Tipo', 'Médico', 'Emitido', 'Vigencia', 'Estado']}
      seleccion={{ todos, parcial: !todos && ids.some((x) => sel.includes(x)), alternar: () => setSel(todos ? sel.filter((x) => !ids.includes(x)) : [...new Set([...sel, ...ids])]) }}>
      {d.items.map((c) => <FilaCert key={c.id} c={c} marcado={sel.includes(c.id)} alternar={() => setSel(sel.includes(c.id) ? sel.filter((x) => x !== c.id) : [...sel, c.id])} a={a} />)}
    </Tabla>
  );
}

function FilaCert({ c, marcado, alternar, a }: { c: CertFila; marcado: boolean; alternar: () => void; a: AccCert }) {
  const t = TIPOS[c.tipo] ?? { corto: c.tipo, ico: 'file-text', color: '#64748b' }, p = c.paciente, e = ESTADOS[c.efectivo];
  const doc = p.documento ? cedulaRD(p.documento) : '', dRest = c.dias_restantes, foto = urlArchivo(p.foto), anulado = c.efectivo === 'anulado';
  const ref = { id: c.id, numero: c.numero, estado: c.estado, qr_token: c.qr_token, paciente_id: p.id, renovable: c.renovable };
  const nombre = `${p.nombre} ${p.apellido}`.trim();
  return (
    <Fila marcada={marcado} color={COLOR_ESTADO[c.efectivo] ?? t.color} onAbrir={() => a.ir(c.id)}>
      <Marca marcada={marcado} alternar={alternar} etiqueta={`Seleccionar ${c.numero || 'borrador'}`} />
      <CeldaPrincipal href={`/certificados/${c.id}`} onAbrir={() => a.ir(c.id)}
        inicio={foto ? <img src={foto} className="size-8 flex-none rounded-full object-cover" alt="" />
          : <span className={INICIALES} style={conK(SEXO[p.sexo ?? ''] ?? SEXO.M)} aria-hidden="true">{iniciales(p.nombre, p.apellido)}</span>}
        nombre={<span className={cn(anulado && 'text-muted-foreground line-through')}>{nombre}</span>}
        detalle={<>{p.edad ? `${p.edad} años · ` : ''}{doc ? `${doc} · ` : ''}<span className="font-mono">{c.numero || 'Borrador'}</span></>} />
      <Celda etiqueta="Tipo" clase="flex-wrap gap-1">
        <Insignia color={t.color} icono={t.ico}>{t.corto}</Insignia>
        {c.idioma !== 'es' && <span title={infoIdioma(c.idioma).nombre_es}><Insignia tono="info"><Bandera pais={infoIdioma(c.idioma).bandera} tamano="sm" /> {c.idioma.toUpperCase()}</Insignia></span>}
        {!c.apto && <Insignia tono="aviso">No apto</Insignia>}
        {(c.destino || c.apostillar) && (
          <span className={cn('flex max-w-full items-center gap-1 truncate text-xs font-bold [&>svg]:size-3.5', c.apostillar && !c.apostillado ? 'text-muted-foreground' : 'text-tinta dark:text-tinta-oscuro')}
            title={c.apostillar ? (c.apostillado ? 'Apostillado por el MIREX' : 'Para apostillar: esperando el MIREX') : `Destino: ${c.destino}`}>
            {c.destino ? `✈ ${c.destino}` : 'Apostilla'}
            {c.apostillar && <SelloApostilla estado={c.apostillado ? 'listo' : 'pendiente'} tam={24} animar={false} />}
          </span>)}
      </Celda>
      <Celda etiqueta="Médico"><span className="text-sm">{c.medico}</span></Celda>
      <Celda etiqueta="Emitido">{c.fecha_emision ? <span className="flex flex-col"><b className="text-sm tabular-nums">{dmy(c.fecha_emision)}</b><small className={SUB}>{hora12(c.fecha_emision)}</small></span>
        : <span className={SUB}>Sin emitir</span>}</Celda>
      <Celda etiqueta="Vigencia">{c.estado === 'anulado' || c.estado === 'borrador' ? <span className={SUB}>—</span> : dRest === null ? <span className={SUB}>Sin vencimiento</span> : (
        <span className="flex items-center gap-2">
          <span className="dm-anillo block size-6 flex-none" data-estado={dRest < 0 ? 'anulada' : dRest <= DIAS_POR_VENCER ? 'pronto' : undefined}
            style={{ ['--p' as string]: `${pctVig(dRest, c.dias_vigencia)}%` }} aria-hidden="true" />
          <span className="flex flex-col"><b className="text-sm">{textoVig(dRest)}</b><small className={SUB}>{dmy(c.fecha_vencimiento)}</small></span>
        </span>)}</Celda>
      <Celda etiqueta="Estado" clase="flex-wrap gap-1"><Insignia tono={TONO[e.tono]} icono={e.ico}>{e.lbl}</Insignia><ChipCobro c={c.cobro} /></Celda>
      <CeldaAcciones>
        <BotonIcono icono="file-text" etiqueta={`Ver el PDF de ${c.numero || 'borrador'}`} onClick={() => ver(c.id)} onContextMenu={(ev) => { ev.preventDefault(); descargar(c.id); }} />
        {(c.estado === 'activo' || c.estado === 'borrador') && a.op.perm.editar ? <BotonIcono icono="pencil" etiqueta={`Editar ${c.numero || 'borrador'}`} onClick={() => a.editar(c.id)} />
          : c.renovable && a.op.perm.crear ? <BotonIcono icono="refresh-cw" tono="warn" etiqueta={`Renovar ${c.numero}`} onClick={() => a.renovar(c.id, c.numero)} /> : null}
        <BotonIcono icono="ellipsis" etiqueta={`Acciones de ${c.numero || 'borrador'}`} onClick={(ev) => menuFila(ev.currentTarget, ref, a)} />
      </CeldaAcciones>
    </Fila>
  );
}
