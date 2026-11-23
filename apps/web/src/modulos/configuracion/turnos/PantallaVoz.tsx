import { useRef, useState } from 'react';
import type { AjustesTurnos, DatosTurnos, LlamadoTv, OpcionesTv } from '@ecovita/shared';
import { Boton, Interruptor, toast } from '@/kit';
import { activar, ding, decir, textoAnuncio } from '@/modulos/agenda/tv/audio';
import * as api from '../api';
import { Fila, srcImg } from '../empresa/piezas';
import type { BorradorTv } from './useBorradorTv';

/**
 * Pantalla de turnos › Pantalla y › Llamado y voz (RONDA 12b/12c/44): encabezado, título, cómo se muestra el paciente,
 * mensaje, refresco, logo propio, qué se muestra y «Fuera de horario»; timbre, voz con variables, repetir, velocidad,
 * aviso, «Escuchar aquí» (con datos de ejemplo) y el llamado de prueba a la pantalla.
 */
type P = { t: BorradorTv; d: DatosTurnos; logo: string | null; setLogo: (v: string | null) => void };
const VARS: [string, string][] = [['{turno}', '{turno} número'], ['{nombre}', '{nombre} paciente'], ['{medico}', '{medico} «la doctora …»'], ['{estudio}', '{estudio}']];

