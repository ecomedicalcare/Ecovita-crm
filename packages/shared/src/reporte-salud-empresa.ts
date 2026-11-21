import type { DatosRs, FilaRs } from './reporte-salud-calc.js';

/**
 * Modo «Para la empresa» del Reporte de salud (M1, reporte-salud-2; decisiones de Carlos D2 y D3 del 21-nov-2026). Lo
 * agregado se mantiene (sirve a la empresa sin señalar a nadie) y se protege a quien no autorizó (Ley 172-13):
 *  · en el listado, quien no autorizó los estudios sale como «Empleado N», sin edad, sexo, diagnóstico, hábitos ni
 *    estudios; su aptitud solo si autorizó la aptitud;
 *  · los prioritarios son solo los autorizados; el resto se cuenta («N más sin autorización para identificarlos»);
 *  · diagnósticos CIE-10, medicamentos y el detalle de los hábitos con menos de `minimo` personas no se muestran (uno raro identifica);
 *  · los conteos de 1 a minimo−1 se muestran «< minimo» (`cuentaRs`), y con menos de `minimo` evaluados no se emite.
 */
export function paraEmpresa(r: { datos: DatosRs; filas: FilaRs[] }, minimo: number): { datos: DatosRs; filas: FilaRs[] } {
  let n = 0;
  const filas = r.filas.map((f): FilaRs => (f.identificable ? f : {
    ...f, nombre: `Empleado ${++n}`, apellido: '', codigo: '', edad: null, sexo: '', diagnostico: '—', habitos: [], pendientes: [],
    aptitud: f.aptitudAutorizada ? f.aptitud : null,
  }));
  const visibles = r.datos.prioritarios.filter((p) => p.identificable);
  const datos: DatosRs = {
    ...r.datos, modo: 'empresa', minimo, ocultos: r.datos.prioritarios.length - visibles.length,
    prioritarios: visibles, urgentes: visibles.filter((p) => p.nivel === 'urgente').length,
    cie10: r.datos.cie10.filter((x) => x.cantidad >= minimo), capitulos: r.datos.capitulos.filter((x) => x.cantidad >= minimo),
    medicamentos: r.datos.medicamentos.filter((x) => x.cantidad >= minimo),
    habitosDet: { tabaco: r.datos.habitosDet.tabaco.filter((x) => x.cantidad >= minimo), alcohol: r.datos.habitosDet.alcohol.filter((x) => x.cantidad >= minimo),
      drogas: r.datos.habitosDet.drogas.filter((x) => x.cantidad >= minimo) },
  };
  return { datos, filas };
}

/** ¿Hay suficientes evaluados para compartir el reporte con la empresa? */
export const alcanzaParaEmpresa = (total: number, minimo: number) => total >= minimo;
