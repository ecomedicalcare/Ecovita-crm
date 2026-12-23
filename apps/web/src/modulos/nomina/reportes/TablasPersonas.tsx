import type { FilaVacaciones, FilaVencimiento, ReporteProvisiones } from '@ecovita/shared';
import { BotonIcono, Celda, CeldaAcciones, money, nf, Tabla, Vacio } from '@/kit';
import { APOYO } from '../clases';
import { dia } from '../textos';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * nom-9 · Reportes por persona (D4, D5, D6): provisiones al corte (solo reporte, sin asiento), vacaciones por tomar y
 * vencimientos de la formación. Quien solo ve Nómina recibe los totales de las provisiones, sin nombres.
 */
type Abrir = ((id: number) => void) | undefined;
const COLS_P = 'minmax(13rem, 1.6fr) minmax(8rem, .9fr) minmax(8rem, .9fr) minmax(8rem, .9fr) minmax(8rem, .9fr) 5.5rem';
const COLS_V = 'minmax(13rem, 1.6fr) minmax(5rem, .5fr) minmax(5rem, .5fr) minmax(6rem, .6fr) minmax(5rem, .5fr) 5.5rem';
const COLS_X = 'minmax(13rem, 1.6fr) minmax(12rem, 1.4fr) minmax(7rem, .7fr) minmax(8rem, .8fr) 5.5rem';
const ficha = (abrir: Abrir, id: number, nombre: string) => (
  <CeldaAcciones>{abrir && <BotonIcono icono="id-card" etiqueta={`Abrir la ficha de ${nombre}`} onClick={() => abrir(id)} />}</CeldaAcciones>);

export function TablaProvisiones({ p, abrir }: { p: ReporteProvisiones; abrir: Abrir }) {
  const t = p.total;
  return (
    <>
      <div className="flex flex-col gap-2 p-4">
        <p className={APOYO}>Al {dia(p.corte)}, la clínica ya debe {money(t.regalia + t.vacaciones)}: regalía acumulada {money(t.regalia)} y {nf(t.vacDias)} día(s) de
          vacaciones ganadas ({money(t.vacaciones)}). Solo es un reporte: el gasto se registra al aprobar cada corrida (D4).</p>
        <p className={APOYO}>Referencia, si se desahuciara hoy a todos: preaviso {money(t.preaviso)} y cesantía {money(t.cesantia)}, con el salario vigente.</p>
      </div>
      {p.filas.length > 0 && (
        <Tabla etiqueta="Provisiones por empleado" cols={COLS_P} cabeceras={['Empleado', { texto: 'Regalía', num: true }, { texto: 'Vacaciones', num: true },
          { texto: 'Preaviso (ref.)', num: true }, { texto: 'Cesantía (ref.)', num: true }]}>
          {p.filas.map((f) => (
            <div key={f.empleadoId} role="row" className="ck-fila">
              <div className="ck-fila__main ck-fila__t" role="cell"><span className="font-semibold">{f.nombre}</span>
                <small>{f.antiguedad} · diario {money(f.diario)}</small></div>
              <Celda etiqueta="Regalía" num><span>{money(f.regalia)}</span></Celda>
              <Celda etiqueta="Vacaciones" num><span>{money(f.vacaciones)} <small>({nf(f.vacDias)} d)</small></span></Celda>
              <Celda etiqueta="Preaviso (ref.)" num><span>{money(f.preaviso)} <small>({nf(f.preDias)} d)</small></span></Celda>
              <Celda etiqueta="Cesantía (ref.)" num><span>{money(f.cesantia)} <small>({nf(f.cesDias)} d)</small></span></Celda>
              {ficha(abrir, f.empleadoId, f.nombre)}
            </div>))}
        </Tabla>)}
    </>
  );
}

export function TablaVacaciones({ v, abrir }: { v: FilaVacaciones[]; abrir: Abrir }) {
  if (!v.length) return <Vacio icono="plane" titulo="Sin empleados activos" detalle="Cuando haya empleados, aquí se ve lo que le queda de vacaciones a cada uno." />;
  return (
    <Tabla etiqueta="Vacaciones por empleado" cols={COLS_V} cabeceras={['Empleado', { texto: 'Ganados', num: true }, { texto: 'Tomados', num: true },
      { texto: 'Por tomar', num: true }, { texto: 'Vencidos', num: true }]}>
      {v.map((f) => (
        <div key={f.empleadoId} role="row" className="ck-fila">
          <div className="ck-fila__main ck-fila__t" role="cell"><span className="font-semibold">{f.nombre}</span>
            <small>Entró el {dia(f.ingreso)} · año {nf(f.anio)}{f.pendientes ? ` · ${nf(f.pendientes)} día(s) por aprobar` : ''}</small></div>
          <Celda etiqueta="Ganados" num><span>{nf(f.derecho)}</span></Celda>
          <Celda etiqueta="Tomados" num><span>{nf(f.tomados)}</span></Celda>
          <Celda etiqueta="Por tomar" num><b>{nf(f.disponible)}</b></Celda>
          <Celda etiqueta="Vencidos" num>{f.vencidos ? <Insignia tono="aviso">{nf(f.vencidos)}</Insignia> : <span>0</span>}</Celda>
          {ficha(abrir, f.empleadoId, f.nombre)}
        </div>))}
    </Tabla>
  );
}

const TIPO: Record<string, string> = { exequatur: 'Exequátur', colegiatura: 'Colegiatura', certificacion: 'Certificación', academico: 'Académico' };
export function TablaVencimientos({ v, abrir }: { v: FilaVencimiento[]; abrir: Abrir }) {
  if (!v.length) return <Vacio icono="calendar-check" titulo="Nada vence en los próximos 60 días" detalle="Exequátur, colegiatura y certificaciones de la ficha de cada empleado activo." />;
  return (
    <Tabla etiqueta="Vencimientos" cols={COLS_X} cabeceras={['Empleado', 'Qué vence', 'Vence', 'Estado']}>
      {v.map((f) => (
        <div key={`${f.empleadoId}-${f.tipo}-${f.descripcion}-${f.vence}`} role="row" className="ck-fila">
          <div className="ck-fila__main ck-fila__t" role="cell"><span className="font-semibold">{f.nombre}</span></div>
          <Celda etiqueta="Qué vence"><span className="whitespace-normal">{TIPO[f.tipo] ?? f.tipo}: {f.descripcion}{f.numero ? ` (${f.numero})` : ''}</span></Celda>
          <Celda etiqueta="Vence"><span>{dia(f.vence)}</span></Celda>
          <Celda etiqueta="Estado"><span className={`ck-tag ${f.estado === 'vencido' ? 'ck-tag--danger' : 'ck-tag--warn'}`}>
            {f.estado === 'vencido' ? `Venció hace ${nf(-f.dias)} día(s)` : f.dias === 0 ? 'Vence hoy' : `En ${nf(f.dias)} día(s)`}</span></Celda>
          {ficha(abrir, f.empleadoId, f.nombre)}
        </div>))}
    </Tabla>
  );
}
