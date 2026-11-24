import { Link } from 'react-router-dom';
import { Alternar, Icono, Interruptor } from '@/kit';
import { CatalogoEspecialidades } from '../../medicos/Especialidades';
import { Fila, Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion, type Seccion } from './useSeccion';
import './pacs.css';
import './medicos.css';

/**
 * Servicios y operación › Médicos y especialidades = pestaña «especialidades» del CRM (RONDA 12): el catálogo de
 * especialidades (se guarda al momento, como en el CRM), perfiles de médico, la ficha médica en PDF (que ya se genera
 * en Ecognia) y los tamaños de la firma y el sello del médico, que usan TODOS los PDF del sistema.
 */
const FICHA: [string, string, string, string][] = [
  ['ficha_medica_mostrar_horarios', 'clock', 'Mostrar horarios de atención', 'Incluye la tabla de horarios activos del médico'],
  ['ficha_medica_mostrar_notas', 'file-text', 'Mostrar notas internas', 'Incluye el campo de notas registrado en el perfil del médico'],
  ['ficha_medica_mostrar_sello_centro', 'hospital', 'Mostrar sello del centro', 'Sello de la clínica junto a la firma del director médico'],
  ['ficha_medica_mostrar_sello_medico', 'stamp', 'Mostrar sello del médico', 'Sello personal del médico, si fue cargado'],
  ['ficha_medica_mostrar_firma', 'signature', 'Mostrar firma digital', 'Firma digital del médico, si fue cargada'],
];

function Mm({ s, k, l, min, max }: { s: Seccion; k: string; l: string; min: number; max: number }) {
  return (
    <label className="ck-field"><span className="ck-lbl">{l}</span>
      <span className="cfg-sufijo"><input type="number" className="ck-input" min={min} max={max} value={s.b<number>(k)} onChange={(e) => s.poner(k, Math.max(min, Math.min(max, Math.round(Number(e.target.value)) || min)))} /><em>mm · {min}–{max}</em></span></label>
  );
}

