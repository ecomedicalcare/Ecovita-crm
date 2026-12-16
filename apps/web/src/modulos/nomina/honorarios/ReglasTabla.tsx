import { NOMBRE_ALCANCE, NOMBRE_ROL, textoRegla, type ReglaHonorarioFila } from '@ecovita/shared';
import { BotonIcono, Celda, Tabla, confirmar, toast } from '@/kit';
import { quitarRegla } from './api';

/**
 * Lista de reglas de honorarios (hon-1a): la tabla de la clínica o las excepciones de los médicos (con la columna Médico).
 * Una regla que ya tiene fecha de fin, o que empieza más adelante, lo dice debajo; solo la vigente se edita (H6).
 */
export const fechaCorta = (f: string) => new Date(`${f}T12:00:00`).toLocaleDateString('es-DO', { day: 'numeric', month: 'short', year: 'numeric' });

export function ReglasTabla({ reglas, hoy, editar, medicos, onEditar, etiqueta }: {
  reglas: ReglaHonorarioFila[]; hoy: string; editar: boolean; medicos?: Map<number, string>;
  onEditar: (r: ReglaHonorarioFila) => void; etiqueta: string;
}) {
  const quitar = async (r: ReglaHonorarioFila) => {
    const que = r.alcance === 'todo' ? 'la regla general' : `la regla de «${r.objeto}»`;
    if (!(await confirmar({ title: `¿Quitar ${que}?`, text: 'Deja de aplicarse desde hoy. Lo de antes no cambia y queda en el historial.', icon: 'warning', confirmButtonText: 'Quitar' })).isConfirmed) return;
    try { toast('ok', (await quitarRegla(r.id, hoy)).mensaje); } catch (e) { toast('error', (e as Error).message); }
  };
  const cols = `${medicos ? 'minmax(10rem, 1.2fr) ' : ''}minmax(12rem, 1.6fr) minmax(8rem, 1fr) minmax(10rem, 1.2fr) minmax(8rem, 1fr)${editar ? ' 6rem' : ''}`;
  return (
    <Tabla etiqueta={etiqueta} cols={cols} acciones={editar}
      cabeceras={[...(medicos ? ['Médico'] : []), 'Se aplica a', 'Rol', 'Cuánto', 'Insumos']}>
      {reglas.map((r) => {
        return <div key={r.id} role="row" className="ck-fila">
          {medicos && <div className="ck-fila__main ck-fila__t" role="cell"><b>{medicos.get(r.medico_id ?? 0) ?? '—'}</b></div>}
          {(() => {
            const nota = <small className="block text-muted-foreground">{NOMBRE_ALCANCE[r.alcance]}
              {r.hasta ? ` · hasta el ${fechaCorta(r.hasta)}` : r.desde > hoy ? ` · desde el ${fechaCorta(r.desde)}` : ''}</small>;
            return medicos ? <Celda etiqueta="Se aplica a">{r.objeto}{nota}</Celda>
              : <div className="ck-fila__main ck-fila__t" role="cell"><b>{r.objeto}</b>{nota}</div>;
          })()}
          <Celda etiqueta="Rol">{NOMBRE_ROL[r.rol]}</Celda>
          <Celda etiqueta="Cuánto"><span className="tabular-nums">{textoRegla(r)}</span></Celda>
          <Celda etiqueta="Insumos">{r.descontar_insumos ? 'Se descuentan' : 'No'}</Celda>
          {editar && <div className="ck-fila__acts" role="cell">
            {!r.hasta && <BotonIcono icono="pencil" etiqueta={`Editar la regla de ${r.objeto}`} onClick={() => onEditar(r)} />}
            {!r.hasta && <BotonIcono icono="trash-2" etiqueta={`Quitar la regla de ${r.objeto}`} onClick={() => void quitar(r)} />}</div>}
        </div>;
      })}
    </Tabla>
  );
}
