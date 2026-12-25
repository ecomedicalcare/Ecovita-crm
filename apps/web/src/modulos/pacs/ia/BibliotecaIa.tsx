import { useMemo, useState } from 'react';
import { buscarBiblioteca, type GuiaIa } from '@ecovita/shared';
import { Campo, Icono } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * ia-inf-3 · «Biblioteca»: las guías que la IA consulta antes de responder (resúmenes de TI-RADS, BI-RADS, O-RADS,
 * LI-RADS, SRU, SVS/AVF, KDOQI, Fleischner y Bosniak) más las plantillas y frases propias. La IA cita la que usa.
 */
interface P { guias: GuiaIa[]; plantillas: number; frases: number }

export function BibliotecaIa({ guias, plantillas, frases }: P) {
  const [q, setQ] = useState('');
  const lista = useMemo(() => { if (!q.trim()) return guias; const ids = new Set(buscarBiblioteca(q, null, 20).map((g) => g.id)); return guias.filter((g) => ids.has(g.id) || g.titulo.toLowerCase().includes(q.toLowerCase())); }, [q, guias]);
  return (
    <div className="grid gap-4">
      <p className="m-0 flex items-start gap-2 text-xs text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-3.5 [&>svg]:flex-none"><Icono n="info" />
        <span>Antes de responder, la IA busca aquí lo que se parece al estudio y cita la fuente que usa. También consulta las {plantillas} plantillas y {frases} frases de la clínica. Son resúmenes: ante la duda, la guía completa manda.</span></p>
      <Campo etiqueta="Buscar en la biblioteca" type="search" value={q} placeholder="Ej.: tiroides, carótida, quiste renal" onChange={(e) => setQ(e.target.value)} />
      {lista.length ? lista.map((g) => (
        <section key={g.id} className="grid gap-2 rounded-lg border border-border bg-muted p-4">
          <header className="flex flex-wrap items-center gap-2"><h3 className="m-0 mr-auto text-sm font-bold">{g.titulo}</h3>{g.modalidades.map((m) => <Insignia key={m} tono="neutro">{m}</Insignia>)}</header>
          <p className="m-0 text-sm leading-relaxed">{g.texto}</p>
          <small className="flex items-center gap-2 text-xs text-muted-foreground [&>svg]:size-3.5"><Icono n="book-open" />{g.fuente}</small>
        </section>
      )) : <p className="m-0 text-sm text-muted-foreground">Nada coincide con «{q}».</p>}
    </div>
  );
}