function Hoja({ s }: { s: Seccion }) {
  const on = (k: string) => s.b<boolean>(k), a4 = s.b<string>('ficha_medica_formato_papel') === 'A4';
  return (
    <figure className={`cfg-mf-hoja${a4 ? ' is-a4' : ''}`} aria-label="Vista previa de la ficha">
      <div className="cfg-mf-memb"><i /><span><b /><u /></span><em>Ficha Médica Oficial</em></div>
      <div className="cfg-mf-hero"><span>DR</span><div><b>Dr. Médico Ejemplo</b><small>Radiología · Exeq. 000-00</small></div></div>
      <div className="cfg-mf-lin"><u /><u /><u className="is-c" /></div>
      {on('ficha_medica_mostrar_horarios') && <div className="cfg-mf-sec"><small>Horarios</small><u /><u className="is-c" /></div>}
      {on('ficha_medica_mostrar_notas') && <div className="cfg-mf-sec"><small>Notas internas</small><u className="is-c" /></div>}
      {(on('ficha_medica_mostrar_firma') || on('ficha_medica_mostrar_sello_medico')) && <div className="cfg-mf-reg">
        {on('ficha_medica_mostrar_firma') && <svg viewBox="0 0 120 40" aria-hidden="true"><path d="M5 30 C 20 5, 30 35, 45 18 S 70 30, 80 12 S 105 28, 115 15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>}
        {on('ficha_medica_mostrar_sello_medico') && <i>Sello</i>}</div>}
      <div className="cfg-mf-cert"><span><b>Director médico</b><small>Certifica esta ficha</small></span>{on('ficha_medica_mostrar_sello_centro') && <i>Centro</i>}</div>
      <p>{s.b<string>('ficha_medica_pie_texto')}</p>
      <figcaption>{a4 ? 'A4' : 'Carta'} · a escala</figcaption>
    </figure>
  );
}

function Tamanos({ s }: { s: Seccion }) {
  const px = (mm: number) => `${mm * 0.16}rem`, b = (k: string) => s.b<number>(k);
  return (
    <Tarjeta id="cfgMdTam" icono="pen-line" tinte="violet" titulo="Firma y sello del médico — tamaños en PDF" desc="Se aplican en todos los documentos con la firma o el sello de un médico. El sello institucional se configura en Mi empresa › Firma y sello.">
      <div className="cfg-split">
        <div className="cfg-mf-grid">
          <Mm s={s} k="firma_medico_width_mm" l="Firma — ancho" min={20} max={90} /><Mm s={s} k="firma_medico_height_mm" l="Firma — alto" min={6} max={30} />
          <Mm s={s} k="sello_medico_size_mm" l="Sello circular — diámetro" min={10} max={50} />
          <Mm s={s} k="sello_medico_ancho_mm" l="Sello rectangular — ancho" min={10} max={60} /><Mm s={s} k="sello_medico_alto_mm" l="Sello rectangular — alto" min={10} max={60} />
        </div>
        <figure className="cfg-mf-tam" aria-label="Tamaños a escala">
          <span className="cfg-mf-tam__f" style={{ width: px(b('firma_medico_width_mm')), height: px(b('firma_medico_height_mm')) }}><svg viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"><path d="M5 30 C 20 5, 30 35, 45 18 S 70 30, 80 12 S 105 28, 115 15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg></span>
          <span className="cfg-mf-tam__s">
            <i style={{ width: px(b('sello_medico_size_mm')), height: px(b('sello_medico_size_mm')) }}>Circular</i>
            <i className="is-rect" style={{ width: px(b('sello_medico_ancho_mm')), height: px(b('sello_medico_alto_mm')) }}>Rectangular</i></span>
          <figcaption>A escala de la hoja · la forma de cada sello se elige en la ficha del médico</figcaption>
        </figure>
      </div>
      <small className="cfg-hint"><Icono n="lightbulb" /> Lo usan la evaluación médica, la nota de evolución, los certificados, recetas e indicaciones, PACS y la ficha médica.</small>
    </Tarjeta>
  );
}

export function Medicos() {
  const s = useSeccion('especialidades');
  return (
    <MarcoSeccion s={s} titulo="opciones de médicos">{() => <>
      <Tarjeta id="cfgMdEsp" icono="stethoscope" tinte="amber" titulo="Especialidades médicas" desc="Catálogo que se elige en la ficha de cada médico. Una especialidad en uso no se borra: se desactiva. Se guarda al momento."
        extra={<Link className="ck-btn ck-btn--ghost ck-btn--sm" to="/medicos"><Icono n="users-round" /> Abrir Médicos</Link>}>
        <CatalogoEspecialidades />
      </Tarjeta>
      <Tarjeta id="cfgMdPerfil" icono="user-round-plus" tinte="teal" titulo="Perfiles de médico" desc="Quién puede crear el perfil de médico vinculado a un usuario">
        <Fila titulo="Cada usuario puede crear su propio perfil" desc="Muestra «Crear mi perfil» en Médicos a quien aún no tiene uno. Apagado: solo el superadministrador crea y vincula perfiles.">
          <Interruptor checked={s.b<boolean>('md_autoperfil')} onChange={(e) => s.poner('md_autoperfil', e.target.checked)} aria-label="Autoperfil de médico" /></Fila>
      </Tarjeta>
      <Tarjeta id="cfgMdFicha" icono="file-text" tinte="violet" titulo="Ficha médica (PDF)" desc="Lo que lleva la ficha del médico («Ficha en PDF» en el módulo Médicos)">
        <div className="cfg-split">
          <div className="ck-apilado">
            {FICHA.map(([k, ic, t, d]) => <Fila key={k} titulo={<><Icono n={ic} /> {t}</>} desc={d}><Interruptor checked={s.b<boolean>(k)} onChange={(e) => s.poner(k, e.target.checked)} aria-label={t} /></Fila>)}
            <span className="ck-lbl">Formato de papel</span>
            <Alternar etiqueta="Formato de papel" valor={s.b<string>('ficha_medica_formato_papel')} onCambiar={(v) => s.poner('ficha_medica_formato_papel', v)} opciones={[{ valor: 'Letter', etiqueta: 'Carta (Letter)' }, { valor: 'A4', etiqueta: 'A4' }]} />
            <label className="ck-field"><span className="ck-lbl">Texto del pie de página</span><textarea className="ck-textarea" rows={2} maxLength={500} value={s.b<string>('ficha_medica_pie_texto')} onChange={(e) => s.poner('ficha_medica_pie_texto', e.target.value)} />
              <small className="cfg-hint">Aparece al final de la ficha, debajo de la certificación del director médico.</small></label>
          </div>
          <Hoja s={s} />
        </div>
      </Tarjeta>
      <Tamanos s={s} />
    </>}</MarcoSeccion>
  );
}
