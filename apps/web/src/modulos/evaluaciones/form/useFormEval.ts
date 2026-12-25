import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NEGABLES_EVAL, UMBRALES_EVAL, autoVigentes, extraVacio, hallazgosAuto, revisarEval, type ExtraEval, type FormEval, type GuardarEval, type MotivoEval, type ValoresEval } from '@ecovita/shared';
import { avance, estadoSec, type EstadoSec } from './avance';

/**
 * Estado del formulario (lo que en el CRM eran los campos del <form> y evaluacion-medica-form.js): valores por columna,
 * motivo, unidad de peso, médico, empresa, vigencia, aptitud y actividad física. Cuenta los cambios sin guardar.
 */
export type CampoNeg = keyof typeof NEGABLES_EVAL;
export const listaNeg = (c: string): CampoNeg => (Object.entries(NEGABLES_EVAL).find(([, l]) => (l as readonly string[]).includes(c))?.[0] ?? 'epi_negados') as CampoNeg;
const lista = (x: unknown) => String(x ?? '').split(',').filter(Boolean);
const LBS = 2.20462;

interface Foto { v: ValoresEval; ex: ExtraEval; motivo: MotivoEval; unidad: 'kg' | 'lbs'; medico: number | null; empresa: number | null; dias: number; guardarEmp: boolean }
/** Lo escrito entre «Guardar» y la respuesta de una evaluación nueva: pasa a su pantalla de edición (solo en memoria). */
let enCurso: (Foto & { id: number }) | null = null;

