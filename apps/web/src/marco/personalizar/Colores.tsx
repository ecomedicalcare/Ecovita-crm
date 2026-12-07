import { useState } from 'react';
import { COLORES_PZ, GRUPOS_PZ, TAM_PZ, type ClaveColorPz, type Preferencias, type TamPz } from '@ecovita/shared';
import { CampoColor, CampoSelect, Seccion, type AvisoContraste } from './Campos';
import { contraste, legibleConBlanco, textoLegible } from './estilos';
import { Fondo } from './Fondos';
import { Grilla, Nota } from './piezas';

/**
 * Pestaña «Colores» del ejemplo de Carlos: Barra lateral, Barra superior y Panel, cada parámetro con su color (en vivo),
 * tamaños y animación del menú, y las imágenes de fondo del panel y de las demás páginas.
 */
/** Lo que hoy pone la paleta elegida (claro u oscuro): se muestra como referencia «(paleta)» en cada campo. */
function defectos(): Record<ClaveColorPz, string> {
  const c = getComputedStyle(document.documentElement);
  const v = (n: string, d: string) => c.getPropertyValue(n).trim() || d;
  const oscuro = document.documentElement.dataset.theme === 'dark';
  const card = v('--ck-card', oscuro ? '#1e293b' : '#ffffff'), tx = v('--ck-text', oscuro ? '#e2e8f0' : '#0f172a');
  const tinte = v('--eco-tint', '#e8f0fb'), fondo = v('--body-bg', oscuro ? '#0f172a' : '#f1f5f9'), linea = v('--ck-line', '#e2e8f0');
  return {
    sbBg: card, sbTx: oscuro ? '#cbd5e1' : '#334155', sbItem: 'transparent', sbHover: tinte, sbActivo: v('--eco-acc', '#1a66d6'),
    sbSubTx: oscuro ? '#94a3b8' : '#475569', sbSubBg: 'transparent', sbSubHover: tinte,
    hdBg: card, hdTx: tx, hdBtn: v('--ck-soft', '#f1f5f9'), hdBorde: linea, bg: fondo, bg2: fondo,
    acc: v('--eco-g1', '#1a66d6'), acc2: v('--eco-g2', '#0a7f89'),
  };
}
/** Texto → su fondo (si el fondo es transparente, el de la barra). */
const PARES: Partial<Record<ClaveColorPz, [ClaveColorPz, string, ClaveColorPz?]>> = {
  sbTx: ['sbBg', 'la barra lateral'], sbSubTx: ['sbSubBg', 'el submenú', 'sbBg'], hdTx: ['hdBg', 'la barra superior'],
};
const SENALAR: ClaveColorPz[] = ['sbHover', 'sbSubHover'];
interface Props { prefs: Preferencias; cambiar: <K extends keyof Preferencias>(k: K, v: Preferencias[K]) => void }

export function Colores({ prefs, cambiar }: Props) {
  const DEF = defectos();
  const [abierta, setAbierta] = useState<string>('sb');
  const color = (k: ClaveColorPz) => (v: string | undefined) => { const c = { ...prefs.colores }; if (v) c[k] = v; else delete c[k]; cambiar('colores', c); };
  const tam = (k: keyof TamPz) => (v: string) => cambiar('tam', { ...prefs.tam, [k]: v });
  const val = (k: ClaveColorPz) => prefs.colores[k] ?? DEF[k];
  /** Solo se avisa si la persona cambió el texto o su fondo, y el par no llega a 4.5:1. */
  const aviso = (k: ClaveColorPz): AvisoContraste | undefined => {
    // Fondo del activo: su texto es blanco u oscuro (el que más se lea); si ni así llega, se oscurece el tono
    if (k === 'sbActivo') {
      const f = prefs.colores.sbActivo, r = f ? contraste(textoLegible(f), f) : 99;
      return f && r < 4.5 ? { ratio: r, que: 'El texto del menú activo no se lee bien', ajustar: () => color(k)(legibleConBlanco(f)) } : undefined;
    }
    const par = PARES[k]; if (!par) return;
    const [kf, sobre, kRes] = par;
    if (!prefs.colores[k] && !prefs.colores[kf] && !(kRes && prefs.colores[kRes])) return;
    const fondo = val(kf) === 'transparent' && kRes ? val(kRes) : val(kf), r = contraste(val(k), fondo);
    return r < 4.5 ? { ratio: r, que: `No se lee bien sobre ${sobre}`, ajustar: () => color(k)(textoLegible(fondo)) } : undefined;
  };
  const cuantos = (claves: ClaveColorPz[]) => claves.filter((k) => prefs.colores[k]).length;
  return (
    <div className="flex flex-col gap-3">
      {GRUPOS_PZ.map((g) => (
        <Seccion key={g.k} titulo={g.t} abierta={abierta === g.k} onAlternar={() => setAbierta(abierta === g.k ? '' : g.k)}
          extra={cuantos(g.claves) > 0 ? <span className="rounded-full bg-primary/15 px-2 py-0.5 text-2xs font-extrabold">{cuantos(g.claves)} cambiado{cuantos(g.claves) === 1 ? '' : 's'}</span> : undefined}>
          <Grilla>
            {g.claves.map((k) => { const c = <CampoColor key={k} etiqueta={COLORES_PZ[k]} valor={prefs.colores[k]} defecto={DEF[k]} onCambiar={color(k)} aviso={aviso(k)} />;
              // Lo que solo se ve al señalar con el mouse no se ofrece en pantallas táctiles
              return SENALAR.includes(k) ? <div key={k} className="pointer-coarse:hidden">{c}</div> : c; })}
            {g.k === 'sb' && <>
              <CampoSelect etiqueta="Tamaño de texto de la barra lateral" valor={prefs.tam.sbTexto} opciones={TAM_PZ.sbTexto} onCambiar={tam('sbTexto')} />
              <CampoSelect etiqueta="Tamaño de íconos de la barra lateral" valor={prefs.tam.sbIcono} opciones={TAM_PZ.sbIcono} onCambiar={tam('sbIcono')} />
              <CampoSelect etiqueta="Espaciado del submenú" valor={prefs.tam.subEsp} opciones={TAM_PZ.subEsp} onCambiar={tam('subEsp')} />
              <div className="pointer-coarse:hidden"><CampoSelect etiqueta="Animación al señalar el menú" valor={prefs.tam.anim} opciones={TAM_PZ.anim} onCambiar={tam('anim')} /></div>
            </>}
          </Grilla>
          {g.k === 'cp' && <Nota className="mt-3">Pinta solo los botones principales (Guardar, Nuevo…), el ícono de cada módulo y el selector activo, en degradado del primer al segundo color.</Nota>}
          {g.k === 'bg' && <>
            <Nota className="mt-3">Solo cambia el fondo detrás de las tarjetas: el texto, los contenedores y la corriente de fondo se quedan como están. Elige un tono suave para que se lea bien.</Nota>
            <Fondo titulo="Imagen de fondo del panel" valor={prefs.fondo} onCambiar={(v) => cambiar('fondo', v)} />
            <Fondo titulo="Imagen de fondo de otras páginas" valor={prefs.fondoOtras} onCambiar={(v) => cambiar('fondoOtras', v)} />
          </>}
        </Seccion>
      ))}
    </div>
  );
}
