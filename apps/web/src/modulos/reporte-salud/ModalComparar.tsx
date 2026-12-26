import type { CSSProperties } from 'react';
import type { FiltrosRs } from '@ecovita/shared';
import { Boton, BotonIcono, Cargando, Celda, CeldaAcciones, CeldaPrincipal, Fila, Icono, Lista, Modal, Tabla, Vacio, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { INICIALES_K } from './clases';

/**
 * Comparar empresas (M8, reporte-salud-3): índice, % referidos, % sin tratamiento, hábitos y estudios pendientes de cada
 * empresa con el filtro actual (sin la empresa), de la peor a la mejor. Solo el modo interno: no se comparte con
 * ninguna empresa. Tocar una fila filtra el reporte por esa empresa.
 */
const COLS: [keyof api.ComparaFila, string][] = [['referidos', 'Referidos'], ['sinTratamiento', 'Sin tratamiento'], ['tabaco', 'Tabaco'],
  ['alcohol', 'Alcohol'], ['sedentarismo', 'Sedentarismo'], ['pendientes', 'Estudios pend.']];
const ANCHOS = 'minmax(11rem, 1.6fr) minmax(6.5rem, 1fr) repeat(6, minmax(4.5rem, .7fr)) 3.5rem';

export function ModalComparar({ abierto, f, onCerrar, elegir }: { abierto: boolean; f: FiltrosRs; onCerrar: () => void; elegir: (id: number) => void }) {
  const k = api.claveComparar(f);
  const { datos, error } = useConsulta(k, () => api.comparar(k), { activa: abierto });
  const filas = datos?.filas ?? [];
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Comparar empresas" icono="git-compare-arrows" tamano="xl" pie={<Boton onClick={onCerrar}>Cerrar</Boton>}
      subtitulo="Vista interna del centro: no se comparte con las empresas. De la que necesita más atención a la mejor.">
      {error ? <Vacio icono="lock" error titulo="No se pudo comparar" detalle={error} /> : !datos ? <Cargando n={2} />
        : !filas.length ? <Vacio icono="building-2" titulo="Sin evaluaciones de empresas para este filtro" />
        : <Lista etiqueta="Comparación de empresas"><Tabla etiqueta="Comparación de empresas" cols={ANCHOS} cabeceras={['Empresa', 'Índice', ...COLS.map(([, t]) => ({ texto: t, num: true }))]}>
            {filas.map((x) => (
              <Fila key={x.empresa_id} color={x.color} onAbrir={() => elegir(x.empresa_id)}>
                <CeldaPrincipal inicio={<span className={INICIALES_K} style={{ '--k': x.color } as CSSProperties} aria-hidden="true"><Icono n="building-2" /></span>}
                  nombre={x.empresa} detalle={`${nf(x.total)} evaluado(s)`} />
                <Celda etiqueta="Índice"><span className="inline-flex items-baseline gap-1"><b className="text-base tabular-nums">{x.indice == null ? '—' : nf(x.indice)}</b> {x.nivel}</span></Celda>
                {COLS.map(([c, t]) => <Celda key={c} etiqueta={t} num>{nf(x[c] as number)}%</Celda>)}
                <CeldaAcciones><BotonIcono icono="arrow-right" etiqueta={`Ver el reporte de ${x.empresa}`} onClick={() => elegir(x.empresa_id)} /></CeldaAcciones>
              </Fila>))}
          </Tabla></Lista>}
    </Modal>
  );
}