export function useFormEval(d: FormEval | undefined) {
  const [v, setV] = useState<ValoresEval>({});
  const [ex, setEx] = useState<ExtraEval>(extraVacio);
  const [motivo, setMotivo] = useState<MotivoEval>({ cat: [], op: [], txt: {} });
  const [unidad, setUnidad] = useState<'kg' | 'lbs'>('kg');
  const [medico, setMedico] = useState<number | null>(null);
  const [empresa, setEmpresa] = useState<number | null>(null);
  const [dias, setDias] = useState(0);
  const [guardarEmp, setGuardarEmp] = useState(false);
  const [sucio, ponerSucio] = useState(false);
  const sucioRef = useRef(false), cargado = useRef<number | null>(null), cambios = useRef(0), version = useRef<string | undefined>(undefined);
  const setSucio = useCallback((x: boolean) => { sucioRef.current = x; if (x) cambios.current++; ponerSucio(x); }, []);

  useEffect(() => {
    if (!d) return;
    // Los datos se vuelven a pedir solos (al volver a la pestaña, al guardar o al cambiar los umbrales): si hay cambios
    // sin guardar de esta misma evaluación, manda lo escrito.
    if (sucioRef.current && cargado.current === d.id) return;
    cargado.current = d.id;
    version.current = d.version;
    if (enCurso?.id === d.id) { // se siguió escribiendo mientras se creaba: continúa donde iba
      const x = enCurso; enCurso = null;
      setV(x.v); setEx(x.ex); setMotivo(x.motivo); setUnidad(x.unidad); setMedico(x.medico); setEmpresa(x.empresa); setDias(x.dias); setGuardarEmp(x.guardarEmp); setSucio(true);
      return;
    }
    const val = { ...d.valores };
    if (d.peso_unidad === 'lbs' && val.sv_peso != null) val.sv_peso = Math.round(Number(val.sv_peso) * LBS * 10) / 10; // se muestra en lbs, se guarda en kg
    setV(val); setEx(d.extra); setMotivo(d.motivo); setUnidad(d.peso_unidad); setMedico(d.medico_firma_id); setEmpresa(d.empresa_id); setDias(d.dias_vigencia); setGuardarEmp(false); setSucio(false);
  }, [d, setSucio]);

  const tocar = useCallback(() => { if (!d?.soloLectura) setSucio(true); }, [d, setSucio]);
  const poner = useCallback((cambio: ValoresEval) => { setV((a) => ({ ...a, ...cambio })); tocar(); }, [tocar]);
  /** Datos ampliados (listas): se reemplaza una parte entera. */
  const ponerEx = useCallback(<K extends keyof ExtraEval>(k: K, x: ExtraEval[K]) => { setEx((a) => ({ ...a, [k]: x })); tocar(); }, [tocar]);
  const txt = (k: string) => String(v[k] ?? '');
  const si = (k: string) => v[k] === true || v[k] === 1;

  /** Antecedente «Sí / Niega»: excluyentes; al quitar «Sí» se borra la descripción. */
  const ant = (c: string) => ({ si: si(c), no: lista(v[listaNeg(c)]).includes(c) });
  const ponerAnt = (c: string, que: 'si' | 'no', on: boolean) => {
    const l = listaNeg(c), neg = new Set(lista(v[l]));
    const cambio: ValoresEval = {};
    if (que === 'si') { cambio[c] = on; if (on) neg.delete(c); else cambio[`${c}_desc`] = ''; }
    else { if (on) { neg.add(c); cambio[c] = false; cambio[`${c}_desc`] = ''; } else neg.delete(c); }
    cambio[l] = [...neg].join(',');
    poner(cambio);
  };
  /** «Negar los no marcados» de un grupo; devuelve cuántos negó. */
  const negarResto = (campos: readonly string[]) => {
    const pend = campos.filter((c) => !ant(c).si && !ant(c).no);
    if (!pend.length) return 0;
    const cambio: ValoresEval = {};
    for (const c of pend) { const l = listaNeg(c); cambio[l] = [...new Set([...lista(cambio[l] ?? v[l]), c])].join(','); }
    poner(cambio);
    return pend.length;
  };
  /** Vacuna en tres estados; un segundo toque la deja «sin dato». */
  const vac = (c: string) => (si(c) ? 'aplicada' : lista(v.vac_negados).includes(c) ? 'negado' : lista(v.vac_pendientes).includes(c) ? 'pendiente' : '');
  const ponerVac = (c: string, e: string) => {
    const nuevo = vac(c) === e ? '' : e;
    const neg = lista(v.vac_negados).filter((x) => x !== c), pen = lista(v.vac_pendientes).filter((x) => x !== c);
    if (nuevo === 'negado') neg.push(c);
    if (nuevo === 'pendiente') pen.push(c);
    poner({ [c]: nuevo === 'aplicada', vac_negados: neg.join(','), vac_pendientes: pen.join(',') });
  };
  /** El peso tal como se escribió: al volver a su unidad se repone ese, no la conversión redondeada (70.25 kg volvía 70.3). */
  const pesoDe = useRef<{ u: 'kg' | 'lbs'; escrito: number; otro: number } | null>(null);
  const cambiarUnidad = (u: 'kg' | 'lbs') => {
    if (u === unidad) return;
    const p = Number(v.sv_peso) || 0, a = pesoDe.current;
    if (a && a.u === u && a.otro === p) poner({ sv_peso: a.escrito });
    else if (p > 0) {
      const otro = Math.round((u === 'lbs' ? p * LBS : p / LBS) * 10) / 10;
      pesoDe.current = { u: unidad, escrito: p, otro };
      poner({ sv_peso: otro });
    } else tocar();
    setUnidad(u);
  };
  const conTocar = <T,>(f: (x: T) => void) => (x: T) => { f(x); tocar(); };
  const laboral = motivo.cat.includes('laboral');
  /** Lo que la API rechazaría (imposible o a medias): no se interpreta, la sección queda «Revisar» y no se puede firmar. */
  const malos = useMemo(() => (d && !d.soloLectura ? revisarEval({ valores: v, extra: ex, peso_unidad: unidad }) : []), [d, v, ex, unidad]);
  const vLeer = useMemo(() => (malos.length ? { ...v, ...Object.fromEntries(malos.map((m) => [m.campo, null])) } : v), [v, malos]);
  const [revisado, setRevisado] = useState(false);
  const pesoKg = (Number(vLeer.sv_peso) || 0) / (unidad === 'lbs' ? LBS : 1);
  const imc = pesoKg > 0 && Number(vLeer.sv_talla) > 0 ? pesoKg / (Number(vLeer.sv_talla) / 100) ** 2 : null;
  const prog = useMemo(() => avance(v, ex, motivo, laboral, medico, dias, d?.paciente.sexo ?? ''), [v, ex, motivo, laboral, medico, dias, d]);
  const estado = (sec: string): [EstadoSec, string] => (malos.some((m) => m.seccion === sec) ? ['medio', 'Revisar'] : estadoSec(prog.sec[sec], sec, !!d?.soloLectura));
  // Hallazgos automáticos (evaluacion-2c): se recalculan en vivo; el médico los confirma o descarta
  const sexo = d?.paciente.sexo ?? '';
  const umb = d?.cfg.umbrales ?? UMBRALES_EVAL;
  // Firmada (solo lectura): se muestra la copia guardada al firmar, no se recalcula
  const ro = !!d?.soloLectura;
  const auto = useMemo(() => (ro ? [] : hallazgosAuto(vLeer, ex, sexo, imc, umb)), [ro, vLeer, ex, sexo, imc, umb]);

  /** Al firmar, los hallazgos automáticos vigentes quedan guardados con la evaluación (copia fija para el PDF). */
  const conCopia = (estado: 'borrador' | 'finalizado'): ExtraEval => estado === 'finalizado'
    ? { ...ex, hallazgos: [...ex.hallazgos.filter((h) => h.origen !== 'auto'), ...autoVigentes(auto, ex.decisiones).filter((h) => !ex.hallazgos.some((m) => m.origen !== 'auto' && m.texto === h.texto)).map((h) => ({ seccion: h.seccion, texto: h.texto, severidad: h.severidad, origen: 'auto' as const }))].slice(0, 60) }
    : { ...ex, hallazgos: ex.hallazgos.filter((h) => h.origen !== 'auto') };
  const pedido = (estado: 'borrador' | 'finalizado'): GuardarEval => ({
    id: d?.id || undefined, paciente_id: d?.paciente.id ?? 0, estado, valores: v, extra: conCopia(estado), motivo, peso_unidad: unidad, medico_firma_id: medico, empresa_id: empresa,
    version: version.current, vigencia_dias: dias, actividad_fisica: txt('epi_actividad_fisica'), aptitud: txt('aptitud'), guardar_empresa: guardarEmp,
  });
  const foto = useRef<Foto>(null!);
  foto.current = { v, ex, motivo, unidad, medico, empresa, dias, guardarEmp };
  /** Tras guardar: si se escribió algo mientras tanto, queda como cambio sin guardar (nunca se pisa). Devuelve si quedó limpio. */
  const guardado = (id: number, desde: number, v2?: string) => {
    version.current = v2;
    const limpio = cambios.current === desde;
    if (!limpio && !d?.id) enCurso = { id, ...foto.current };
    if (limpio || !d?.id) setSucio(false);
    return limpio;
  };
  return {
    v, txt, si, poner, ex, ponerEx, motivo, setMotivo: conTocar(setMotivo), unidad, cambiarUnidad, medico, setMedico: conTocar(setMedico), empresa, setEmpresa: conTocar(setEmpresa),
    dias, setDias: conTocar(setDias), auto, guardarEmp, setGuardarEmp: conTocar(setGuardarEmp), sucio, setSucio, marca: () => cambios.current, guardado, ant, ponerAnt, negarResto, vac, ponerVac, laboral, imc, prog, pedido,
    ro: !!d?.soloLectura, evalId: d?.id ?? 0, edad: d?.paciente.edad ?? null, malos, vLeer, estado,
    /** Mensaje de un campo a medias; solo después de intentar guardar (mientras se escribe la fila es normal). */
    errorDe: (campo: string) => (revisado ? malos.find((m) => m.campo === campo)?.mensaje : undefined), revisar: () => setRevisado(true), puedeConfig: !!d?.perm.config, umb,
  };
}
export type Fe = ReturnType<typeof useFormEval>;
