import { useState, type MutableRefObject } from 'react';
import { SECCIONES_INFORME, type PlantillaInformePacs, type SeccionInforme, type TextosInforme } from '@ecovita/shared';
import { Alternar, Boton, BotonEnlace, Icono, confirmar, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { SeccionPacs } from '../comun/Bloques';
import * as api from '../api';
import type { EditorPacsRef } from '../editor/EditorPacs';
import { GuardarPlantilla } from './GuardarPlantilla';
import { VistaPrevia } from './VistaPrevia';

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
  const acciones = puedeEditar && <span className="flex flex-wrap gap-2">
    <Boton variante="ghost" tamano="sm" icono="file-plus-2" onClick={() => setNueva(true)} title="Crear una plantilla con lo que tiene este informe">Guardar como plantilla</Boton>
    <BotonEnlace variante="ghost" tamano="sm" icono="settings-2" href={api.rutas.plantillasDe(modalidad)} target="_blank" rel="noopener">Administrar</BotonEnlace></span>;
  return (
    <SeccionPacs icono="layout-template" titulo="Plantillas rápidas" extra={acciones}>
      {!lista.length ? <p className="m-0 text-sm text-muted-foreground">No hay plantillas para {modalidad}{tipo ? ` · ${tipo}` : ''}.{puedeEditar && ' Puedes guardar este informe como plantilla cuando lo termines.'}</p> : <>
        <Alternar etiqueta="Clasificación" valor={clase} onCambiar={(v) => setClase(v as 'normal' | 'patologica')} className="justify-self-start"
          opciones={[{ valor: 'normal', etiqueta: `Normal · ${norm.length}`, icono: 'circle-check' }, { valor: 'patologica', etiqueta: `Patológica · ${pat.length}`, icono: 'triangle-alert' }]} />
        <div className="ck-chips">{actual.length ? actual.map((p) =>
          <button key={p.id} type="button" className={cn('ck-chip', marcada === p.id && 'ring-4 ring-primary/35')} title={p.tipo || p.nombre} onClick={() => setVer(p)}><Icono n="file-text" /> {p.nombre}</button>)
          : <span className="text-sm text-muted-foreground">No hay plantillas {clase === 'patologica' ? 'patológicas' : 'normales'} para este estudio.</span>}</div>
        {deModalidad && <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground"><Icono n="info" className="size-4" /> No hay plantillas para «{tipo}»; se muestran las de {modalidad}.</p>}
      </>}
      {ver && <VistaPrevia titulo={ver.nombre} subtitulo={`${ver.clasificacion === 'patologica' ? 'Patológica' : 'Normal'} · así quedaría el informe con esta plantilla`} nota="Con los datos de este estudio; todavía no se aplica."
        obtener={() => import('../pdf/archivo').then((m) => m.docVistaPrevia(estudioId, Object.fromEntries(SECCIONES_INFORME.map((s) => [s.k, ver[s.k] ?? ''])) as TextosInforme, firmante))}
        onCerrar={() => setVer(null)} acciones={<Boton variante="primary" icono="check" onClick={() => void aplicar(ver)}>Aplicar plantilla</Boton>} />}
      {nueva && <GuardarPlantilla modalidad={modalidad} tipo={tipo} clase={clase} textos={textos()} existentes={lista} onCerrar={() => setNueva(false)}
        alGuardar={(id, cl) => { setNueva(false); setClase(cl); setMarcada(id); recargar(); }} />}
    </SeccionPacs>
  );
}
