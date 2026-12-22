import { Alternar, Icono, Interruptor } from '@/kit';
import { HOJAS, capacidad } from './motor/hoja';
import type { Calidad, Estilo, Fondo, Formato } from './motor/tipos';
import type { Collage } from './useCollage';
import { cn } from '@/lib/utils';
import { COLOR, CONTROLES, ESTILO, REJ_ESTILOS, RANGO } from './clases';

/**
 * Panel de ajustes del collage por secciones (como el CRM · RONDA 38b): estilo, hoja (formato, orientación y medida
 * propia), espacios, marco de cada imagen, fondo, disposición (completa/rellenar, numerar, mezclar, esquina) y calidad.
 */
const ESTILOS: [Estilo, string, string, string][] = [
  ['cuadricula', 'grid-3x3', 'Cuadrícula', 'Filas y columnas parejas'], ['mosaico', 'layout-dashboard', 'Mosaico', 'Una grande y el resto alrededor, estilo Picasa'],
  ['marco', 'frame', 'Marco de mosaico', 'Una al centro y el resto alrededor'], ['pila', 'gallery-horizontal-end', 'Pila de imágenes', 'Fotos sueltas con leve giro'],
  ['contacto', 'book-image', 'Hoja de contacto', 'Miniaturas numeradas con su pie'], ['libre', 'move', 'Layout libre', 'Mueve, redimensiona y alinea cada imagen a mano'],
];
const FONDOS: [Fondo, string][] = [['blanco', 'Blanco'], ['negro', 'Negro'], ['gris', 'Gris'], ['personalizado', 'Color'], ['transparente', 'Sin fondo']];
const Rango = ({ l, v, min, max, fn }: { l: string; v: number; min: number; max: number; fn: (n: number) => void }) => (
  <label className={RANGO}><span>{l} <b>{v}</b></span><input type="range" className="min-w-0 flex-1 accent-primary" min={min} max={max} value={v} onChange={(e) => fn(Number(e.target.value))} /></label>);

