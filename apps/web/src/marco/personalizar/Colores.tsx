import { useState } from 'react';
import { COLORES_PZ, GRUPOS_PZ, TAM_PZ, type ClaveColorPz, type Preferencias, type TamPz } from '@ecovita/shared';
import { CampoColor, CampoSelect, Seccion } from './Campos';
import { Fondo } from './Fondos';

/**
 * Pestaña «Colores» del ejemplo de Carlos: Barra lateral, Barra superior y Panel, cada parámetro con su color (en vivo),
 * tamaños y animación del menú, y las imágenes de fondo del panel y de las demás páginas.
 */
const DEF: Record<ClaveColorPz, string> = {
  sbBg: '#ffffff', sbTx: '#334155', sbItem: 'transparent', sbHover: '#e8f0fb', sbActivo: '#1a66d6', sbSubTx: '#475569', sbSubBg: 'transparent', sbSubHover: '#e8f0fb',
  hdBg: '#ffffff', hdTx: '#0f172a', hdBtn: '#f1f5f9', hdBorde: '#e2e8f0', bg: '#f1f5f9', bgTx: '#0f172a', bg2: '#f1f5f9',
};
interface Props { prefs: Preferencias; cambiar: <K extends keyof Preferencias>(k: K, v: Preferencias[K]) => void }

export function Colores({ prefs, cambiar }: Props) {
  const [abierta, setAbierta] = useState<string>('sb');
  const color = (k: ClaveColorPz) => (v: string | undefined) => { const c = { ...prefs.colores }; if (v) c[k] = v; else delete c[k]; cambiar('colores', c); };
  const tam = (k: keyof TamPz) => (v: string) => cambiar('tam', { ...prefs.tam, [k]: v });
  const cuantos = (claves: ClaveColorPz[]) => claves.filter((k) => prefs.colores[k]).length;
  return (
    <div className="pz-colores">
      {GRUPOS_PZ.map((g) => (
        <Seccion key={g.k} titulo={g.t} abierta={abierta === g.k} onAlternar={() => setAbierta(abierta === g.k ? '' : g.k)}
          extra={cuantos(g.claves) > 0 ? <span className="pz-sec__n">{cuantos(g.claves)} cambiado{cuantos(g.claves) === 1 ? '' : 's'}</span> : undefined}>
          <div className="pz-grid">
            {g.claves.map((k) => <CampoColor key={k} etiqueta={COLORES_PZ[k]} valor={prefs.colores[k]} defecto={DEF[k]} onCambiar={color(k)} />)}
            {g.k === 'sb' && <>
              <CampoSelect etiqueta="Tamaño de texto de la barra lateral" valor={prefs.tam.sbTexto} opciones={TAM_PZ.sbTexto} onCambiar={tam('sbTexto')} />
              <CampoSelect etiqueta="Tamaño de íconos de la barra lateral" valor={prefs.tam.sbIcono} opciones={TAM_PZ.sbIcono} onCambiar={tam('sbIcono')} />
              <CampoSelect etiqueta="Espaciado del submenú" valor={prefs.tam.subEsp} opciones={TAM_PZ.subEsp} onCambiar={tam('subEsp')} />
              <CampoSelect etiqueta="Animación al pasar el ratón por el menú" valor={prefs.tam.anim} opciones={TAM_PZ.anim} onCambiar={tam('anim')} />
            </>}
          </div>
          {g.k === 'bg' && <>
            <p className="pz-nota">Cuando el fondo del panel sea oscuro, pon el texto del fondo claro (por ejemplo #ffffff) para que se lea bien.</p>
            <Fondo titulo="Imagen de fondo del panel" valor={prefs.fondo} onCambiar={(v) => cambiar('fondo', v)} />
            <Fondo titulo="Imagen de fondo de otras páginas" valor={prefs.fondoOtras} onCambiar={(v) => cambiar('fondoOtras', v)} />
          </>}
        </Seccion>
      ))}
    </div>
  );
}
