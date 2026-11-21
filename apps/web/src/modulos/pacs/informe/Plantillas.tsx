import { useState, type MutableRefObject } from 'react';
import { SECCIONES_INFORME, type PlantillaInformePacs, type SeccionInforme, type TextosInforme } from '@ecovita/shared';
import { Boton, BotonEnlace, Icono, confirmar, toast } from '@/kit';
import * as api from '../api';
import type { EditorPacsRef } from '../editor/EditorPacs';
import { GuardarPlantilla } from './GuardarPlantilla';
import { VistaPrevia } from './VistaPrevia';
import { SegColor } from '../plantillas/Filtros';

/**
 * Plantillas rápidas (PacsInforme.renderBarra del CRM): las del tipo de estudio (o las de la modalidad si no hay),
 * separadas en Normal (verde) / Patológica (ámbar) con su conteo. Un clic abre la vista previa como documento (el mismo
 * PDF del informe, con los datos de este estudio y el texto de la plantilla); «Aplicar» reemplaza las secciones que la
 * plantilla trae (avisa si pisa lo ya escrito). «Guardar como plantilla» y «Administrar» para quien puede editar.
 */
interface P { estudioId: number; firmante: number | null; lista: PlantillaInformePacs[]; deModalidad: boolean; modalidad: string; tipo: string; puedeEditar: boolean;
  editores: MutableRefObject<Partial<Record<SeccionInforme, EditorPacsRef | null>>>; textos: () => TextosInforme; alAplicar: (id: number) => void; recargar: () => void }
const vacio = (h: string) => !h || h.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').trim() === '';

export function Plantillas({ estudioId, firmante, lista, deModalidad, modalidad, tipo, puedeEditar, editores, textos, alAplicar, recargar }: P) {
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
        <SegColor etiqueta="Clasificación" valor={clase} onCambiar={(v) => setClase(v as 'normal' | 'patologica')} className="px-tplclas"
          opciones={[{ v: 'normal', t: 'Normal', ico: 'circle-check', k: '#059669', n: norm.length }, { v: 'patologica', t: 'Patológica', ico: 'triangle-alert', k: '#d97706', n: pat.length }]} />
        <div className="ck-chips px-tplchips">{actual.length ? actual.map((p) =>
          <button key={p.id} type="button" className={`ck-chip px-tplchip${marcada === p.id ? ' is-nueva' : ''}`} title={p.tipo || p.nombre} onClick={() => setVer(p)}><Icono n="file-text" /> {p.nombre}</button>)
          : <span className="ck-muted">No hay plantillas {clase === 'patologica' ? 'patológicas' : 'normales'} para este estudio.</span>}</div>
        {deModalidad && <p className="px-tplnota"><Icono n="info" /> No hay plantillas para «{tipo}»; se muestran las de {modalidad}.</p>}
      </>}
      {ver && <VistaPrevia titulo={ver.nombre} subtitulo={`${ver.clasificacion === 'patologica' ? 'Patológica' : 'Normal'} · así quedaría el informe con esta plantilla`} nota="Con los datos de este estudio; todavía no se aplica."
        obtener={() => import('../pdf/archivo').then((m) => m.docVistaPrevia(estudioId, Object.fromEntries(SECCIONES_INFORME.map((s) => [s.k, ver[s.k] ?? ''])) as TextosInforme, firmante))}
        onCerrar={() => setVer(null)} acciones={<Boton variante="primary" icono="check" onClick={() => void aplicar(ver)}>Aplicar plantilla</Boton>} />}
      {nueva && <GuardarPlantilla modalidad={modalidad} tipo={tipo} clase={clase} textos={textos()} existentes={lista} onCerrar={() => setNueva(false)}
        alGuardar={(id, cl) => { setNueva(false); setClase(cl); setMarcada(id); recargar(); }} />}
    </section>
  );
}
