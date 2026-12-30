import { CANALES_CITA, ROLES_INFO, type ResumenAgenda } from '@ecovita/shared';
import { ListaBarras, nf } from '@/kit';

/**
 * «Quién agendó» del Resumen (Carlos, 30-dic-2026): cuántas citas del período entraron por cada canal y, si quien mira
 * tiene «Ver estadísticas», cuántas creó cada persona del equipo (con su rol). Las de Eco cuentan para quien se lo pidió.
 */
const rolDe = (r: string) => ROLES_INFO[r]?.[0] ?? r.charAt(0).toUpperCase() + r.slice(1);

export function QuienAgendo({ q }: { q: ResumenAgenda['quien'] }) {
  return (
    <>
      <ListaBarras etiqueta="Citas por canal" vacio="Sin citas en este período." filas={q.canales.map((c) => ({
        clave: c.canal, etiqueta: CANALES_CITA[c.canal], n: c.n, texto: nf(c.n),
      }))} />
      {q.personas && (
        <>
          <h5 className="m-0 text-xs font-semibold text-muted-foreground">Por persona del equipo</h5>
          <ListaBarras etiqueta="Citas creadas por cada persona" vacio="Todavía no hay citas con su autor guardado en este período." filas={q.personas.map((p) => ({
            clave: p.id, n: p.n, texto: nf(p.n),
            etiqueta: <><span className="block truncate">{p.nombre}</span><small className="block truncate text-muted-foreground">{rolDe(p.rol)}</small></>,
            titulo: `${p.nombre} (${rolDe(p.rol)}): ${nf(p.n)} ${p.n === 1 ? 'cita' : 'citas'}`,
          }))} />
        </>
      )}
    </>
  );
}
