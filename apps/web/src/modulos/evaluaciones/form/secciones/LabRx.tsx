import { LAB_VALORES, leerLab, type Extraido, type FormEval, type LabEval, type RxEval } from '@ecovita/shared';
import { Alternar, Icono, Interruptor } from '@/kit';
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
    <div className="ev-sub ev-sub--sep"><h3 className="ev-sub__t"><Icono n="flask-conical" /> Valores de laboratorio</h3>
      <Alternar etiqueta="Estado general" valor={l.estado} onCambiar={(v) => !f.ro && setL({ estado: v as LabEval['estado'] })}
        opciones={[{ valor: '', etiqueta: 'Sin dato' }, { valor: 'normal', etiqueta: 'Normal' }, { valor: 'alterado', etiqueta: 'Alterado' }]} /></div>
    <div className="ev-labv">
      {LAB_VALORES.map(([k, t, u, mn, mx]) => (
        <label key={k} className="ck-field"><span className="ck-label">{t}</span>
          <span className="ev-am__u"><input className="ck-input" type="number" inputMode="decimal" min={mn} max={mx} step="any" value={l.valores[k] ?? ''} readOnly={f.ro}
            onChange={(e) => setL({ valores: { ...l.valores, [k]: e.target.value === '' ? null : Number(e.target.value) } })} /><span>{u}</span></span></label>))}
    </div>
    {lect.length > 0 && <div className="ev-labres">{lect.map(([t, tono]) => <span key={t} className={`ck-tag ck-tag--${tono}`}><Icono n="triangle-alert" /> {t}</span>)}</div>}
    <label className="ck-field ev-mt"><span className="ck-label">Resumen de laboratorio</span><textarea className="ck-textarea ev-ta" rows={2} maxLength={1000} value={l.resumen} readOnly={f.ro}
      placeholder="Resumen del reporte del laboratorio…" onChange={(e) => setL({ resumen: e.target.value })} /></label>
    <Adjuntos d={d} categoria="laboratorio" ro={f.ro} aplicar={aplicarLab} />

    <div className="ev-sub ev-sub--sep"><h3 className="ev-sub__t"><Icono n="bone" /> Rayos X</h3>
      <Interruptor etiqueta="Se realizó" checked={r.hecha} disabled={f.ro} onChange={(e) => setR({ hecha: e.target.checked })} /></div>
    {r.hecha && <>
      <div className="ev-labv">
        <label className="ck-field"><span className="ck-label">Tipo</span><input className="ck-input" maxLength={80} list="evRxTipos" value={r.tipo} readOnly={f.ro} onChange={(e) => setR({ tipo: e.target.value })} />
          <datalist id="evRxTipos">{['Tórax PA', 'Tórax PA y lateral', 'Columna lumbosacra', 'Columna cervical', 'Manos', 'Rodillas'].map((x) => <option key={x} value={x} />)}</datalist></label>
        <label className="ck-field"><span className="ck-label">Fecha</span><input type="date" className="ck-input" value={r.fecha} readOnly={f.ro} onChange={(e) => setR({ fecha: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-label">Radiólogo</span><input className="ck-input" maxLength={120} value={r.radiologo} readOnly={f.ro} onChange={(e) => setR({ radiologo: e.target.value })} /></label>
        <div className="ck-field"><span className="ck-label">Resultado</span>
          <Alternar etiqueta="Resultado de rayos X" valor={r.resultado} onCambiar={(v) => !f.ro && setR({ resultado: v as RxEval['resultado'] })}
            opciones={[{ valor: '', etiqueta: 'Sin dato' }, { valor: 'normal', etiqueta: 'Normal' }, { valor: 'anormal', etiqueta: 'Anormal' }]} /></div>
      </div>
      <label className="ck-field ev-mt"><span className="ck-label">Hallazgos del reporte</span><textarea className="ck-textarea ev-ta" rows={2} maxLength={1000} value={r.hallazgos} readOnly={f.ro}
        placeholder="Lo que dice el informe del radiólogo…" onChange={(e) => setR({ hallazgos: e.target.value })} /></label>
    </>}
    <Adjuntos d={d} categoria="rayos_x" ro={f.ro} aplicar={aplicarRx} />
  </>);
}