export function Pantalla({ t, d, logo, setLogo }: P) {
  const a = t.aj!, input = useRef<HTMLInputElement>(null), [ocupado, setOcupado] = useState(false);
  const subir = async (f: File | null) => {
    setOcupado(true);
    try { const r = await api.logoTurnos(f); setLogo(r.imagen); toast('ok', r.mensaje); } catch (e) { toast('error', (e as Error).message); }
    finally { setOcupado(false); if (input.current) input.current.value = ''; }
  };
  const txt = (k: 'tv_titulo' | 'tv_mensaje', max: number, ph: string) => (
    <input className={`ck-input${t.cambios.includes(k) ? ' cfg-cambio' : ''}`} maxLength={max} placeholder={ph} value={a[k]} onChange={(e) => t.poner(k, e.target.value)} />);
  return (
    <div className="cfg-tv-panel">
      <Fila titulo={<>Fuera de horario <span className="cfg-nuevo">Nuevo</span></>} desc={<>Si no hay nadie en la sala y la clínica está cerrada, la pantalla muestra «Cerrado · abrimos {d.abre ?? '…'}» y baja el brillo.</>}>
        <Interruptor checked={a.tv_fuera_horario} onChange={(e) => t.poner('tv_fuera_horario', e.target.checked)} aria-label="Fuera de horario" /></Fila>
      <div className="ck-grid ck-grid--3">
        <label className="ck-field"><span className="ck-lbl">Encabezado</span>
          <select className="ck-select" value={a.tv_cabecera} onChange={(e) => t.poner('tv_cabecera', e.target.value as AjustesTurnos['tv_cabecera'])}>
            <option value="logo">Solo el logo</option><option value="nombre">Solo el nombre del centro</option><option value="ambos">Logo y nombre</option></select>
          <small className="cfg-hint">Si eliges logo y no hay ninguno cargado, se muestra el nombre</small></label>
        <label className="ck-field"><span className="ck-lbl">Título de la pantalla</span>{txt('tv_titulo', 60, 'Turnos')}<small className="cfg-hint">Ej.: Turnos, Turnos pendientes, Sala de espera</small></label>
        <label className="ck-field"><span className="ck-lbl">Cómo se muestra el paciente</span>
          <select className="ck-select" value={a.tv_nombre_modo} onChange={(e) => t.poner('tv_nombre_modo', e.target.value as AjustesTurnos['tv_nombre_modo'])}>
            <option value="nombre_apellido">Nombre y apellido (María Pérez)</option><option value="completo">Nombre completo</option><option value="iniciales">Solo iniciales (M. P.)</option></select>
          <small className="cfg-hint">La pantalla se ve desde toda la sala. Con «Solo iniciales» la voz dice solo el turno</small></label>
        <label className="ck-field"><span className="ck-lbl">Mensaje bajo el título</span>{txt('tv_mensaje', 160, '')}<small className="cfg-hint">Déjalo vacío para no mostrar mensaje</small></label>
        <label className="ck-field"><span className="ck-lbl">Actualizar cada (segundos)</span>
          <input type="number" className="ck-input" min={3} max={60} value={a.tv_refresco} onChange={(e) => t.poner('tv_refresco', Number(e.target.value))} />
          <small className="cfg-hint">Entre 3 y 60. Con 3–5 s el llamado sale casi al instante</small></label>
        <div className="cfg-img"><span className="ck-lbl">Logo de la pantalla (opcional)</span>
          <div className="cfg-img__fila"><div className="cfg-img__prev is-oscuro">{logo ? <img src={srcImg(logo)!} alt="" /> : <span className="cfg-hint">—</span>}</div>
            <div className="cfg-img__acc"><div className="cfg-img__btns"><Boton variante="ghost" tamano="sm" icono="folder-open" ocupado={ocupado} onClick={() => input.current?.click()}>Seleccionar</Boton>
              {logo && <Boton variante="danger" tamano="sm" icono="trash-2" aria-label="Quitar logo" onClick={() => void subir(null)} />}</div>
              <small className="cfg-hint">PNG con fondo transparente y letras claras (la pantalla es oscura) · Máx 2 MB. Sin logo, se usa el logo blanco del menú.</small></div></div>
          <input ref={input} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={(e) => e.target.files?.[0] && void subir(e.target.files[0])} /></div>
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
    <div className="cfg-tv-panel">
      <p className="cfg-hp-nota">Cada vez que en la Agenda (vista «Sala de espera») se pulsa «Llamar» o «Volver a llamar», la pantalla muestra el turno en grande, suena el timbre y lo anuncia la voz.</p>
      <Fila titulo="Timbre al llamar" desc="Tres notas que se oyen en toda la sala, antes de la voz"><Interruptor checked={a.tv_sonido} onChange={(e) => t.poner('tv_sonido', e.target.checked)} aria-label="Timbre al llamar" /></Fila>
      <Fila titulo="Anunciar por voz" desc="Lee en voz alta el texto de abajo. Al abrir la pantalla hay que tocarla una vez (u OK en el control del TV) para permitir el sonido">
        <Interruptor checked={a.tv_voz} onChange={(e) => t.poner('tv_voz', e.target.checked)} aria-label="Anunciar por voz" /></Fila>
      <label className="ck-field"><span className="ck-lbl">Lo que dice la voz</span>
        <input ref={ref} className={`ck-input${t.cambios.includes('tv_voz_texto') ? ' cfg-cambio' : ''}`} maxLength={200} value={a.tv_voz_texto} onChange={(e) => t.poner('tv_voz_texto', e.target.value)} /></label>
      <div className="cfg-tv-vars">{VARS.map(([v, l]) => <button key={v} type="button" onClick={() => insertar(v)}>{l}</button>)}</div>
      <p className="cfg-tv-dice">Dirá: «{dice}»</p>
      <div className="ck-grid ck-grid--3">
        <label className="ck-field"><span className="ck-lbl">Repetir el anuncio</span>
          <select className="ck-select" value={a.tv_voz_repetir} onChange={(e) => t.poner('tv_voz_repetir', Number(e.target.value))}><option value={1}>1 vez</option><option value={2}>2 veces (recomendado)</option><option value={3}>3 veces</option></select>
          <small className="cfg-hint">En cada llamado. Repetir ayuda a quien estaba distraído</small></label>
        <label className="ck-field"><span className="ck-lbl">Velocidad de la voz: <b>{a.tv_voz_velocidad.toFixed(2)}×</b></span>
          <input type="range" min={0.7} max={1.3} step={0.05} value={a.tv_voz_velocidad} onChange={(e) => t.poner('tv_voz_velocidad', Number(e.target.value))} aria-label="Velocidad de la voz" />
          <small className="cfg-hint">0.9× se entiende bien en una sala con ruido</small></label>
        <label className="ck-field"><span className="ck-lbl">Aviso grande en pantalla (segundos)</span>
          <input type="number" className="ck-input" min={5} max={30} value={a.tv_aviso_segundos} onChange={(e) => t.poner('tv_aviso_segundos', Number(e.target.value))} />
          <small className="cfg-hint">Cuánto se queda el turno a pantalla completa (5–30)</small></label>
      </div>
      <div className="cfg-tv-acc">
        <Boton variante="ghost" icono="volume-2" onClick={() => void escuchar()}>Escuchar aquí</Boton>
        <Boton variante="ghost" icono="megaphone" disabled={!d.token} title={d.token ? undefined : 'Primero genera el enlace de la pantalla (pestaña Conexión)'} onClick={() => void prueba()}>Llamado de prueba a la pantalla</Boton>
        {msg && <small className="cfg-hint" role="status">{msg}</small>}
      </div>
      <p className="cfg-hint">La voz la pone el navegador del TV: Chrome y Edge traen voces en español. Algunos navegadores de Smart TV no tienen voz; ahí suena solo el timbre y se ve el aviso grande.</p>
    </div>
  );
}
