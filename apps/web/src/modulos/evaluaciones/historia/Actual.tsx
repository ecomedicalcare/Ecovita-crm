import type { ReactNode } from 'react';
import type { EvalLinea, NotaLinea } from '@ecovita/shared';
import { Boton, BotonEnlace, Codigo, Icono, Tarjeta, fecha, hace, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { crm } from '../api';
import { APOYO } from '../clases';
import { Vigencia } from '../Vigencia';
import { CLASIF, ESTADO, EVOL, NOTA_EST, drTxt, seEdita } from '../util';
import { menuPdf } from '../pdf/acciones';
import { Bloque } from './Bloque';
import { DATO_T, FILA_SUAVE, LISTA } from './clases';

/**
 * La evaluación elegida, arriba y grande: estado y clasificación, vigencia, médico, empresa, conclusión, estudios
 * cargados y sus notas de evolución. Los estudios se ven y se adjuntan en la evaluación.
 */
function Nota({ n }: { n: NotaLinea }) {
  const ev = EVOL[n.evolucion], st = NOTA_EST[n.estado] ?? [n.estado, 'aviso' as const];
  return (
    <li className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2">
      <span className="grid min-w-0 flex-1 basis-48 gap-1 text-sm">
        <span className="flex flex-wrap items-center gap-x-2"><a className="font-semibold text-foreground underline underline-offset-3" href={crm.notas(n.evaluacion_id, n.id)}>{n.codigo || 'Nota'}</a>
          <small className="text-xs text-muted-foreground">{fecha(n.fecha)}{n.medico ? ` · ${drTxt(n.medico, n.medico_sexo)}` : ''}</small></span>
        {n.analisis && <span className="line-clamp-2 text-xs text-muted-foreground">{n.analisis}</span>}</span>
      <span className="flex flex-wrap gap-2">{ev && <Insignia tono={ev[1]} icono={ev[2]}>{ev[0]}</Insignia>}{st[0] && <Insignia tono={st[1]}>{st[0]}</Insignia>}</span>
    </li>
  );
}

const Dato = ({ etiqueta, children }: { etiqueta: string; children: ReactNode }) => (
  <div className="grid min-w-0 gap-1"><dt className={DATO_T}>{etiqueta}</dt><dd className="m-0 text-sm font-semibold break-words">{children}</dd></div>
);

const ICO_EXT: Record<string, string> = { pdf: 'file-text', jpg: 'image', jpeg: 'image', png: 'image', webp: 'image', gif: 'image', dcm: 'scan' };

export function Actual({ e, reciente, volver }: { e: EvalLinea; reciente: EvalLinea | null; volver: () => void }) {
  const esRec = !reciente || reciente.id === e.id, est = ESTADO[e.estado] ?? [e.estado, 'neutro', 'circle'], cl = e.clasificacion ? CLASIF[e.clasificacion] : null;
  return (
    <Tarjeta clase="gap-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 text-base font-semibold">{esRec ? 'Evaluación más reciente' : 'Evaluación elegida'}</h3>
        {!esRec && <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={volver}>Volver a la más reciente</Boton>}
      </div>
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2"><Codigo>{e.codigo || `#${e.id}`}</Codigo><Insignia tono={est[1]} icono={est[2]}>{est[0]}</Insignia>
          {cl && <Insignia tono={cl[1]} icono={cl[2]}>{cl[0]}</Insignia>}
          {e.doc_id && <Insignia icono="file-signature">Consentimiento firmado</Insignia>}</div>
        <p className="m-0 text-sm text-muted-foreground">{fecha(e.creado)} · {hace(e.creado)}</p>
      </div>
      <dl className="m-0 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Dato etiqueta="Vigencia"><Vigencia e={e} /></Dato>
        <Dato etiqueta="Médico que firma">{e.medico ? drTxt(e.medico, e.medico_sexo) : 'Médico del sistema'}</Dato>
        <Dato etiqueta="Empresa">{e.empresa ?? 'Particular'}</Dato>
        {e.aptitud && <Dato etiqueta="Aptitud"><span className="capitalize">{e.aptitud.replace(/_/g, ' ')}</span></Dato>}
      </dl>
      {e.conclusion && <div className="grid gap-1"><span className={DATO_T}>Conclusión</span><p className="m-0 text-sm break-words">{e.conclusion}</p></div>}
      <Bloque titulo={`Estudios · ${nf(e.archivos.length)}`} icono="folder-heart"
        extra={<BotonEnlace variante="soft" tamano="sm" icono="monitor" href={`${crm.ver(e.id)}#sec-estudios`}>{e.archivos.length ? 'Ver estudios' : 'Adjuntar estudios'}</BotonEnlace>}>
        {e.archivos.length ? <ul className={LISTA}>{e.archivos.slice(0, 6).map((a) => (
          <li key={a.id} className={FILA_SUAVE}><Icono n={ICO_EXT[a.ext] ?? 'file'} /><span className="min-w-0 flex-1 break-words">{a.nombre}</span>
            <small className="flex-none text-xs text-muted-foreground">{a.ext.toUpperCase()}{a.fecha ? ` · ${fecha(a.fecha)}` : ''}</small></li>))}
          {e.archivos.length > 6 && <li className="text-sm text-muted-foreground">+{nf(e.archivos.length - 6)} más</li>}</ul>
          : <p className={APOYO}>Sin análisis ni imágenes cargados.</p>}
      </Bloque>
      {e.notas.length > 0 && <Bloque titulo={`Notas de evolución · ${nf(e.notas.length)}`} icono="notebook-pen"
        extra={e.notas.length > 4 ? <BotonEnlace variante="ghost" tamano="sm" href={crm.notas(e.id)}>Ver las {nf(e.notas.length)}</BotonEnlace> : undefined}>
        <ul className={LISTA}>{e.notas.slice(0, 4).map((n) => <Nota key={n.id} n={n} />)}</ul>
      </Bloque>}
    </Tarjeta>
  );
}

/** Botones del pie del panel: abrir, editar, PDF, notas y consentimiento. */
export function Pie({ e, cons, crear }: { e: EvalLinea; cons: string | null; crear: boolean }) {
  const fin = e.estado === 'finalizado';
  return <>
    <BotonEnlace variante="primary" icono="eye" href={crm.ver(e.id)}>Abrir</BotonEnlace>
    {crear && seEdita(e.estado) && <BotonEnlace variante="ghost" icono="pencil" href={crm.editar(e.id)}>Editar</BotonEnlace>}
    {fin && <Boton variante="ghost" icono="file-text" onClick={(ev) => menuPdf(ev.currentTarget, e.id)}>PDF</Boton>}
    {fin && <BotonEnlace variante="ghost" icono="notebook-pen" href={crm.notas(e.id)}>{e.notas.length ? 'Notas' : 'Nota de evolución'}</BotonEnlace>}
    {fin && cons && <BotonEnlace variante="ghost" icono="clipboard-list" href={cons}>Consentimiento</BotonEnlace>}
  </>;
}
