import { nombreQuincena, type ReciboDetalle } from '@ecovita/shared';
import { Icono, Panel, Vacio, money } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveRecibo, recibo } from '../api';
import { APOYO, TITULO } from '../clases';

/**
 * Recibo de un empleado en una quincena (nom-3): cada línea con su explicación y de dónde salió (la novedad o la cuota del
 * préstamo). Es la vista previa del volante de nom-4. Abajo, lo que le cuesta a la clínica.
 */
export function PanelRecibo({ id, onCerrar }: { id: number | null; onCerrar: () => void }) {
  const { datos: d, error } = useConsulta(claveRecibo(id ?? 0), () => recibo(id ?? 0), { activa: !!id });
  const listo = d && d.recibo.id === id;
  return (
    <Panel abierto={!!id} onCerrar={onCerrar} ancho antetitulo={listo ? nombreQuincena(d.recibo.quincena) : 'Recibo'} iconoAntetitulo="receipt-text"
      nombre={listo ? d.recibo.nombre : 'Cargando…'}>
      {error && !listo ? <Vacio error icono="circle-x" titulo="No se pudo abrir el recibo" detalle={String(error)} />
        : !listo ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : <Detalle d={d} />}
    </Panel>
  );
}

function Lineas({ d, tipo }: { d: ReciboDetalle; tipo: 'ingreso' | 'descuento' }) {
  const ls = d.lineas.filter((l) => l.tipo === tipo);
  if (!ls.length) return <p className={APOYO}>Ninguno.</p>;
  return (
    <ul className="m-0 flex list-none flex-col gap-4 p-0 text-sm">
      {ls.map((l, i) => (
        <li key={i} className="flex min-w-0 flex-col gap-2">
          <span className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-2"><b className="min-w-0">{l.nombre}</b>
            <b className="tabular-nums">{tipo === 'descuento' ? '−' : ''}{money(l.monto)}</b></span>
          <small className="text-muted-foreground">{l.explica}{l.origen && (l.origen.tipo === 'cuota' ? ` Préstamo #${l.origen.id}.` : ` Novedad #${l.origen.id}.`)}</small>
        </li>))}
    </ul>
  );
}

function Detalle({ d }: { d: ReciboDetalle }) {
  const r = d.recibo;
  return (
    <div className="flex flex-col gap-6">
      <dl className="m-0 grid grid-cols-1 gap-4 xs:grid-cols-2 sm:grid-cols-4">
        {[['Salario mensual', r.salarioMensual], ['Bruto', r.bruto], ['Descuentos', r.bruto - r.neto], ['Neto', r.neto]].map(([k, v]) => (
          <div key={k} className="flex min-w-0 flex-col gap-2"><dt className={TITULO}>{k}</dt><dd className="m-0 whitespace-nowrap text-base font-bold tabular-nums sm:text-lg">{money(Number(v))}</dd></div>))}
      </dl>
      {r.avisos.map((a) => <p key={a.clave} className={`ck-tag ${a.bloquea ? 'ck-tag--danger' : 'ck-tag--warn'} m-0 self-start whitespace-normal`}>{a.texto}</p>)}
      <section className="flex flex-col gap-2"><h3 className={TITULO}><Icono n="plus" /> Ingresos</h3><Lineas d={d} tipo="ingreso" /></section>
      <section className="flex flex-col gap-2"><h3 className={TITULO}><Icono n="minus" /> Descuentos</h3><Lineas d={d} tipo="descuento" /></section>
      <section className="flex flex-col gap-2"><h3 className={TITULO}><Icono n="building-2" /> Costo de la clínica</h3>
        <p className={APOYO}>AFP {money(r.afpEmpleador)} · SFS {money(r.sfsEmpleador)} · SRL {money(r.srl)} · INFOTEP {money(r.infotep)} · total <b>{money(r.costo)}</b>.
          Cotizable {money(r.cotizable)}; gravable {money(r.gravable)}.</p></section>
    </div>
  );
}
