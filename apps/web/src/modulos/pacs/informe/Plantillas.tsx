import { useState, type MutableRefObject } from 'react';
import { SECCIONES_INFORME, type PlantillaInformePacs, type SeccionInforme, type TextosInforme } from '@ecovita/shared';
import { Alternar, Boton, BotonEnlace, Icono, Modal, confirmar, toast } from '@/kit';
import * as api from '../api';
import type { EditorPacsRef } from '../editor/EditorPacs';
import { GuardarPlantilla } from './GuardarPlantilla';

/**
 * Plantillas rápidas (PacsInforme.renderBarra del CRM): las del tipo de estudio (o las de la modalidad si no hay),
 * separadas en Normal / Patológica. Un clic abre la vista previa; «Aplicar» reemplaza las secciones que la
 * plantilla trae (avisa si pisa lo ya escrito). «Guardar como plantilla» y «Administrar» para quien puede editar.
 */
interface P { lista: PlantillaInformePacs[]; deModalidad: boolean; modalidad: string; tipo: string; puedeEditar: boolean;
  editores: MutableRefObject<Partial<Record<SeccionInforme, EditorPacsRef | null>>>; textos: () => TextosInforme; alAplicar: (id: number) => void; recargar: () => void }
const vacio = (h: string) => !h || h.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').trim() === '';

export function Plantillas({ lista, deModalidad, modalidad, tipo, puedeEditar, editores, textos, alAplicar, recargar }: P) {
  const norm = lista.filter((p) => p.clasificacion !== 'patologica'), pat = lista.filter((p) => p.clasificacion === 'patologica');
  const [clase, setClase] = useState<'normal' | 'patologica'>(norm.length || !pat.length ? 'normal' : 'patologica');
  const [ver, setVer] = useState<PlantillaInformePacs | null>(null), [nueva, setNueva] = useState(false), [marcada, setMarcada] = useState<number | null>(null);
  const actual = clase === 'patologica' ? pat : norm;

  async function aplicar(p: PlantillaInformePacs) {
    const t = textos(), pisa = SECCIONES_INFORME.filter((s) => !vacio(p[s.k]) && !vacio(t[s.k]));
    if (pisa.length) {
      const r = await confirmar({ title: '¿Reemplazar lo que ya escribiste?', html: `La plantilla reemplazará: <b>${pisa.map((s) => s.t).join('</b>, <b>')}</b>.`, confirmButtonText: 'Reemplazar' });
      if (!r.isConfirmed) return;
    }
    for (const s of SECCIONES_INFORME) if (!vacio(p[s.k])) editores.current[s.k]?.cargar(p[s.k]);
    alAplicar(p.id); setVer(null); toast('ok', `Plantilla aplicada: ${p.nombre}`);
  }
  const acciones = puedeEditar && <span className="px-tplacc">
    <Boton variante="ghost" tamano="sm" icono="file-plus-2" onClick={() => setNueva(true)} title="Crear una plantilla con lo que tiene este informe">Guardar como plantilla</Boton>
    <BotonEnlace variante="ghost" tamano="sm" icono="settings-2" href={api.rutas.plantillasDe(modalidad)} target="_blank" rel="noopener">Administrar</BotonEnlace></span>;
  return (
    <section className="ck-card px-sec px-tpl">
      <h2 className="px-sec__t"><Icono n="layout-template" /> Plantillas rápidas{acciones}</h2>
      {!lista.length ? <p className="px-tplvacio ck-muted">No hay plantillas para {modalidad}{tipo ? ` · ${tipo}` : ''}.{puedeEditar && ' Puedes guardar este informe como plantilla cuando lo termines.'}</p> : <>
        <Alternar etiqueta="Clasificación" valor={clase} onCambiar={(v) => setClase(v as 'normal' | 'patologica')} className="px-tplclas"
          opciones={[{ valor: 'normal', etiqueta: `Normal · ${norm.length}`, icono: 'circle-check' }, { valor: 'patologica', etiqueta: `Patológica · ${pat.length}`, icono: 'triangle-alert' }]} />
        <div className="ck-chips px-tplchips">{actual.length ? actual.map((p) =>
          <button key={p.id} type="button" className={`ck-chip px-tplchip${marcada === p.id ? ' is-nueva' : ''}`} title={p.tipo || p.nombre} onClick={() => setVer(p)}><Icono n="file-text" /> {p.nombre}</button>)
          : <span className="ck-muted">No hay plantillas {clase === 'patologica' ? 'patológicas' : 'normales'} para este estudio.</span>}</div>
        {deModalidad && <p className="px-tplnota"><Icono n="info" /> No hay plantillas para «{tipo}»; se muestran las de {modalidad}.</p>}
      </>}
      <Modal abierto={!!ver} onCerrar={() => setVer(null)} titulo={ver?.nombre ?? ''} icono="file-text" tamano="lg"
        pie={<><Boton variante="ghost" onClick={() => setVer(null)}>Cerrar</Boton><Boton icono="check" onClick={() => ver && void aplicar(ver)}>Aplicar plantilla</Boton></>}>
        {ver && <div className="px-tplprev">
          <span className={`ck-tag ck-tag--${ver.clasificacion === 'patologica' ? 'warn' : 'ok'}`}><Icono n={ver.clasificacion === 'patologica' ? 'triangle-alert' : 'circle-check'} /> {ver.clasificacion === 'patologica' ? 'Patológica' : 'Normal'}</span>
          {SECCIONES_INFORME.filter((s) => !vacio(ver[s.k])).map((s) => <section key={s.k}><h5>{s.t}</h5><div className="px-html" dangerouslySetInnerHTML={{ __html: ver[s.k] }} /></section>)}
        </div>}
      </Modal>
      {nueva && <GuardarPlantilla modalidad={modalidad} tipo={tipo} clase={clase} textos={textos()} existentes={lista} onCerrar={() => setNueva(false)}
        alGuardar={(id, cl) => { setNueva(false); setClase(cl); setMarcada(id); recargar(); }} />}
    </section>
  );
}
