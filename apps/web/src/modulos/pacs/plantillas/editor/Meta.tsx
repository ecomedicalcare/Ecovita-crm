import { MODALIDADES_PACS, MODALIDAD_PACS, type ModalidadPacs } from '@ecovita/shared';
import { Alternar, Icono, Interruptor } from '@/kit';

/**
 * Datos de la plantilla: nombre, modalidad (fichas de un toque), tipo de estudio del catálogo de la modalidad —o
 * escrito a mano si no está—, clasificación y si está activa. El tipo decide en qué estudios aparece al redactar.
 */
export interface MetaPl { nombre: string; modalidad: ModalidadPacs; tipo: string; manual: boolean; clasificacion: 'normal' | 'patologica'; activa: boolean }
const OTRO = '__otro__';

export function Meta({ m, set, tipos, error }: { m: MetaPl; set: (o: Partial<MetaPl>) => void; tipos: string[]; error: string }) {
  const enCat = tipos.includes(m.tipo);
  return (
    <section className="ck-card px-sec pxp-meta">
      <h2 className="px-sec__t"><Icono n="settings-2" /> Datos de la plantilla</h2>
      <div className="pxp-meta__grid">
        <label className="ck-field pxp-meta__nom"><span className="ck-label">Nombre de la plantilla <span className="px-req">*</span></span>
          <input className="ck-input" maxLength={120} value={m.nombre} placeholder="Ej.: Abdominal normal" aria-invalid={!!error && !m.nombre.trim()} onChange={(e) => set({ nombre: e.target.value })} />
          {error && <small className="ck-field__err" role="alert">{error}</small>}</label>
        <div className="ck-field pxp-meta__mod"><span className="ck-label">Modalidad</span>
          <div className="pxp-modchips" role="radiogroup" aria-label="Modalidad">{MODALIDADES_PACS.map((x) => <button key={x} type="button" role="radio" aria-checked={m.modalidad === x}
            className={`px-fil__chip${m.modalidad === x ? ' is-on' : ''}`} style={{ ['--k' as string]: MODALIDAD_PACS[x].color }} title={MODALIDAD_PACS[x].l}
            onClick={() => set({ modalidad: x, tipo: '', manual: false })}><Icono n={MODALIDAD_PACS[x].ico} /> {x}</button>)}</div></div>
        <label className="ck-field"><span className="ck-label">Tipo de estudio</span>
          <select className="ck-select" value={m.manual || (m.tipo && !enCat) ? OTRO : m.tipo} onChange={(e) => set(e.target.value === OTRO ? { manual: true, tipo: enCat ? '' : m.tipo } : { manual: false, tipo: e.target.value })}>
            <option value="">— Toda la modalidad (sin tipo) —</option>{tipos.map((t) => <option key={t} value={t}>{t}</option>)}<option value={OTRO}>Otro (escribir)…</option></select>
          {(m.manual || (m.tipo && !enCat)) && <input className="ck-input px-mt" maxLength={150} value={m.tipo} placeholder="Escribe el tipo de estudio…" aria-label="Tipo de estudio" onChange={(e) => set({ tipo: e.target.value })} />}
          <small className="ck-hint">{m.tipo ? 'Aparece al informar este tipo de estudio.' : 'Sin tipo, aparece en los estudios de la modalidad que no tengan plantillas propias.'}</small></label>
        <div className="ck-field"><span className="ck-label">Clasificación</span>
          <Alternar etiqueta="Clasificación" valor={m.clasificacion} onCambiar={(v) => set({ clasificacion: v as MetaPl['clasificacion'] })}
            opciones={[{ valor: 'normal', etiqueta: 'Normal', icono: 'circle-check' }, { valor: 'patologica', etiqueta: 'Patológica', icono: 'triangle-alert' }]} />
          <small className="ck-hint">Así se agrupa en «Plantillas rápidas» del informe.</small></div>
        <Interruptor etiqueta={<>Activa <small className="ck-muted">· visible al redactar informes</small></>} checked={m.activa} onChange={(e) => set({ activa: e.target.checked })} />
      </div>
    </section>
  );
}
