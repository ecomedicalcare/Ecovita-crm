import type { FiltrosRs } from '@ecovita/shared';
import { Boton, Icono, Modal, Vacio, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Comparar empresas (M8, reporte-salud-3): índice, % referidos, % sin tratamiento, hábitos y estudios pendientes de cada
 * empresa con el filtro actual (sin la empresa), de la peor a la mejor. Solo el modo interno: no se comparte con
 * ninguna empresa. Tocar una fila filtra el reporte por esa empresa.
 */
const COLS: [keyof api.ComparaFila, string, boolean][] = [['referidos', 'Referidos', false], ['sinTratamiento', 'Sin tratamiento', false], ['tabaco', 'Tabaco', false],
  ['alcohol', 'Alcohol', false], ['sedentarismo', 'Sedentarismo', false], ['pendientes', 'Estudios pend.', false]];

export function ModalComparar({ abierto, f, onCerrar, elegir }: { abierto: boolean; f: FiltrosRs; onCerrar: () => void; elegir: (id: number) => void }) {
  const k = api.claveComparar(f);
  const { datos, error } = useConsulta(k, () => api.comparar(k), { activa: abierto });
  const filas = datos?.filas ?? [];
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Comparar empresas" icono="git-compare-arrows" tamano="xl" pie={<Boton onClick={onCerrar}>Cerrar</Boton>}
      subtitulo="Vista interna del centro: no se comparte con las empresas. De la que necesita más atención a la mejor.">
      {error ? <Vacio icono="lock" error titulo="No se pudo comparar" detalle={error} /> : !datos ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>
        : !filas.length ? <Vacio icono="building-2" titulo="Sin evaluaciones de empresas para este filtro" />
        : <div className="ck-lista"><div className="ck-filas-cont"><div className="ck-filas rs-comp" role="table" aria-label="Comparación de empresas">
            <div className="ck-fila is-cab" role="row"><span role="columnheader">Empresa</span><span role="columnheader">Índice</span>
              {COLS.map(([c, t]) => <span key={c} role="columnheader">{t}</span>)}<span role="columnheader" className="ck-fila__acts">Acciones</span></div>
            {filas.map((x, i) => (
              <div key={x.empresa_id} role="row" className="ck-fila is-click" style={{ ['--i' as string]: Math.min(i, 14), ['--k' as string]: x.color }}
                onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) elegir(x.empresa_id); }}>
                <div className="ck-fila__main ck-rec"><span className="ck-rec__ico" style={{ ['--k' as string]: x.color }}><Icono n="building-2" /></span>
                  <div className="ck-rec__t"><b className="ck-rec__name">{x.empresa}</b><span className="ck-rec__sub">{nf(x.total)} evaluado(s)</span></div></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Índice</span><span className="rs-comp__ind" style={{ ['--c' as string]: x.color }}><b>{x.indice == null ? '—' : nf(x.indice)}</b> {x.nivel}</span></div>
                {COLS.map(([c, t]) => <div key={c} className="ck-fila__t"><span className="ck-fila__lbl">{t}</span>{nf(x[c] as number)}%</div>)}
                <div className="ck-fila__acts"><button type="button" className="ck-iconbtn" title="Ver el reporte de esta empresa" aria-label={`Ver el reporte de ${x.empresa}`} onClick={() => elegir(x.empresa_id)}><Icono n="arrow-right" /></button></div>
              </div>))}
          </div></div></div>}
    </Modal>
  );
}
