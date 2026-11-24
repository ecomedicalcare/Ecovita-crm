import { Icono, Interruptor } from '@/kit';
import { Fila, Tarjeta } from '../empresa/piezas';
import type { Seccion } from './useSeccion';

/**
 * Documentos legales › PDF firmado y Correo al paciente (RONDA 40b): color, papel, recuadro de verificación y nota al pie
 * con la hoja en vivo; asunto y mensaje con variables y el correo de ejemplo.
 */
const COLORES: [string, string][] = [['#0891b2', 'Turquesa'], ['#2563eb', 'Azul'], ['#4f46e5', 'Índigo'], ['#0f766e', 'Verde azulado'], ['#be123c', 'Granate'], ['#334155', 'Grafito']];
const PAPEL: Record<string, [string, string, number]> = { Letter: ['Carta', '8.5 × 11 in', 1.294], A4: ['A4', '210 × 297 mm', 1.414], Legal: ['Oficio', '8.5 × 14 in', 1.647] };
const vars = (t: string, clinica: string) => t.replace(/\{documento\}/g, 'Consentimiento informado').replace(/\{paciente\}/g, 'Ana Ejemplo').replace(/\{codigo\}/g, '1EFAF8A5').replace(/\{clinica\}/g, clinica);

export function LegalesPdf({ s }: { s: Seccion }) {
  const c = s.b<string>('dl_pdf_color'), papel = s.b<string>('dl_pdf_papel'), on = (k: string) => s.b<boolean>(k), otro = !COLORES.some(([h]) => h === c);
  return (
    <Tarjeta id="cfgDlPdf" icono="file-text" titulo="PDF firmado" desc="Color, papel y lo que lleva el recuadro de verificación">
      <div className="cfg-split">
        <div className="ck-apilado">
          <span className="ck-lbl">Color del documento</span>
          <div className="cfg-dl-colores" role="radiogroup" aria-label="Color del PDF">
            {COLORES.map(([h, nom]) => <button key={h} type="button" role="radio" aria-checked={c === h} aria-label={nom} title={nom} className={`cfg-dl-color${c === h ? ' is-on' : ''}`} style={{ ['--c' as string]: h }} onClick={() => s.poner('dl_pdf_color', h)} />)}
            <label className={`cfg-dl-color is-otro${otro ? ' is-on' : ''}`} title="Otro color"><Icono n="droplet" /><input type="color" value={c} onChange={(e) => s.poner('dl_pdf_color', e.target.value)} aria-label="Elegir otro color" /></label>
          </div>
          <span className="ck-lbl">Papel</span>
          <div className="cfg-ct-chips" style={{ marginLeft: 0 }}>{Object.entries(PAPEL).map(([k, [t]]) => <button key={k} type="button" className={papel === k ? 'is-on' : ''} onClick={() => s.poner('dl_pdf_papel', k)}>{t}</button>)}</div>
          {([['dl_pdf_qr', 'Código QR de verificación', 'Lleva a la página pública que confirma el documento'], ['dl_pdf_huella', 'Huella SHA-256 completa', 'Los 64 caracteres; si lo apagas, sale solo el código corto'],
            ['dl_pdf_ip', 'Dirección IP de la firma', 'Desde dónde se firmó'], ['dl_pdf_lectura', 'Tiempo de lectura', '«Leído en modo paciente · 2 min 40 s»']] as const).map(([k, t, d]) => (
            <Fila key={k} titulo={t} desc={d}><Interruptor checked={on(k)} onChange={(e) => s.poner(k, e.target.checked)} aria-label={t} /></Fila>))}
          <label className="ck-field"><span className="ck-lbl">Nota legal al pie</span>
            <textarea className="ck-textarea" rows={3} maxLength={600} value={s.b<string>('dl_pdf_pie')} onChange={(e) => s.poner('dl_pdf_pie', e.target.value)} />
            <small className="cfg-hint">Vacía = sin nota. Te sugiero que tu asesor legal revise este texto.</small></label>
        </div>
        <figure className="cfg-dl-pdf" style={{ ['--c' as string]: c }} aria-label="Vista previa del PDF">
          <div className="cfg-dl-pdf__hoja" style={{ aspectRatio: `1 / ${PAPEL[papel]?.[2] ?? 1.294}` }}>
            <div className="cfg-dl-pdf__memb"><i /><span><b /><u /></span><em>DL-2026-000123</em></div>
            <b className="cfg-dl-pdf__tit">CONSENTIMIENTO INFORMADO</b>
            <div className="cfg-dl-pdf__ficha"><span>DATOS DEL PACIENTE</span><span className="is-osc">DATOS DEL DOCUMENTO</span></div>
            <div className="cfg-dl-pdf__lin"><u /><u /><u /><u className="is-c" /></div>
            <div className="cfg-dl-pdf__firmas"><span /><span /></div>
            <div className="cfg-dl-pdf__verif">{on('dl_pdf_qr') && <span className="cfg-dl-pdf__qr" />}
              <span className="cfg-dl-pdf__vt"><b>Verificación</b><small>{on('dl_pdf_huella') ? 'SHA-256 · 9f2c81ab44e07d13…' : 'Código 1EFAF8A5'}</small>{on('dl_pdf_ip') && <small>IP 190.0.0.10</small>}
                {on('dl_pdf_lectura') && <small>Leído en modo paciente · 2 min 40 s</small>}</span></div>
            {s.b<string>('dl_pdf_pie').trim() && <p className="cfg-dl-pdf__pie">{s.b<string>('dl_pdf_pie')}</p>}
          </div>
          <figcaption>{PAPEL[papel]?.[0]} · {PAPEL[papel]?.[1]}</figcaption>
        </figure>
      </div>
    </Tarjeta>
  );
}

