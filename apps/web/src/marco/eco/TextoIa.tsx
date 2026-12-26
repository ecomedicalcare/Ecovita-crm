import { useMemo, type ReactNode } from 'react';
import { bloquesDe, type BloqueEco, type TrozoEco } from '@ecovita/shared';

/** eco-7b · Lo que escribe la IA: títulos, listas, tablas, negrita y enlaces. Los mismos bloques salen en el PDF; nunca es HTML. */
export function Trozos({ de }: { de: TrozoEco[] }) {
  return <>{de.map((x, i): ReactNode => (x.url ? <a key={i} href={x.url} target="_blank" rel="noopener noreferrer" className="font-medium text-menta underline underline-offset-2">{x.t}</a>
    : x.b ? <b key={i} className="font-semibold">{x.t}</b> : x.i ? <em key={i}>{x.t}</em> : x.codigo ? <code key={i} className="rounded-sm bg-muted px-1 font-mono text-xs">{x.t}</code> : x.t))}</>;
}

const SANGRIA = ['', 'ml-6', 'ml-12'] as const;
function Lista({ b }: { b: Extract<BloqueEco, { tipo: 'lista' }> }) {
  let n = b.desde - 1;
  const T = b.orden ? 'ol' : 'ul';
  return (
    <T className="m-0 flex list-none flex-col gap-2 p-0">
      {b.items.map((it, i) => (
        <li key={i} className={`flex items-start gap-2 ${SANGRIA[it.nivel]}`}>
          <span aria-hidden={!b.orden} className={`${b.orden ? 'min-w-6' : 'min-w-4'} flex-none text-muted-foreground tabular-nums`}>{b.orden && !it.nivel ? `${++n}.` : '•'}</span>
          <span className="min-w-0"><Trozos de={it.trozos} /></span>
        </li>
      ))}
    </T>
  );
}

function Pieza({ b }: { b: BloqueEco }) {
  if (b.tipo === 'titulo') return <p role="heading" aria-level={b.nivel + 3} className={`mx-0 mt-0 -mb-2 font-semibold not-first:mt-2 ${b.nivel === 1 ? 'text-lg' : b.nivel === 2 ? 'text-base' : 'text-sm'}`}><Trozos de={b.trozos} /></p>;
  if (b.tipo === 'lista') return <Lista b={b} />;
  if (b.tipo === 'raya') return <hr className="m-0 w-full border-0 border-t border-border" />;
  if (b.tipo === 'codigo') return <pre className="m-0 overflow-x-auto rounded-md bg-muted p-4 font-mono text-xs">{b.texto}</pre>;
  if (b.tipo === 'cita') return <blockquote className="m-0 border-0 border-l-2 border-menta pl-4 whitespace-pre-line text-muted-foreground"><Trozos de={b.trozos} /></blockquote>;
  if (b.tipo === 'tabla') return (
    <div tabIndex={0} role="group" aria-label="Tabla" className="overflow-x-auto rounded-md border border-border focus-visible:outline-2 focus-visible:outline-ring">
      <table className="w-full border-collapse text-left text-sm">
        <thead><tr className="bg-muted">{b.cabeza.map((c, i) => <th key={i} scope="col" className="px-4 py-2 font-semibold"><Trozos de={c} /></th>)}</tr></thead>
        <tbody>{b.filas.map((f, i) => <tr key={i} className="border-0 border-t border-border">{f.map((c, j) => <td key={j} className="px-4 py-2 align-top"><Trozos de={c} /></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
  return <p className="m-0 whitespace-pre-line"><Trozos de={b.trozos} /></p>;
}

export function TextoIa({ t }: { t: string }) {
  const bloques = useMemo(() => bloquesDe(t), [t]);
  return <div className="flex min-w-0 flex-col gap-4 leading-6">{bloques.map((b, i) => <Pieza key={i} b={b} />)}</div>;
}
