import type { NovedadTss } from '@ecovita/shared';
import { BotonIcono, Celda, CeldaAcciones, confirmar, Lista, money, Tabla, Vacio, BarraHerramientas, CeldaTitulo } from '@/kit';
import { excluirNovedadTss } from '../api';
import { APOYO } from '../clases';
import { hacer } from '../novedades/comun';
import { dma } from './Declaraciones';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * Novedades de la TSS del mes (nom-7d, D2): salen solas de la ficha (ingreso y salida) y del historial de salarios.
 * Se revisan aquí antes de bajar el archivo; una se puede quitar con su motivo (queda en la bitácora) y volver a incluir.
 */
const COLS = 'minmax(8rem, .8fr) minmax(7rem, .7fr) minmax(13rem, 1.6fr) minmax(8rem, .9fr) 4rem';
const TIPO: Record<NovedadTss['tipo'], string> = { ingreso: 'Ingreso', salida: 'Salida', salario: 'Cambio de salario', licencia: 'Licencia' };

export function NovedadesTss({ mes, novedades, editar }: { mes: string; novedades: NovedadTss[]; editar: boolean }) {
  const quitar = async (n: NovedadTss) => {
    const r = await confirmar({
      title: `¿Quitar la novedad de ${n.empleado}?`, icon: 'question', confirmButtonText: 'Quitar',
      text: 'No saldrá en el archivo de novedades de este mes.', input: 'textarea', inputLabel: 'Motivo',
      inputPlaceholder: 'Por qué no se declara…', inputValidator: (v: string) => (v.trim().length < 5 ? 'Escribe el motivo.' : null),
    });
    if (r.isConfirmed) await hacer(() => excluirNovedadTss({ periodo: mes, clave: n.clave, motivo: String(r.value ?? '').trim() }));
  };
  const incluir = (n: NovedadTss) => void hacer(() => excluirNovedadTss({ periodo: mes, clave: n.clave, motivo: '' }));
  return (
    <Lista>
      <BarraHerramientas clase="items-center">
        <h2 className="m-0 min-w-0 flex-1 text-base font-bold">Novedades de la TSS</h2>
      </BarraHerramientas>
      <div className="p-4"><p className={APOYO}>Ingresos, salidas y cambios de salario del mes, tomados de la ficha de cada empleado. Lo mismo va en la DGT-4.</p></div>
      {novedades.length ? (
        <Tabla etiqueta="Novedades de la TSS del mes" cols={COLS} acciones={editar} cabeceras={['Novedad', 'Fecha', 'Empleado', { texto: 'Salario', num: true }]}>
          {novedades.map((n) => (
            <div key={n.clave} role="row" className="ck-fila">
              <CeldaTitulo><b>{TIPO[n.tipo]}</b>
                {n.excluida && <Insignia tono="aviso" className="m-0 self-start whitespace-normal">Quitada: {n.excluida.motivo}</Insignia>}</CeldaTitulo>
              <Celda etiqueta="Fecha"><span className="tabular-nums">{dma(n.fecha)}</span></Celda>
              <Celda etiqueta="Empleado"><span>{n.empleado} <small className="ck-code">{n.documento}</small></span></Celda>
              <Celda etiqueta="Salario" num><span>{money(n.salario)}</span></Celda>
              {editar && <CeldaAcciones>
                {n.excluida
                  ? <BotonIcono icono="undo-2" etiqueta={`Volver a incluir la novedad de ${n.empleado}`} onClick={() => incluir(n)} />
                  : <BotonIcono icono="eye-off" etiqueta={`Quitar la novedad de ${n.empleado}`} onClick={() => void quitar(n)} />}
              </CeldaAcciones>}
            </div>))}
        </Tabla>
      ) : <Vacio icono="clipboard-list" titulo="Sin novedades este mes" detalle="Nadie entró, salió ni cambió de salario." />}
    </Lista>
  );
}
