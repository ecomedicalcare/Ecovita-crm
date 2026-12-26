import { useRef, useState } from 'react';
import type { AjustesTurnos, DatosTurnos, LlamadoTv, OpcionesTv } from '@ecovita/shared';
import { Boton, BotonEnlace, Campo, CampoNumero, Interruptor, Rotulo, Seleccion } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { Deslizador } from '@/components/ecognia/Flotantes';
import { Insignia } from '@/components/ecognia/Insignias';
import { activar, ding, decir, textoAnuncio } from '@/modulos/agenda/tv/audio';
import * as api from '../api';
import { Fila, srcImg } from '../empresa/piezas';
import type { BorradorTv } from './useBorradorTv';
import { AYUDA, BOTONES, CAMBIO, CAMPOS_3, CHIPS, NOTA } from '../clases';

/** Panel de una pestaña: sus bloques apilados con 16 px entre ellos. */
const PANEL = 'flex min-w-0 flex-col gap-4';

/**
 * Pantalla de turnos › Pantalla y › Llamado y voz (RONDA 12b/12c/44): encabezado, título, cómo se muestra el paciente,
 * mensaje, refresco, logo (el de fondos oscuros de Mi empresa), qué se muestra y «Fuera de horario»; timbre, voz con variables, repetir, velocidad,
 * aviso, «Escuchar aquí» (con datos de ejemplo) y el llamado de prueba a la pantalla.
 */
type P = { t: BorradorTv; d: DatosTurnos; logo: string | null };
const VARS: [string, string][] = [['{turno}', '{turno} número'], ['{nombre}', '{nombre} paciente'], ['{medico}', '{medico} «la doctora …»'], ['{estudio}', '{estudio}']];

export function Pantalla({ t, d, logo }: P) {
  const a = t.aj!;
  const txt = (k: 'tv_titulo' | 'tv_mensaje', etiqueta: string, ayuda: string, max: number, ph: string) => (
    <Campo etiqueta={etiqueta} ayuda={ayuda} claseEntrada={t.cambios.includes(k) ? CAMBIO : undefined} maxLength={max} placeholder={ph} value={a[k]} onChange={(e) => t.poner(k, e.target.value)} />);
  return (
    <div className={PANEL}>
      <Fila titulo={<>Fuera de horario <Insignia tono="info">Nuevo</Insignia></>} desc={<>Si no hay nadie en la sala y la clínica está cerrada, la pantalla muestra «Cerrado · abrimos {d.abre ?? '…'}» y baja el brillo.</>}>
        <Interruptor checked={a.tv_fuera_horario} onChange={(e) => t.poner('tv_fuera_horario', e.target.checked)} aria-label="Fuera de horario" /></Fila>
      <div className={CAMPOS_3}>
        <Seleccion etiqueta="Encabezado" ayuda="Si eliges logo y no hay ninguno cargado, se muestra el nombre" valor={a.tv_cabecera} onCambiar={(v) => t.poner('tv_cabecera', v as AjustesTurnos['tv_cabecera'])}
          opciones={[{ valor: 'logo', etiqueta: 'Solo el logo' }, { valor: 'nombre', etiqueta: 'Solo el nombre del centro' }, { valor: 'ambos', etiqueta: 'Logo y nombre' }]} />
        {txt('tv_titulo', 'Título de la pantalla', 'Ej.: Turnos, Turnos pendientes, Sala de espera', 60, 'Turnos')}
        <Seleccion etiqueta="Cómo se muestra el paciente" ayuda="La pantalla se ve desde toda la sala. Con «Solo iniciales» la voz dice solo el turno" valor={a.tv_nombre_modo} onCambiar={(v) => t.poner('tv_nombre_modo', v as AjustesTurnos['tv_nombre_modo'])}
          opciones={[{ valor: 'nombre_apellido', etiqueta: 'Nombre y apellido (María Pérez)' }, { valor: 'completo', etiqueta: 'Nombre completo' }, { valor: 'iniciales', etiqueta: 'Solo iniciales (M. P.)' }]} />
        {txt('tv_mensaje', 'Mensaje bajo el título', 'Déjalo vacío para no mostrar mensaje', 160, '')}
        <CampoNumero etiqueta="Actualizar cada" unidad="s" ayuda="Entre 3 y 60. Con 3–5 s el llamado sale casi al instante" min={3} max={60} valor={a.tv_refresco} onCambiar={(v) => t.poner('tv_refresco', Number(v))} />
        {/* logo-2 (Carlos 13-dic-2026): la TV usa el «logo para fondos oscuros» de Mi empresa; aquí solo se ve. */}
        <div className="flex min-w-0 flex-col gap-2"><Rotulo>Logo de la pantalla</Rotulo>
          <div className="flex min-w-0 flex-wrap items-start gap-4"><div className="grid h-20 w-32 flex-none place-items-center rounded-xl border border-cfg-oscuro-borde bg-cfg-oscuro p-2 [&_img]:max-h-full [&_img]:max-w-full [&_img]:object-contain">{logo ? <img src={srcImg(logo)!} alt="Logo de la pantalla" /> : <span className="text-cfg-oscuro-texto">—</span>}</div>
            <div className="flex min-w-0 flex-1 basis-40 flex-col items-start gap-2">{d.puedeLogo && <BotonEnlace variante="ghost" tamano="sm" icono="image" href="/configuracion/empresa?s=identidad">Cambiar en Mi empresa</BotonEnlace>}
              <small className={AYUDA}>Es el «logo para fondos oscuros» de Mi empresa › Identidad en documentos; sin él, el principal. Para no mostrarlo, elige «Solo el nombre» en Encabezado.{!d.puedeLogo && ' Lo cambia quien administra Mi empresa.'}</small></div></div></div>
      </div>
      <Fila titulo="Mostrar el estudio" desc="Debajo del nombre, el estudio que se va a realizar"><Interruptor checked={a.tv_mostrar_estudio} onChange={(e) => t.poner('tv_mostrar_estudio', e.target.checked)} aria-label="Mostrar el estudio" /></Fila>
      <Fila titulo="Mostrar el médico" desc="Con quién pasa el paciente (Dr./Dra.). También lo dice la voz"><Interruptor checked={a.tv_mostrar_medico} onChange={(e) => t.poner('tv_mostrar_medico', e.target.checked)} aria-label="Mostrar el médico" /></Fila>
      <Fila titulo="Mostrar número de turno" desc="T-01, T-02… se asigna al marcar la llegada y no cambia; es el mismo del ticket impreso"><Interruptor checked={a.tv_mostrar_turno} onChange={(e) => t.poner('tv_mostrar_turno', e.target.checked)} aria-label="Mostrar número de turno" /></Fila>
    </div>
  );
}

