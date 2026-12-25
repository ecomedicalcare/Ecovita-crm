import { NotaCampo } from '@/components/ecognia/Bloques';
import { cn } from '@/lib/utils';
import { MET } from './clases';
import { Icono, usePaleta } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveProduccion, produccion, type FiltroCierre } from '../api';
import { dinero } from '../util';

/**
 * ag-2d · §4.4 Producción por médico y estudio, dentro del recibo de cierre. Una sola fuente (Ventas y POS + lo cobrado en
 * la Agenda sin factura), por movimiento y con cada cobro repartido entre los estudios de su factura o cita: la suma es
 * todo lo cobrado del período, también lo que en el recibo va «solo en Ventas». Tocar un médico filtra el recibo por él.
 * Solo con «Ver facturas» (decisión 5 de Carlos).
 */
export function Produccion({ f, filtrar }: { f: FiltroCierre; filtrar: (medico: number) => void }) {
  const { series } = usePaleta();
  const k = claveProduccion(f), { datos: d } = useConsulta(k, () => produccion(k), { mantener: true });
  if (!d) return null;
  return (
    <section className={cn(MET.raiz, MET.produccion)} aria-label="Producción por médico">
      <h3 className={MET.produccionTitulo}><Icono n="stethoscope" /> Producción por médico <small>Ventas y Agenda · {dinero(d.total)}</small></h3>
      <div className={MET.barra} aria-hidden="true">
        {d.total ? d.medicos.map((m, i) => <i key={m.id ?? 0} style={{ flexGrow: Math.max(0, m.total), ['--c' as string]: series[i % series.length], ['--i' as string]: i }} />) : <i className="is-vacio" />}
      </div>
      <ul className={MET.leyenda}>
        {!d.medicos.length && <li className={MET.vacio}><Icono n="stethoscope" /> Nada cobrado en este período</li>}
        {d.medicos.map((m, i) => (
          <li key={m.id ?? 0}>
            <button type="button" style={{ ['--c' as string]: series[i % series.length] }} aria-pressed={!!m.id && f.medico === m.id} disabled={!m.id}
              title={m.id ? `Ver el recibo solo de ${m.nombre}` : 'Lo cobrado sin médico asignado'} onClick={() => m.id && filtrar(f.medico === m.id ? 0 : m.id)}>
              <i /><span>{m.nombre}</span><b>{dinero(m.total)}</b><em>{m.n} · {d.total ? Math.round((m.total * 100) / d.total) : 0}%</em>
            </button>
            <ul className={MET.partes} aria-label={`Estudios de ${m.nombre}`}>
              {m.estudios.map((e) => <li key={e.nombre} style={{ ['--w' as string]: m.total ? Math.max(0, e.total / m.total).toFixed(3) : 0 }}>
                <span><Icono n="clipboard-list" /> {e.nombre} <small>({e.n})</small></span><b>{dinero(e.total)}</b><i /></li>)}
            </ul>
          </li>
        ))}
      </ul>
      <NotaCampo>Cada cobro se reparte entre los estudios de su factura o cita. Lo anulado resta el día que se anuló.</NotaCampo>
    </section>
  );
}
