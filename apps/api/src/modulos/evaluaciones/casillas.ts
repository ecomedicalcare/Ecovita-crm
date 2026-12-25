import { textoAlergias, textoCirugias, type ExtraEval } from '@ecovita/shared';

type Fila = Record<string, unknown>;

/**
 * Las casillas de siempre de cirugías y alergias (PDF, reportes) se llenan desde las listas. Si la evaluación guardada ya
 * tenía lista o «Ninguna» y ahora no tiene nada, se vacían: antes la última cirugía o alergia quitada seguía saliendo en
 * el PDF. Si nunca tuvo lista (anotada antes como texto), se deja como estaba.
 */
export function casillasDeListas(v: Record<string, unknown>, ex: ExtraEval, previa?: Fila) {
  const neg = new Set(String(v.ant_negados ?? '').split(',').filter(Boolean));
  const med = ex.alergias.lista.filter((a) => a.tipo === 'medicamento');
  const antes = (col: string, nada: string) => { const x = previa?.[col] as { lista?: unknown[] } & Record<string, unknown> | null | undefined; return !!x && (!!x.lista?.length || x[nada] === true); };
  const poner = (col: string, que: 'si' | 'no' | 'vacio', texto = '') => {
    v[col] = que === 'si'; v[`${col}_desc`] = texto;
    if (que === 'no') neg.add(col); else neg.delete(col);
  };
  if (ex.quirurgicos.lista.length) poner('ant_cirugias', 'si', textoCirugias(ex.quirurgicos.lista));
  else if (ex.quirurgicos.ninguno) poner('ant_cirugias', 'no');
  else if (antes('quirurgicos', 'ninguno')) poner('ant_cirugias', 'vacio');
  if (med.length) poner('ant_alergias_med', 'si', textoAlergias(med));
  else if (ex.alergias.ninguna || ex.alergias.lista.length) poner('ant_alergias_med', 'no');
  else if (antes('alergias', 'ninguna')) poner('ant_alergias_med', 'vacio');
  v.ant_negados = [...neg].join(',');
}
