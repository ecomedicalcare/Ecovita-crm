import { useMemo, useState } from 'react';
import {
  MODELOS_HONORARIO, NOMBRE_MODELO, quincenaAnterior, reglaDePrueba, simularHonorarios,
  type DatosHonorarios, type ModeloHonorario, type PruebaHonorario,
} from '@ecovita/shared';
import { Apilado, Boton, Campo, CampoControl, Celda, money, nf, Tabla, TarjetasCifra, toast, type Cifra, Vacio } from '@/kit';
import { useConsulta } from '@/lib/consulta';

import { APOYO, CAMPOS, TITULO } from '../clases';
import { Bloque } from '../ponche/Horarios';
import { fechaCorta } from './ReglasTabla';
import { claveSimular, exportarSimulacion, simular } from './api';

/**
 * Honorarios › Simulador (hon-1b, H10): un médico y un período ya pasado (por defecto, la quincena anterior). Muestra,
 * estudio por estudio, cuánto cobraría con sus reglas de hoy y con una regla de prueba, con el total y la diferencia. No
 * guarda nada: sirve para negociar un acuerdo antes de firmarlo. El cálculo es el de shared (el mismo de la exportación).
 */
type Alcance = 'todo' | 'familia' | 'servicio';
const PRUEBA = { alcance: 'todo' as Alcance, categoria_id: '', item_id: '', modelo: 'porcentaje' as ModeloHonorario, porcentaje: '', fijo: '' };
const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')));
const COLS = 'minmax(6rem, .7fr) minmax(12rem, 1.8fr) minmax(7rem, .8fr) minmax(10rem, 1.3fr) minmax(10rem, 1.3fr) minmax(7rem, .8fr)';

