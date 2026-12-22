import { MODALIDADES_PACS, MODALIDAD_PACS, type ModalidadPacs } from '@ecovita/shared';
import { Alternar, Icono, Interruptor } from '@/kit';
import { Campo, Seleccion } from '@/components/ecognia/Campos';
import { cn } from '@/lib/utils';
import { SeccionPacs } from '../../comun/Bloques';
import { PUNTO_MOD } from '../../comun/clases';
import { sigla } from '../../comun/piezas';

/**
 * Datos de la plantilla: nombre, modalidad (fichas de un toque), tipo de estudio del catálogo de la modalidad —o
 * escrito a mano si no está—, clasificación y si está activa. El tipo decide en qué estudios aparece al redactar.
 */
export interface MetaPl { nombre: string; modalidad: ModalidadPacs; tipo: string; manual: boolean; clasificacion: 'normal' | 'patologica'; activa: boolean;
  /** inf-3b: id de la variante ligada (0 = ninguna). */ pareja: number }
export interface Candidata { id: number; nombre: string; tipo: string }
const OTRO = '__otro__', TODA = '__toda__', NINGUNA = '__ninguna__';
const FICHA = 'inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-border bg-muted px-4 text-xs font-bold text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-checked:border-primary aria-checked:bg-primary/10 aria-checked:text-foreground pointer-coarse:min-h-12 [&>svg]:size-4';
const AYUDA = 'text-xs text-muted-foreground';

export function Meta({ m, set, tipos, error, candidatas }: { m: MetaPl; set: (o: Partial<MetaPl>) => void; tipos: string[]; error: string; candidatas: Candidata[] }) {
  const otra = m.clasificacion === 'patologica' ? 'normal' : 'patológica';
  const enCat = tipos.includes(m.tipo), escrito = m.manual || (!!m.tipo && !enCat);
  return (
    <SeccionPacs icono="settings-2" titulo="Datos de la plantilla">
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <Campo etiqueta="Nombre de la plantilla" obligatorio className="sm:col-span-2" maxLength={120} value={m.nombre} placeholder="Ej.: Abdominal normal"
          error={error && !m.nombre.trim() ? error : null} onChange={(e) => set({ nombre: e.target.value })} />
        <div className="grid gap-2 sm:col-span-2"><span className="text-xs font-bold tracking-wide">Modalidad</span>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Modalidad">{MODALIDADES_PACS.map((x) => <button key={x} type="button" role="radio" aria-checked={m.modalidad === x}
            className={FICHA} title={MODALIDAD_PACS[x].l} onClick={() => set({ modalidad: x, tipo: '', manual: false })}>
            <Icono n={MODALIDAD_PACS[x].ico} /><i className={cn('size-2 rounded-full', PUNTO_MOD[x])} aria-hidden="true" />{sigla(x)}</button>)}</div></div>
        <div className="grid gap-2">
          <Seleccion etiqueta="Tipo de estudio" valor={escrito ? OTRO : m.tipo || TODA}
            onCambiar={(v) => set(v === OTRO ? { manual: true, tipo: enCat ? '' : m.tipo } : { manual: false, tipo: v === TODA ? '' : v })}
            opciones={[{ valor: TODA, etiqueta: 'Toda la modalidad (sin tipo)' }, ...tipos.map((t) => ({ valor: t, etiqueta: t })), { valor: OTRO, etiqueta: 'Otro (escribir)…' }]} />
          {escrito && <Campo maxLength={150} value={m.tipo} placeholder="Escribe el tipo de estudio…" aria-label="Tipo de estudio (escrito)" onChange={(e) => set({ tipo: e.target.value })} />}
          <small className={AYUDA}>{m.tipo ? 'Aparece al informar este tipo de estudio.' : 'Sin tipo, aparece en los estudios de la modalidad que no tengan plantillas propias.'}</small></div>
        <div className="grid gap-2"><span className="text-xs font-bold tracking-wide">Clasificación</span>
          <Alternar etiqueta="Clasificación" valor={m.clasificacion} className="justify-self-start" onCambiar={(v) => set({ clasificacion: v as MetaPl['clasificacion'], pareja: 0 })}
            opciones={[{ valor: 'normal', etiqueta: 'Normal', icono: 'circle-check' }, { valor: 'patologica', etiqueta: 'Patológica', icono: 'triangle-alert' }]} />
          <small className={AYUDA}>Así se agrupa en «Plantillas rápidas» del informe.</small></div>
        <div className="grid gap-2 sm:col-span-2">
          <Seleccion etiqueta={`Variante ${otra} ligada`} valor={m.pareja ? String(m.pareja) : NINGUNA} onCambiar={(v) => set({ pareja: v === NINGUNA ? 0 : Number(v) })}
            opciones={[{ valor: NINGUNA, etiqueta: 'Ninguna' }, ...candidatas.map((c) => ({ valor: String(c.id), etiqueta: c.tipo && c.tipo !== m.tipo ? `${c.nombre} · ${c.tipo}` : c.nombre }))]} />
          <small className={AYUDA}>{candidatas.length ? `En el informe se pasa a la variante ${otra} con un toque y se conserva lo ya llenado en los campos.`
            : `No hay plantillas ${otra}s de esta modalidad para ligar.`}</small></div>
        <Interruptor etiqueta={<>Activa <small className="text-muted-foreground">· visible al redactar informes</small></>} checked={m.activa} onChange={(e) => set({ activa: e.target.checked })} />
      </div>
    </SeccionPacs>
  );
}
