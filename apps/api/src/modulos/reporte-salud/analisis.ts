import { compararRs, periodoAnterior, resumenAnterior, tendenciaRs, tienePermiso, trimestres, calcularReporte, type FiltrosRs } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { evaluacionesRs } from './consulta';
import { umbralesRs, type Quien } from './servicio';

/**
 * Análisis del Reporte de salud (reporte-salud-3): tendencia del índice por trimestre y «vs. período anterior» (M7) y
 * comparar empresas (M8). Usan los mismos filtros del reporte (empresa, sexo, edad, estado); la tendencia ignora las
 * fechas y toma los 8 trimestres que terminan en «hasta» (o hoy). En modo empresa, un trimestre con menos del mínimo
 * de personas no muestra su índice. Comparar empresas es solo interno: nunca se comparte con una empresa.
 */
const hoy = () => new Date(Date.now() - 4 * 3_600_000).toISOString().slice(0, 10); // America/Santo_Domingo (UTC−4, sin horario de verano)

export async function tendenciaApi(f: FiltrosRs) {
  const u = await umbralesRs(), hasta = f.hasta || hoy(), { lista, desde } = trimestres(hasta, 8);
  const evs = await evaluacionesRs({ ...f, desde, hasta, todas: true });
  const puntos = tendenciaRs(evs, lista, f.todas, u, f.modo === 'empresa' ? u.minimo : 0);
  let anterior = null;
  const pa = f.desde && f.hasta ? periodoAnterior(f.desde, f.hasta) : null;
  if (pa) {
    const { datos } = calcularReporte(await evaluacionesRs({ ...f, ...pa }), null, u);
    if (datos.total && (f.modo !== 'empresa' || datos.total >= u.minimo)) anterior = resumenAnterior(datos, pa.desde, pa.hasta);
  }
  return { puntos, anterior };
}

export async function compararApi(q: Quien, f: FiltrosRs) {
  if (!tienePermiso(q.claims.permisos, q.claims.rol, 'puede_ver_empresas')) throw new HttpError(403, 'Comparar empresas pide además «Ver empresas».', 'sin_permiso');
  if (f.modo === 'empresa') throw new HttpError(400, 'Comparar empresas es solo para el centro (modo interno).', 'modo');
  const filas = compararRs(await evaluacionesRs({ ...f, empresa: 0, todas: true }), f.todas, await umbralesRs());
  return { filas };
}