export function Simulador({ d }: { d: DatosHonorarios }) {
  const cobran = d.medicos.filter((m) => m.estado !== 'no_cobra');
  const [medico, setMedico] = useState(cobran[0]?.medico_id ?? d.medicos[0]?.medico_id ?? 0);
  const [per, setPer] = useState(() => quincenaAnterior(d.hoy));
  const [p, setP] = useState(PRUEBA);
  const clave = claveSimular(medico, per.desde, per.hasta);
  const { datos: s, error } = useConsulta(clave, () => simular(clave), { activa: medico > 0 && !!per.desde && !!per.hasta });
  const hayPrueba = p.porcentaje.trim() !== '' || p.fijo.trim() !== '';
  const prueba: PruebaHonorario | null = hayPrueba
    ? { alcance: p.alcance, categoria_id: num(p.categoria_id), item_id: num(p.item_id), modelo: p.modelo, porcentaje: num(p.porcentaje), fijo: num(p.fijo) } : null;
  const { regla, error: errPrueba } = useMemo(() => (prueba ? reglaDePrueba(prueba, medico, d.hoy) : { regla: null, error: null }),
    [JSON.stringify(prueba), medico, d.hoy]); // eslint-disable-line react-hooks/exhaustive-deps
  const r = useMemo(() => (s ? simularHonorarios(s, regla) : null), [s, regla]);
  const t = (k: keyof typeof PRUEBA) => (e: { target: { value: string } }) => setP({ ...p, [k]: e.target.value });
  const exportar = () => void exportarSimulacion(medico, per.desde, per.hasta, regla ? prueba : null).catch((e: Error) => toast('error', e.message));

  if (!d.medicos.length) return <Vacio icono="stethoscope" titulo="No hay médicos activos" detalle="Se agregan en Configuraciones › Médicos y especialidades." />;
  const dif = r?.diferencia ?? null;
  const cifras: Cifra[] = r ? [
    { icono: 'list-checks', etiqueta: 'Estudios cobrados', valor: nf(r.estudios), nota: `Base sin ITBIS: ${money(r.base)}` },
    { icono: 'percent', etiqueta: 'Con sus reglas de hoy', valor: money(r.actual), nota: s?.cobra ? undefined : 'No cobra honorarios' },
    { icono: 'flask-conical', etiqueta: 'Con la regla de prueba', valor: r.prueba == null ? '—' : money(r.prueba), nota: r.prueba == null ? 'Escribe una regla de prueba' : undefined },
    { icono: 'scale', etiqueta: 'Diferencia', valor: dif == null ? '—' : `${dif > 0 ? '+' : ''}${money(dif)}`, alerta: dif != null && dif > 0,
      cambio: dif == null || dif === 0 ? undefined : { texto: dif > 0 ? 'La clínica paga más' : 'La clínica paga menos', tono: dif > 0 ? 'baja' : 'sube' } },
  ] : [];
  return (
    <Apilado>
      <section className="ck-card flex min-w-0 flex-col gap-6 p-6 max-sm:p-4" aria-labelledby="sim-titulo">
        <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-2"><h2 id="sim-titulo" className={TITULO}>Qué simular</h2>
          <p className={APOYO}>No guarda nada. Usa lo cobrado sin ITBIS en el período (lo del paciente y lo que ya pagó la ARS, menos
            la glosa y los insumos), con las reglas y el acuerdo de hoy, y todo como «lo realiza». El mínimo del mes entra al liquidar (hon-3).</p></div>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Médico"><select className="ck-select w-full" value={medico} onChange={(e) => setMedico(Number(e.target.value))}>
            {d.medicos.map((m) => <option key={m.medico_id} value={m.medico_id}>{m.nombre}{m.estado === 'no_cobra' ? ' (no cobra)' : ''}</option>)}</select></CampoControl>
          <CampoControl etiqueta="Desde"><input type="date" className="ck-input" value={per.desde} max={d.hoy} onChange={(e) => setPer({ ...per, desde: e.target.value })} /></CampoControl>
          <CampoControl etiqueta="Hasta" ayuda="Un período ya pasado, de hasta 3 meses"><input type="date" className="ck-input" value={per.hasta} max={d.hoy}
            onChange={(e) => setPer({ ...per, hasta: e.target.value })} /></CampoControl>
        </div>
        </div>
        <div className="flex flex-col gap-2">
        <h3 className={TITULO}>Regla de prueba</h3>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Se aplica a"><select className="ck-select w-full" value={p.alcance} onChange={t('alcance')}>
            <option value="todo">Todos los servicios</option><option value="familia">Una familia</option><option value="servicio">Un servicio</option></select></CampoControl>
          {p.alcance === 'familia' && <CampoControl etiqueta="Familia"><select className="ck-select w-full" value={p.categoria_id} onChange={t('categoria_id')}>
            <option value="">Elige la familia</option>{d.familias.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></CampoControl>}
          {p.alcance === 'servicio' && <CampoControl etiqueta="Servicio"><select className="ck-select w-full" value={p.item_id} onChange={t('item_id')}>
            <option value="">Elige el servicio</option>{d.servicios.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></CampoControl>}
          <CampoControl etiqueta="Cómo se calcula"><select className="ck-select w-full" value={p.modelo} onChange={t('modelo')}>
            {MODELOS_HONORARIO.map((m) => <option key={m} value={m}>{NOMBRE_MODELO[m]}</option>)}</select></CampoControl>
          {p.modelo !== 'fijo' && <CampoControl etiqueta="Porcentaje"><Campo claseEntrada="tabular-nums" inputMode="decimal" value={p.porcentaje} onChange={t('porcentaje')} placeholder="45" /></CampoControl>}
          {p.modelo !== 'porcentaje' && <CampoControl etiqueta="Monto fijo por estudio (RD$)"><Campo claseEntrada="tabular-nums" inputMode="decimal" value={p.fijo} onChange={t('fijo')} placeholder="300" /></CampoControl>}
        </div>
        {errPrueba && <p className="ck-tag ck-tag--warn m-0 self-start whitespace-normal" role="status">{errPrueba}</p>}
        </div>
      </section>
      {error && !s ? <Vacio error icono="triangle-alert" titulo="No se pudo simular" detalle={String(error)} />
        : !r ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : <>
          <TarjetasCifra cifras={cifras} etiqueta="Totales de la simulación" />
          <Bloque titulo={`${s!.nombre} · del ${fechaCorta(per.desde)} al ${fechaCorta(per.hasta)}`} icono="calculator"
            accion={<Boton tamano="sm" icono="file-spreadsheet" onClick={exportar} disabled={!r.filas.length}>Exportar a Excel</Boton>}>
            {r.filas.length ? <Tabla etiqueta="Estudios simulados" cols={COLS} acciones={false}
              cabeceras={['Fecha', 'Servicio', { texto: 'Base', num: true }, { texto: 'Regla actual', num: true }, { texto: 'Regla de prueba', num: true }, { texto: 'Diferencia', num: true }]}>
              {r.filas.map((f) => {
                const x = f.prueba == null ? null : Math.round((f.prueba - f.actual) * 100) / 100;
                return <div key={f.id} role="row" className="ck-fila">
                  <Celda etiqueta="Fecha"><span className="tabular-nums">{fechaCorta(f.fecha)}</span></Celda>
                  <div className="ck-fila__main ck-fila__t" role="cell"><b>{f.servicio}</b>{f.base < 0 && <small className="block text-muted-foreground">Anulación</small>}</div>
                  <Celda etiqueta="Base" num><span className="tabular-nums">{money(f.base)}</span></Celda>
                  <Celda etiqueta="Regla actual" num><span className="tabular-nums">{money(f.actual)}</span><small className="block text-muted-foreground">{f.motivo}</small></Celda>
                  <Celda etiqueta="Regla de prueba" num>{f.prueba == null ? '—' : <><span className="tabular-nums">{money(f.prueba)}</span>
                    <small className="block text-muted-foreground">{f.motivo_prueba}</small></>}</Celda>
                  <Celda etiqueta="Diferencia" num><span className="tabular-nums">{x == null ? '—' : `${x > 0 ? '+' : ''}${money(x)}`}</span></Celda>
                </div>;
              })}
            </Tabla> : <Vacio icono="calendar-search" titulo="Sin cobros en el período" detalle="Prueba con otras fechas o con otro médico." />}
          </Bloque>
        </>}
    </Apilado>
  );
}
