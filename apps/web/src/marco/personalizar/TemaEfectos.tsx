import type { ReactNode } from 'react';
import type { Preferencias } from '@ecovita/shared';
import { Boton, Icono, toast } from '@/kit';
import { CorrienteCfg } from './CorrienteCfg';
import { FilaInterruptor } from './Campos';
import { ELEGIDA, Muestras, Opcion, Opciones, Titulo } from './piezas';

/** Pestaña «Tema y paleta»: lo que ya tenía Personalizar (claro/oscuro, paleta base, Clásico marino, barra, densidad, contenedor y efectos). */
const PALS: [Preferencias['paleta'], string, string[]][] = [
  ['ecognia', 'Ecognia', ['#0d9488', '#38bdf8', '#4f46e5']], ['bruma', 'Bruma', ['#3f8f89', '#9cc9d6', '#5a7cc0']], ['marea', 'Marea', ['#0d9488', '#0ea5e9', '#0369a1']],
  ['aurora', 'Aurora', ['#7c3aed', '#4f46e5', '#14b8a6']],
  ['cielo', 'Cielo y aguamarina', ['#1a66d6', '#0a7f89', '#7fb4ff']], ['marca', 'Marca de la clínica', ['#093b60', '#009ca6', '#e0705a']],
  ['clinica', 'Clínica', ['#0d9488', '#14b8a6', '#6366f1']], ['salvia', 'Salvia', ['#2f6b52', '#8fcfae', '#e6a23c']],
  ['sereno', 'Sereno', ['#1e5b7a', '#7fb8d8', '#e08a5c']], ['crepusculo', 'Crepúsculo', ['#1c2541', '#5bc0de', '#d97706']],
];
const EFECTOS: [keyof Preferencias, string, string][] = [['corriente', 'Corriente de fondo', 'Luz suave que fluye detrás del vidrio'], ['movimiento', 'Movimiento', 'Animaciones y rebotes'],
  ['vidrio', 'Transparencia', 'Vidrio esmerilado; apágalo en equipos lentos']];
interface Props { prefs: Preferencias; cambiar: <K extends keyof Preferencias>(k: K, v: Preferencias[K], extra?: Partial<Preferencias>) => void }

export function TemaEfectos({ prefs, cambiar }: Props) {
  const marino = prefs.paleta === 'marino';
  const op = (on: boolean, fn: () => void, hijo: ReactNode, l: string, badge?: string) => (
    <Opcion on={on} insignia={badge} onClick={fn}>{hijo}<span>{l}</span></Opcion>);
  const sw = (c: string[]) => <Muestras colores={c} />;
  return (
    <div className="flex flex-col gap-2">
      <Titulo>Modo</Titulo>
      <Opciones>{([['light', 'Claro', 'sun'], ['dark', 'Oscuro', 'moon'], ['auto', 'Automático', 'sun-moon']] as const).map(([v, l, ic]) => op(prefs.tema === v, () => cambiar('tema', v), <Icono n={ic} />, l))}</Opciones>
      <Titulo>Paleta base</Titulo>
      <Opciones>{PALS.map(([v, l, c]) => <span key={v} className="contents">{op(prefs.paleta === v, () => cambiar('paleta', v, marino && prefs.sidebar === 'marino' ? { sidebar: 'vidrio' } : {}), sw(c), l, v === prefs.paleta_defecto ? 'Predeterminada' : undefined)}</span>)}</Opciones>
      {!marino && prefs.paleta !== prefs.paleta_defecto && <Boton variante="ghost" tamano="sm" className="self-start" onClick={() => { cambiar('paleta_defecto', prefs.paleta as Preferencias['paleta_defecto']); toast('ok', 'Paleta predeterminada guardada'); }}>
        <Icono n="star" /> Usar «{PALS.find(([v]) => v === prefs.paleta)?.[1]}» como predeterminada</Boton>}
      <button type="button" aria-pressed={marino} className={`flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-card p-3 text-left text-foreground outline-none hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50 ${ELEGIDA}`} onClick={() => cambiar('paleta', 'marino', { sidebar: 'marino' })}>
        <span className="size-10 flex-none rounded-md bg-linear-to-b from-marino-1 to-marino-2" /><span><b className="text-sm">Clásico marino</b><small className="block text-xs text-muted-foreground">La barra lateral azul marino de siempre; en oscuro, todo en la familia marina.</small></span></button>
      <Titulo>Barra lateral</Titulo>
      <Opciones>{op(!marino && prefs.sidebar === 'vidrio', () => cambiar('sidebar', 'vidrio'), sw(['#ffffff', '#eef4fb']), 'Vidrio claro')}{op(marino || prefs.sidebar === 'marino', () => cambiar('sidebar', 'marino'), sw(['#1a2f4d', '#0f1f33']), 'Azul marino')}</Opciones>
      <Titulo>Módulo activo en el menú</Titulo>
      <Opciones>{op(prefs.sb_activo !== 'paleta' && prefs.sb_activo !== 'boton', () => cambiar('sb_activo', 'suave'), <Icono n="circle-dot" />, 'Tinte suave')}{op(prefs.sb_activo === 'paleta', () => cambiar('sb_activo', 'paleta'), <Icono n="square" />, 'Color de la paleta')}{op(prefs.sb_activo === 'boton', () => cambiar('sb_activo', 'boton'), <Icono n="sparkles" />, 'Degradado del botón')}</Opciones>
      <Titulo>Densidad y contenedor</Titulo>
      <Opciones>{([['compacta', 'Compacta'], ['comoda', 'Cómoda'], ['amplia', 'Amplia']] as const).map(([v, l]) => op(prefs.densidad === v, () => cambiar('densidad', v), <Icono n="rows-3" />, l))}
        {op(prefs.contenedor === 'fluido', () => cambiar('contenedor', 'fluido'), <Icono n="maximize-2" />, 'Fluido')}{op(prefs.contenedor === 'encajado', () => cambiar('contenedor', 'encajado'), <Icono n="minimize-2" />, 'Encajado')}</Opciones>
      <Titulo>Tamaño</Titulo>
      <Opciones>{op(prefs.tamano !== 'grande', () => cambiar('tamano', 'normal'), <Icono n="type" />, 'Normal')}{op(prefs.tamano === 'grande', () => cambiar('tamano', 'grande'), <Icono n="zoom-in" />, 'Grande')}</Opciones>
      <Titulo>Efectos</Titulo>
      {EFECTOS.map(([k, t, d]) => <FilaInterruptor key={k} titulo={t} detalle={d} activo={!!prefs[k]} onCambiar={(v) => cambiar(k, v as never)} />)}
      {prefs.corriente && <CorrienteCfg prefs={prefs} cambiar={cambiar} />}
    </div>
  );
}
