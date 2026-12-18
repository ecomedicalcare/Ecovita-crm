import { useState } from 'react';
import { antiguedad, salarioSchema, salarioVigente, textoAntiguedad, type FichaEmpleado } from '@ecovita/shared';
import { Boton, Celda, Tabla, Icono, money, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { cambiarSalario, claveRegaliaEstimada, regaliaEstimada } from '../api';
import { APOYO, CAMPOS, TITULO } from '../clases';
import { hoyRD } from '../novedades/comun';
import { dia } from '../textos';
import { Campo } from './FormDatos';

/**
 * Salario con historial (nom-1, «Cambio de salario»): el vigente hoy, la antigüedad y cada cambio con su fecha, motivo y
 * quién lo registró. Nada se pisa: un cambio es una fila nueva que rige desde su fecha (los períodos pasados no cambian).
 * nom-7 (D1): la regalía estimada del año en curso, con lo devengado y lo que falta estimado con el salario.
 */
export function Salarios({ f, editar }: { f: FichaEmpleado; editar: boolean }) {
  const hoy = hoyRD();
  const [n, setN] = useState({ monto: '', vigente_desde: hoy, motivo: '' });
  const [ocupado, setOcupado] = useState(false);
  const [err, setErr] = useState<'monto' | 'motivo' | null>(null);
  const vigente = salarioVigente(f.salarios, hoy);
  const ant = textoAntiguedad(antiguedad(f.datos.ingreso, f.datos.salida ?? hoy));
  const { datos: reg } = useConsulta(claveRegaliaEstimada(f.datos.id), () => regaliaEstimada(f.datos.id));
  const guardar = async () => {
    // CON-009: la misma regla que la API (salario mayor que cero y motivo)
    const v = salarioSchema.safeParse({ empleado_id: f.datos.id, monto: n.monto === '' ? undefined : Number(n.monto), vigente_desde: n.vigente_desde, motivo: n.motivo });
    const campo = v.success ? null : v.error.issues[0]?.path[0];
    setErr(campo === 'motivo' ? 'motivo' : v.success ? null : 'monto');
    if (!v.success) return;
    setOcupado(true);
    try {
      toast('ok', (await cambiarSalario(v.data)).mensaje);
      setN({ monto: '', vigente_desde: hoy, motivo: '' });
    } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <div className="ck-apilado">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-2"><span className={TITULO}>Salario mensual vigente</span>
          <b className="text-2xl tabular-nums">{vigente === null ? 'Sin salario' : money(vigente)}</b></div>
        <div className="flex flex-col gap-2"><span className={TITULO}>Antigüedad</span>
          <b className="text-2xl">{ant}</b><small className={APOYO}>Desde el {dia(f.datos.ingreso)}</small></div>
        <div className="flex flex-col gap-2"><span className={TITULO}>Regalía estimada {hoy.slice(0, 4)}</span>
          <b className="text-2xl tabular-nums">{reg ? money(reg.monto) : f.datos.salida ? 'En la liquidación' : 'Sin calcular'}</b>
          {reg && <small className={APOYO}>Base {money(reg.base)} ÷ 12{reg.topado ? ' (con tope)' : ''}</small>}</div>
      </div>
      {editar && f.datos.estado === 'activo' && (
        <form className="ck-apilado" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
          <h3 className={TITULO}><Icono n="trending-up" /> Registrar un cambio</h3>
          <div className={CAMPOS}>
            <Campo etiqueta="Nuevo salario mensual *"><input className="ck-input tabular-nums" type="number" min={0} step="0.01" required value={n.monto}
              aria-invalid={err === 'monto' || undefined} onChange={(e) => setN({ ...n, monto: e.target.value })} /></Campo>
            <Campo etiqueta="Rige desde *"><input className="ck-input" type="date" required value={n.vigente_desde} onChange={(e) => setN({ ...n, vigente_desde: e.target.value })} /></Campo>
            <Campo etiqueta="Motivo *" ancho><input className="ck-input" maxLength={200} required placeholder="Aumento anual, ascenso, ajuste al mínimo…" value={n.motivo}
              aria-invalid={err === 'motivo' || undefined} onChange={(e) => setN({ ...n, motivo: e.target.value })} /></Campo>
          </div>
          {err && <p className="ck-tag ck-tag--danger m-0 self-start" role="alert">{err === 'monto' ? 'Escribe el nuevo salario mensual.' : 'Escribe el motivo del cambio (al menos 3 letras).'}</p>}
          <Boton type="submit" variante="primary" icono="save" className="self-start" ocupado={ocupado}>Registrar salario</Boton>
        </form>
      )}
      {f.salarios.length ? (
        <Tabla etiqueta="Historial de salario" cols="minmax(8rem, 1fr) minmax(8rem, 1fr) minmax(12rem, 2fr) minmax(8rem, 1fr)" cabeceras={['Desde', { texto: 'Salario', num: true }, 'Motivo', 'Registró']} acciones={false}>
          {f.salarios.map((s) => (
            <div key={s.id} role="row" className="ck-fila">
              <div className="ck-fila__main ck-fila__t" role="cell"><b className="tabular-nums">{dia(s.vigenteDesde)}</b></div>
              <Celda etiqueta="Salario" num><span className="tabular-nums">{money(s.monto)}</span></Celda>
              <Celda etiqueta="Motivo">{s.motivo || 'Sin motivo'}</Celda>
              <Celda etiqueta="Registró">{s.por || 'Sistema'}</Celda>
            </div>))}
        </Tabla>
      ) : <p className={APOYO}>Aún no tiene salario registrado.</p>}
    </div>
  );
}
