import type { ResumenVad } from '@ecovita/shared';
import { Cargando, CeldaResumen, Icono, ListaBarras, Resumen, type Cifra, nf } from '@/kit';
import { COLOR } from './clases';

/**
 * Pulso del catálogo en el panel «Resumen» (plantilla de página, Carlos 9-dic-2026): el reparto por tipo, los más
 * recetados en 90 días y la calidad de las fichas. Arriba de la página quedan solo las cifras clave.
 */
export function PulsoVad({ r }: { r: ResumenVad | null | undefined }) {
  if (!r) return <Resumen ocupado><Cargando /></Resumen>;
  const c = r.catalogo, a = Math.max(1, c.activos);
  const cal = [['Principio activo', c.c_pa], ['Dosis usual', c.c_dosis], ['Posología sugerida', c.c_poso], ['Contraindicaciones', c.c_contra]] as const;
  return (
    <Resumen>
      <CeldaResumen titulo="Más recetados · 90 días" ancha>
        <ListaBarras etiqueta="Medicamentos más recetados en 90 días" vacio="Todavía no se ha recetado nada en los últimos 90 días." filas={r.top.map((t) => ({ clave: t.n, etiqueta: t.n, n: t.c, texto: nf(t.c) }))} />
        {r.fuera_catalogo > 0 && <p className="m-0 text-xs text-muted-foreground">{nf(r.fuera_catalogo)} recetado{r.fuera_catalogo === 1 ? '' : 's'} a mano (fuera del catálogo) en 90 días.</p>}
      </CeldaResumen>
      <CeldaResumen titulo="Catálogo por tipo">
        <ListaBarras etiqueta="Medicamentos activos por tipo" vacio="" filas={[['receta', 'Con receta', c.receta, COLOR.info], ['libre', 'Venta libre', c.libre, COLOR.libre],
          ['ctrl', 'Controlados', c.controlados, COLOR.peligro], ['off', 'Desactivados', c.inactivos, COLOR.gris]].map(([k, l, n, col]) => ({ clave: String(k), etiqueta: String(l), n: Number(n), texto: nf(Number(n)), color: String(col) }))} />
      </CeldaResumen>
      <CeldaResumen titulo="Calidad de las fichas">
        <ListaBarras etiqueta="Fichas con cada dato" vacio="" completa filas={cal.map(([l, n]) => { const p = Math.round((n / a) * 100);
          return { clave: l, etiqueta: l, n: p, texto: `${p} %`, color: p >= 80 ? COLOR.ok : p >= 50 ? COLOR.aviso : COLOR.peligro }; })} />
        <p className="m-0 flex items-center gap-2 text-xs text-muted-foreground [&>svg]:size-4">{r.incompletos ? <><Icono n="clipboard-pen-line" /> {nf(r.incompletos)} ficha{r.incompletos === 1 ? '' : 's'} sin principio activo, dosis o posología</>
          : <><Icono n="circle-check" /> Todas las fichas tienen lo necesario para recetar</>}</p>
      </CeldaResumen>
    </Resumen>
  );
}

/** Cifras clave de la franja de arriba; las que filtran cambian de vista. */
export function cifrasVad(r: ResumenVad | null | undefined, vista: (v: string) => void): Cifra[] {
  const c = r?.catalogo, n = (x: number | undefined) => (x === undefined ? '—' : nf(x));
  return [
    { icono: 'pill', etiqueta: 'Activos', valor: n(c?.activos) },
    { icono: 'tags', etiqueta: 'Categorías', valor: n(c?.categorias) },
    { icono: 'shield-alert', etiqueta: 'Controlados', valor: n(c?.controlados), onClick: () => vista('controlados') },
    { icono: 'clipboard-pen-line', etiqueta: 'Fichas incompletas', valor: n(r?.incompletos), onClick: () => vista('incompletos') },
  ];
}
