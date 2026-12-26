import type { DatosRs } from '@ecovita/shared';
import { Boton, Icono, ListaBarras, Tarjeta } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { APOYO, CAJA, CAJA_T, REJILLA } from './clases';
import { contador } from './cuenta';

/**
 * Recomendaciones automáticas, enfermedades detectadas (antecedentes y diagnósticos CIE-10 con su capítulo) y
 * medicamentos más usados (aproximado: texto libre). Barras de la pieza del kit con su número y porcentaje escritos.
 */
const SUB = 'm-0 mt-1 text-2xs font-extrabold tracking-wider text-muted-foreground uppercase';

/** `recomendaciones`: las editadas por el médico (M5), si las hay; si no, las automáticas. */
export function ResumenRs({ d, recomendaciones, editar }: { d: DatosRs; recomendaciones?: string[]; editar?: () => void }) {
  const c = contador(d), recs = recomendaciones ?? d.recomendaciones;
  const pct = (n: number, p?: number) => (p != null && !c.oculto(n) ? <small className="w-10 text-right text-muted-foreground tabular-nums">{p}%</small> : undefined);
  return (
    <div className={REJILLA}>
      <Tarjeta clase={CAJA} aria-labelledby="rsRecT">
        <h3 className={CAJA_T} id="rsRecT"><Icono n="lightbulb" /> Recomendaciones automáticas</h3>
        <ul className="m-0 grid list-none gap-2 p-0">{recs.map((r, i) => <li key={i} className="flex gap-2 text-sm leading-relaxed [&>svg]:mt-1 [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-muted-foreground"><Icono n="sparkles" /><span>{r}</span></li>)}</ul>
        <p className={APOYO}><Icono n="info" /> {recomendaciones ? 'Editadas por el médico para este reporte.' : 'Se generan según la prevalencia del filtro actual. Revísalas con criterio clínico antes de comunicarlas a la empresa.'}</p>
        {editar && <Boton variante="ghost" tamano="sm" icono="pencil" className="self-start" onClick={editar}>Editar recomendaciones</Boton>}
      </Tarjeta>
      <Tarjeta clase={CAJA} aria-labelledby="rsEnfT">
        <h3 className={CAJA_T} id="rsEnfT"><Icono n="activity" /> Enfermedades detectadas</h3>
        {!d.enfermedades.length && !d.cie10.length ? <p className={APOYO}>Sin antecedentes ni diagnósticos en este filtro.</p> : <>
          {d.enfermedades.length > 0 && <><p className={SUB}>Antecedentes</p>
            <ListaBarras completa etiqueta="Antecedentes" vacio="" filas={d.enfermedades.map((e) => ({ clave: e.nombre, etiqueta: e.nombre, n: e.cantidad, texto: c.txt(e.cantidad), extra: pct(e.cantidad, e.pct) }))} /></>}
          {d.cie10.length > 0 && <><p className={SUB}>Diagnósticos CIE-10 (10 más frecuentes)</p>
            <ListaBarras completa etiqueta="Diagnósticos CIE-10" vacio="" filas={d.cie10.map((e) => ({ clave: `${e.codigo}${e.nombre}`, n: e.cantidad, texto: c.txt(e.cantidad), extra: pct(e.cantidad, e.pct),
              etiqueta: <>{e.codigo ? `${e.codigo} · ` : ''}{e.nombre}{e.capitulo && <small className="block text-2xs text-muted-foreground">{e.capitulo}</small>}</> }))} />
            {d.capitulos.length > 1 && <p className="m-0 flex flex-wrap gap-1">{d.capitulos.map((cp) => <Chip key={cp.capitulo}>{cp.capitulo} <b className="tabular-nums">{c.txt(cp.cantidad)}</b></Chip>)}</p>}</>}
        </>}
      </Tarjeta>
      <Tarjeta clase={CAJA} aria-labelledby="rsMedT">
        <h3 className={CAJA_T} id="rsMedT"><Icono n="pill" /> Medicamentos más usados <small className="font-semibold tracking-normal normal-case">(aproximado, texto libre)</small></h3>
        <ListaBarras completa etiqueta="Medicamentos" vacio="Sin medicamentos registrados en este filtro."
          filas={d.medicamentos.map((m) => ({ clave: m.nombre, etiqueta: m.nombre, n: m.cantidad, texto: c.txt(m.cantidad) }))} />
      </Tarjeta>
    </div>
  );
}