export function Voz({ t, d }: P) {
  const a = t.aj!, ref = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const ej: LlamadoTv = { s: 0, edad: 0, n: 7, nombre: 'María Pérez', medicoVoz: 'la doctora Ana Pérez', estudio: 'Sonografía abdominal' } as LlamadoTv;
  const dice = textoAnuncio(ej, { vozTexto: a.tv_voz_texto, nombreModo: a.tv_nombre_modo } as OpcionesTv);
  const insertar = (v: string) => {
    const el = ref.current, i = el?.selectionStart ?? a.tv_voz_texto.length, f = el?.selectionEnd ?? i;
    t.poner('tv_voz_texto', (a.tv_voz_texto.slice(0, i) + v + a.tv_voz_texto.slice(f)).slice(0, 200));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(i + v.length, i + v.length); });
  };
  const escuchar = async () => { activar(); if (a.tv_sonido) { ding(); await new Promise((r) => setTimeout(r, 1100)); } for (let i = 0; i < a.tv_voz_repetir; i++) await decir(dice, a.tv_voz_velocidad); };
  const prueba = async () => { try { setMsg((await api.pruebaTurnos()).msg); } catch (e) { setMsg((e as Error).message); } };
  return (
    <div className={PANEL}>
      <p className={NOTA}>Cada vez que en la Agenda (vista «Sala de espera») se pulsa «Llamar» o «Volver a llamar», la pantalla muestra el turno en grande, suena el timbre y lo anuncia la voz.</p>
      <Fila titulo="Timbre al llamar" desc="Tres notas que se oyen en toda la sala, antes de la voz"><Interruptor checked={a.tv_sonido} onChange={(e) => t.poner('tv_sonido', e.target.checked)} aria-label="Timbre al llamar" /></Fila>
      <Fila titulo="Anunciar por voz" desc="Lee en voz alta el texto de abajo. Al abrir la pantalla hay que tocarla una vez (u OK en el control del TV) para permitir el sonido">
        <Interruptor checked={a.tv_voz} onChange={(e) => t.poner('tv_voz', e.target.checked)} aria-label="Anunciar por voz" /></Fila>
      <Campo ref={ref} etiqueta="Lo que dice la voz" claseEntrada={t.cambios.includes('tv_voz_texto') ? CAMBIO : undefined} maxLength={200} value={a.tv_voz_texto} onChange={(e) => t.poner('tv_voz_texto', e.target.value)} />
      <div className={CHIPS} role="group" aria-label="Insertar en lo que dice la voz">{VARS.map(([v, l]) => <Chip key={v} onClick={() => insertar(v)}>{l}</Chip>)}</div>
      <p className="m-0 rounded-xl bg-muted/60 px-3 py-2 text-sm italic">Dirá: «{dice}»</p>
      <div className={CAMPOS_3}>
        <Seleccion etiqueta="Repetir el anuncio" ayuda="En cada llamado. Repetir ayuda a quien estaba distraído" valor={String(a.tv_voz_repetir)} onCambiar={(v) => t.poner('tv_voz_repetir', Number(v))}
          opciones={[{ valor: '1', etiqueta: '1 vez' }, { valor: '2', etiqueta: '2 veces (recomendado)' }, { valor: '3', etiqueta: '3 veces' }]} />
        <div className="flex min-w-0 flex-col gap-2">
          <Deslizador etiqueta="Velocidad de la voz" min={0.7} max={1.3} paso={0.05} valor={a.tv_voz_velocidad} onCambiar={(v) => t.poner('tv_voz_velocidad', v)} formato={(v) => `${v.toFixed(2)}×`} />
          <small className={AYUDA}>0.9× se entiende bien en una sala con ruido</small></div>
        <CampoNumero etiqueta="Aviso grande en pantalla" unidad="s" ayuda="Cuánto se queda el turno a pantalla completa (5–30)" min={5} max={30} valor={a.tv_aviso_segundos} onCambiar={(v) => t.poner('tv_aviso_segundos', Number(v))} />
      </div>
      <div className={BOTONES}>
        <Boton variante="ghost" icono="volume-2" onClick={() => void escuchar()}>Escuchar aquí</Boton>
        <Boton variante="ghost" icono="megaphone" disabled={!d.token} title={d.token ? undefined : 'Primero genera el enlace de la pantalla (pestaña Conexión)'} onClick={() => void prueba()}>Llamado de prueba a la pantalla</Boton>
        {msg && <small className={AYUDA} role="status">{msg}</small>}
      </div>
      <p className={AYUDA}>La voz la pone el navegador del TV: Chrome y Edge traen voces en español. Algunos navegadores de Smart TV no tienen voz; ahí suena solo el timbre y se ve el aviso grande.</p>
    </div>
  );
}