export function Controles({ c }: { c: Collage }) {
  const r = c.r, p = c.poner, cap = capacidad(r.estilo, r);
  return (
    <div className={CONTROLES}>
      <section><h4>Estilo</h4><div className={REJ_ESTILOS} role="radiogroup" aria-label="Estilo del collage">
        {ESTILOS.map(([k, ic, l, d]) => <button key={k} type="button" role="radio" aria-checked={r.estilo === k} className={ESTILO} title={d} onClick={() => (k === 'libre' ? c.entrarLibre() : p({ estilo: k, libre: null }))}>
          <Icono n={ic} /><b>{l}</b></button>)}</div>
        {r.estilo !== 'libre' ? <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm" onClick={c.entrarLibre} title="Convierte esta disposición en un Layout libre para retocarla"><Icono n="move" /> Ajustar manualmente</button>
          : <small className="text-xs text-muted-foreground">Una sola hoja, hasta 16 imágenes. «Restablecer automático» vuelve al estilo de antes.</small>}</section>
      <section><h4>Hoja</h4>
        <label className="ck-field"><span className="ck-label">Formato</span><select className="ck-select" value={r.formato} onChange={(e) => p({ formato: e.target.value as Formato })}>
          {Object.entries(HOJAS).map(([k, h]) => <option key={k} value={k}>{h.l}</option>)}<option value="personalizado">Personalizado (mm)</option></select></label>
        {r.formato === 'personalizado' && <div className="grid grid-cols-2 gap-2">
          <label className="ck-field"><span className="ck-label">Ancho (mm)</span><input type="number" className="ck-input" min={50} max={600} value={r.personalizado.w_mm} onChange={(e) => p({ personalizado: { ...r.personalizado, w_mm: Math.min(600, Math.max(50, Number(e.target.value) || 50)) } })} /></label>
          <label className="ck-field"><span className="ck-label">Alto (mm)</span><input type="number" className="ck-input" min={50} max={600} value={r.personalizado.h_mm} onChange={(e) => p({ personalizado: { ...r.personalizado, h_mm: Math.min(600, Math.max(50, Number(e.target.value) || 50)) } })} /></label></div>}
        <Alternar etiqueta="Orientación" valor={r.orientacion} onCambiar={(v) => p({ orientacion: v as 'horizontal' | 'vertical' })}
          opciones={[{ valor: 'horizontal', etiqueta: 'Horizontal', icono: 'rectangle-horizontal' }, { valor: 'vertical', etiqueta: 'Vertical', icono: 'rectangle-vertical' }]} />
        {r.estilo !== 'libre' && <small className="text-xs text-muted-foreground">Hasta {cap} imágenes por hoja con este estilo; las demás van en otra página.</small>}</section>
      <section><h4>Espacios</h4><Rango l="Entre imágenes" v={r.espaciado} min={0} max={60} fn={(n) => p({ espaciado: n })} /><Rango l="Margen de la hoja" v={r.margen} min={0} max={80} fn={(n) => p({ margen: n })} /></section>
      <section><h4>Marco de cada imagen</h4><Rango l="Borde" v={r.borde} min={0} max={30} fn={(n) => p({ borde: n })} />
        {r.borde > 0 && <label className={COLOR}><span>Color del borde</span><input type="color" value={r.bordeColor} onChange={(e) => p({ bordeColor: e.target.value })} /></label>}
        <Rango l="Esquinas redondeadas" v={r.radio} min={0} max={60} fn={(n) => p({ radio: n })} />
        <Interruptor checked={r.sombra} onChange={(e) => p({ sombra: e.target.checked })} etiqueta="Sombra" /></section>
      <section><h4>Fondo</h4><div className="flex flex-wrap gap-1">{FONDOS.map(([k, l]) => <button key={k} type="button" className={cn('ck-chip', r.fondo === k && 'is-active')} aria-pressed={r.fondo === k} onClick={() => p({ fondo: k })}>{l}</button>)}</div>
        {r.fondo === 'personalizado' && <label className={COLOR}><span>Color de fondo</span><input type="color" value={r.fondoColor} onChange={(e) => p({ fondoColor: e.target.value })} /></label>}</section>
      <section><h4>Disposición</h4>
        <Alternar etiqueta="Ajuste de las imágenes" valor={r.ajuste} onCambiar={(v) => p({ ajuste: v as 'completa' | 'rellenar' })}
          opciones={[{ valor: 'completa', etiqueta: 'Completas' }, { valor: 'rellenar', etiqueta: 'Rellenar' }]} />
        <small className="text-xs text-muted-foreground">{r.ajuste === 'completa' ? 'Cada imagen entera, sin recortar.' : 'Llenan su espacio recortando lo mínimo.'}</small>
        {r.estilo !== 'contacto' && <Interruptor checked={r.numerar} onChange={(e) => p({ numerar: e.target.checked })} etiqueta="Numerar las imágenes" />}
        {r.estilo !== 'contacto' && r.estilo !== 'pila' && !!c.info.lado && <Interruptor checked={r.rotLado} onChange={(e) => p({ rotLado: e.target.checked })} etiqueta="Rótulo con el lado del estudio" />}
        {r.estilo !== 'contacto' && r.estilo !== 'pila' && <Interruptor checked={r.rotFecha} onChange={(e) => p({ rotFecha: e.target.checked })} etiqueta="Rótulo con la fecha" />}
        {(r.estilo === 'mosaico' || r.estilo === 'pila') && <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm" onClick={() => p({ semilla: Math.floor(Math.random() * 1e6) + 1 })}><Icono n="shuffle" /> Mezclar</button>}
        {r.estilo === 'mosaico' && <label className="ck-field"><span className="ck-label">La grande va</span><select className="ck-select" value={r.esquina} onChange={(e) => p({ esquina: e.target.value as typeof r.esquina })}>
          <option value="bi">Abajo a la izquierda</option><option value="bd">Abajo a la derecha</option><option value="ai">Arriba a la izquierda</option><option value="ad">Arriba a la derecha</option></select></label>}
        {r.estilo === 'contacto' && <div className="flex flex-wrap gap-1">{([['num', 'N.º'], ['nombre', 'Nombre'], ['modalidad', 'Modalidad'], ['fecha', 'Fecha'], ['encabezado', 'Encabezado']] as const).map(([k, l]) =>
          <button key={k} type="button" className={cn('ck-chip', r.contacto[k] && 'is-active')} aria-pressed={r.contacto[k]} onClick={() => p({ contacto: { ...r.contacto, [k]: !r.contacto[k] } })}>{l}</button>)}</div>}</section>
      <section><h4>Calidad de la lámina</h4>
        <Alternar etiqueta="Calidad" valor={String(r.calidad)} onCambiar={(v) => p({ calidad: (v === 'nativa' ? 'nativa' : Number(v)) as Calidad })}
          opciones={[{ valor: 'nativa', etiqueta: 'Nativa' }, { valor: '300', etiqueta: '300 ppp' }, { valor: '200', etiqueta: '200 ppp' }]} />
        <small className="text-xs text-muted-foreground">{r.calidad === 'nativa' ? 'Conserva los píxeles reales de las imágenes: no se pixelan.' : 'Tamaño fijo por la hoja impresa (archivo más liviano).'}</small></section>
      <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm" onClick={c.restablecer}><Icono n="rotate-ccw" /> Restablecer ajustes</button>
    </div>
  );
}
