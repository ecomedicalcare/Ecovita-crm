/** Número de la sección del informe (1 a 5) en un círculo del acento, antes del título. */
export function Numero({ n }: { n: number }) {
  return <span className="inline-grid size-7 flex-none place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground" aria-hidden="true">{n}</span>;
}