export function LegalesCorreo({ s }: { s: Seccion }) {
  const clinica = String(s.d!.extra.clinica ?? 'la clínica');
  const insertar = (v: string) => s.poner('dl_correo_mensaje', `${s.b<string>('dl_correo_mensaje')}${v}`.slice(0, 1500));
  return (
    <Tarjeta id="cfgDlCorreo" icono="mail" tinte="teal" titulo="Correo al paciente" desc="Lo que recibe con el PDF adjunto al pulsar «Enviar por correo»">
      <div className="cfg-split">
        <div className="ck-apilado">
          <label className="ck-field"><span className="ck-lbl">Asunto</span><input className="ck-input" maxLength={160} value={s.b<string>('dl_correo_asunto')} onChange={(e) => s.poner('dl_correo_asunto', e.target.value)} /></label>
          <label className="ck-field"><span className="ck-lbl">Mensaje</span><textarea className="ck-textarea" rows={4} maxLength={1500} value={s.b<string>('dl_correo_mensaje')} onChange={(e) => s.poner('dl_correo_mensaje', e.target.value)} /></label>
          <div className="cfg-tv-vars">{[['{documento}', 'Documento'], ['{paciente}', 'Paciente'], ['{codigo}', 'Código'], ['{clinica}', 'Clínica']].map(([v, l]) => <button key={v} type="button" onClick={() => insertar(v!)}>+ {l}</button>)}</div>
          <small className="cfg-hint">Toca una variable para ponerla al final del mensaje. Se llenan solas al enviar.</small>
        </div>
        <figure className="cfg-dl-mail" aria-label="Vista previa del correo">
          <div className="cfg-dl-mail__de"><span className="cfg-dl-mail__av">{clinica.charAt(0).toUpperCase()}</span><span><b>{clinica}</b><small>para ana.ejemplo@correo.com</small></span></div>
          <b>{vars(s.b<string>('dl_correo_asunto'), clinica)}</b>
          <p>{vars(s.b<string>('dl_correo_mensaje'), clinica)}</p>
          <span className="cfg-dl-mail__adj"><Icono n="file-text" /> DL-2026-000123 Consentimiento informado.pdf</span>
        </figure>
      </div>
    </Tarjeta>
  );
}
