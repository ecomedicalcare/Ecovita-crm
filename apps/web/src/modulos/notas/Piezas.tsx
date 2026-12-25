import { edadMenor, type EstadoNota, type EvolNota, type NotaFila } from '@ecovita/shared';
import { Icono, fecha } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { TEXTO } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { ESTADO, EVOL, signosFila, type SignoLeido } from './util';

/** Piezas que comparten la lista, el historial, la vista rápida y la lectura de una nota. */
export const InsigniaEstado = ({ e }: { e: EstadoNota }) => <Insignia tono={ESTADO[e][1]} icono={ESTADO[e][2]}>{ESTADO[e][0]}</Insignia>;
export const InsigniaEvol = ({ e }: { e: EvolNota | null }) => (e ? <Insignia tono={EVOL[e][1]} icono={EVOL[e][2]}><span className="sr-only">Evolución: </span>{EVOL[e][0]}</Insignia> : null);

/** «21 dic 2026 a las 14:35». */
export const fechaHoraNota = (f: string) => { const [d, h] = f.split(' '); return `${fecha(d!)}${h ? ` a las ${h}` : ''}`; };

/** Signos de la fila: lo normal en gris y lo que está fuera de rango con su color y su lectura. */
export function SignosFila({ v }: { v: NotaFila['vitales'] }) {
  const s = signosFila(v);
  if (!s.length) return <span className="text-muted-foreground">Sin TA, FC, SpO₂ ni T</span>;
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums @4xl/ckfilas:gap-x-2">
      {s.map(([k, val, tono, lectura]) => <span key={k} className="whitespace-nowrap" title={lectura || undefined}>
        <span className="text-muted-foreground">{k}</span> <b className={cn('font-semibold', tono === 'ok' ? 'text-foreground' : TEXTO[tono])}>{val}</b>
        {tono !== 'ok' && lectura && <span className="sr-only">, {lectura}</span>}</span>)}
    </span>
  );
}

/** Signos vitales de una nota para leerlos: cifra, unidad y lo que significa. */
export function CifrasVitales({ signos, edad }: { signos: SignoLeido[]; edad: string }) {
  return (<>
    {edadMenor(edad) && <Aviso tono="aviso">Paciente de {edad}: las lecturas usan rangos de adulto y no aplican a su edad.</Aviso>}
    <dl className="m-0 grid min-w-0 grid-cols-1 gap-2 @3xs:grid-cols-2 @xl:grid-cols-3 @3xl:grid-cols-4">
      {signos.map((s) => <div key={s.clave} className="flex min-w-0 flex-col gap-1 rounded-md bg-muted p-2">
        <dt className="text-xs text-muted-foreground">{s.etiqueta}</dt>
        <dd className="m-0 text-base font-semibold tabular-nums">{s.valor} <span className="text-xs font-normal text-muted-foreground">{s.unidad}</span></dd>
        {s.texto && <dd className={cn('m-0 text-xs font-medium', TEXTO[s.tono])}>{s.texto}</dd>}
      </div>)}
    </dl></>
  );
}

/** Texto de una sección SOAP. El HTML viene saneado por la API (lista blanca), por eso se puede pintar. */
export const TextoSoap = ({ html }: { html: string }) => (html
  ? <div className="html-informe max-w-prose" dangerouslySetInnerHTML={{ __html: html }} />
  : <p className="m-0 text-sm text-muted-foreground">Sin contenido.</p>);

/** Correcciones agregadas después de firmar. */
export function Adendas({ lista }: { lista: { id: number; texto: string; motivo: string; fecha: string; autor: string }[] }) {
  return (
    <ol className="m-0 grid min-w-0 list-none grid-cols-1 gap-2 p-0">
      {lista.map((a) => <li key={a.id} className="grid min-w-0 gap-1 rounded-md bg-muted p-4 text-sm">
        <span className="text-xs text-muted-foreground">{fechaHoraNota(a.fecha)} · {a.autor}</span>
        <p className="m-0 break-words whitespace-pre-line">{a.texto}</p>
        <span className="text-xs text-muted-foreground">Motivo: {a.motivo}</span>
      </li>)}
    </ol>
  );
}

/** Por qué se anuló, siempre arriba de la nota. */
export const Anulada = ({ motivo }: { motivo: string }) => (
  <p role="status" className="m-0 flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/10 p-4 text-sm [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-destructive-texto">
    <Icono n="ban" /><span className="min-w-0 break-words"><b>Nota anulada.</b> Motivo: {motivo || 'no indicado'}</span></p>
);
