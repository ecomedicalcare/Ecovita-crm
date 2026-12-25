import { LAB_VALORES, leerLab, type Extraido, type FormEval, type LabEval, type RxEval } from '@ecovita/shared';
import { Alternar, Campo, CampoArea, CampoNumero, Fecha, Icono, Rotulo } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { APOYO } from '../../clases';
import { Bloque } from '../../historia/Bloque';
import { AREA, REJA2, REJA_CIFRAS, TONO } from '../clases';
import { SeRealizo } from '../Prueba';
import { Adjuntos } from '../Adjuntos';
import type { Sugerencia } from '../Hallazgos';
import type { Fe } from '../useFormEval';

/**
 * Dentro de «Estudios complementarios» (evaluacion-2b): valores de laboratorio con su lectura en vivo (diabetes,
 * dislipidemia, anemia…) y el reporte de rayos X (tipo, fecha, radiólogo, resultado y hallazgos).
 */
export function sugerenciasLabRx(f: Fe, sexo: string): Sugerencia[] {
  const p = f.ex.pruebas, out: Sugerencia[] = leerLab(p.lab, sexo).filter(([, , s]) => s).map(([t, , s]) => [t, s!]);
  if (p.rx.hecha && p.rx.resultado === 'anormal') out.push([`Rayos X (${p.rx.tipo}) anormal${p.rx.hallazgos ? `: ${p.rx.hallazgos.slice(0, 120)}` : ''}`, 'moderada']);
  return out;
}

export function LabRx({ f, d }: { f: Fe; d: FormEval }) {
  const sexo = d.paciente.sexo;
  const p = f.ex.pruebas, l = p.lab, r = p.rx;
  const setL = (c: Partial<LabEval>) => f.ponerEx('pruebas', { ...p, lab: { ...l, ...c } });
  const setR = (c: Partial<RxEval>) => f.ponerEx('pruebas', { ...p, rx: { ...r, ...c } });
  const lect = leerLab(l, sexo);
  const aplicarLab = (r: Extraido) => r.lab && setL({ valores: { ...l.valores, ...Object.fromEntries(Object.entries(r.lab).filter(([, v]) => v != null)) } });
  const aplicarRx = (r: Extraido) => r.rx && setR({ hecha: true, resultado: r.rx.resultado || f.ex.pruebas.rx.resultado, hallazgos: r.rx.hallazgos || f.ex.pruebas.rx.hallazgos });
  return (<>
    <Bloque titulo="Valores de laboratorio" icono="flask-conical"
      extra={<Alternar etiqueta="Estado general" valor={l.estado} deshabilitado={f.ro} onCambiar={(v) => setL({ estado: v as LabEval['estado'] })}
        opciones={[{ valor: '', etiqueta: 'Sin dato' }, { valor: 'normal', etiqueta: 'Normal' }, { valor: 'alterado', etiqueta: 'Alterado' }]} />}>
      <div className="grid min-w-0 grid-cols-1 gap-4">
        <div className={REJA_CIFRAS}>
          {LAB_VALORES.map(([k, t, u, mn, mx]) => <CampoNumero key={k} etiqueta={t} unidad={u} decimales min={mn} max={mx} valor={l.valores[k] ?? ''} readOnly={f.ro}
            onCambiar={(v) => setL({ valores: { ...l.valores, [k]: v === '' ? null : Number(v) } })} />)}
        </div>
        {lect.length > 0 && <div className="flex min-w-0 flex-wrap gap-2">{lect.map(([t, tono]) => <Insignia key={t} tono={TONO[tono]} icono="triangle-alert">{t}</Insignia>)}</div>}
        <CampoArea etiqueta="Resumen de laboratorio" rows={2} maxLength={1000} contador="cerca" claseEntrada={AREA} value={l.resumen} readOnly={f.ro}
          placeholder={f.ro ? undefined : 'Resumen del reporte del laboratorio…'} onChange={(e) => setL({ resumen: e.target.value })} />
        <Adjuntos d={d} categoria="laboratorio" ro={f.ro} aplicar={aplicarLab} />
      </div>
    </Bloque>
    <Bloque titulo="Rayos X" icono="bone" extra={<SeRealizo hecha={r.hecha} ro={f.ro} poner={(hecha) => setR({ hecha })} />}>
      <div className="grid min-w-0 grid-cols-1 gap-4">
        {r.hecha ? <>
          <div className={REJA2}>
            <Campo etiqueta="Tipo" maxLength={80} list="evRxTipos" value={r.tipo} readOnly={f.ro} onChange={(e) => setR({ tipo: e.target.value })} />
            <Fecha etiqueta="Fecha" valor={r.fecha} deshabilitado={f.ro} placeholder={f.ro ? 'Sin registrar' : undefined} onCambiar={(v) => setR({ fecha: v })} />
            <Campo etiqueta="Radiólogo" maxLength={120} value={r.radiologo} readOnly={f.ro} onChange={(e) => setR({ radiologo: e.target.value })} />
            <div className="grid min-w-0 content-start justify-items-start gap-2"><Rotulo>Resultado</Rotulo>
              <Alternar etiqueta="Resultado de rayos X" valor={r.resultado} deshabilitado={f.ro} onCambiar={(v) => setR({ resultado: v as RxEval['resultado'] })}
                opciones={[{ valor: '', etiqueta: 'Sin dato' }, { valor: 'normal', etiqueta: 'Normal' }, { valor: 'anormal', etiqueta: 'Anormal' }]} /></div>
            <datalist id="evRxTipos">{['Tórax PA', 'Tórax PA y lateral', 'Columna lumbosacra', 'Columna cervical', 'Manos', 'Rodillas'].map((x) => <option key={x} value={x} />)}</datalist>
          </div>
          <CampoArea etiqueta="Hallazgos del reporte" rows={2} maxLength={1000} contador="cerca" claseEntrada={AREA} value={r.hallazgos} readOnly={f.ro}
            placeholder={f.ro ? undefined : 'Lo que dice el informe del radiólogo…'} onChange={(e) => setR({ hallazgos: e.target.value })} />
        </> : <p className={APOYO}><Icono n="circle-slash" /> No se realizaron rayos X en esta evaluación.</p>}
        <Adjuntos d={d} categoria="rayos_x" ro={f.ro} aplicar={aplicarRx} />
      </div>
    </Bloque>
  </>);
}
