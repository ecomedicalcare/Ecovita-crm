import { useEffect, useRef, useState } from 'react';
import type { IdiomaCert, TipoCert } from '@ecovita/shared';
import { Bandera, Boton, Icono, Modal, toast } from '@/kit';
import { encabezadoOtro, esFijo, infoIdioma, pieOtro } from '../pdf/otros';
import { enviar } from '../api';
import { TIPOS } from '../util';
import { MARCADORES, htmlSeguro } from './util';

/** Editor de una plantilla (editarPlantilla): guía de zonas, traducir desde el español (EN), marcadores, B/I/U y contador de 5000. */
export interface PedidoPla { tipo: TipoCert; idioma: IdiomaCert; texto: string; textoEs: string }
export function EditorPlantilla({ p, onCerrar, onGuardado }: { p: PedidoPla | null; onCerrar: () => void; onGuardado: () => void }) {
  const [t, setT] = useState('');
  const [trad, setTrad] = useState(false);
  const [ok, setOk] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (p) { setT(p.texto); window.setTimeout(() => ta.current?.focus(), 80); } }, [p]);
  const tipo = p ? TIPOS[p.tipo] : null;
  const poner = (antes: string, despues: string, sel: boolean) => {
    const el = ta.current; if (!el) return;
    const a = el.selectionStart, b = el.selectionEnd, s = el.value.slice(a, b), v = el.value.slice(0, a) + antes + (sel ? s : '') + despues + el.value.slice(b);
    setT(v);
    requestAnimationFrame(() => { el.focus(); if (sel && s) { el.selectionStart = a + antes.length; el.selectionEnd = a + antes.length + s.length; } else el.selectionStart = el.selectionEnd = a + antes.length + (sel ? 0 : despues.length); });
  };
  const traducir = async () => {
    if (!p) return; setTrad(true);
    try { setT((await enviar<{ traducido: string }>('traducir', { texto: p.textoEs, idioma_origen: 'es', idioma_destino: p.idioma })).traducido); }
    catch (e) { toast('error', `No se pudo traducir: ${(e as Error).message}`); } finally { setTrad(false); }
  };
  const guardar = async () => {
    if (!p) return;
    if (!t.trim()) return toast('warn', 'El contenido no puede estar vacío');
    setOk(true);
    try { await enviar('plantilla', { tipo: p.tipo, idioma: p.idioma, contenido_base: t.trim() }); toast('ok', 'Plantilla guardada'); onGuardado(); onCerrar(); }
    catch (e) { toast('error', (e as Error).message || 'Error al guardar'); } finally { setOk(false); }
  };
  return (
    <Modal abierto={!!p} onCerrar={onCerrar} titulo={<>Plantilla: {tipo?.corto} {p && <small className="cxp-idi"><Bandera pais={infoIdioma(p.idioma).bandera} tamano="sm" /> {infoIdioma(p.idioma).nombre}</small>}</>} icono={tipo?.ico} acento={tipo?.color} tamano="lg"
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ok} onClick={() => void guardar()}>Guardar plantilla</Boton></>}>
      <div className="cxp-ed">
        <Zonas />
        {p?.idioma !== 'es' && <Boton variante="soft" tamano="sm" icono="languages" disabled={trad} className="cxp-ed__tr" onClick={() => void traducir()}>{trad ? 'Traduciendo…' : 'Traducir automáticamente desde el español'}</Boton>}
        <div className="cxp-ed__lbl">Haz clic en un marcador para insertarlo en el cursor:</div>
        <div className="cxp-ed__chips">{MARCADORES.map(([m, d, auto]) => <button type="button" key={m} className={`cxp-chip${auto ? '' : ' cxp-chip--man'}`} title={d} onClick={() => poner(m, '', false)}>{m}</button>)}</div>
        <div className="cxp-ed__tools">
          <button type="button" onClick={() => poner('<strong>', '</strong>', true)} title="Negrita" aria-label="Negrita"><b>B</b></button>
          <button type="button" onClick={() => poner('<em>', '</em>', true)} title="Cursiva" aria-label="Cursiva"><i>I</i></button>
          <button type="button" onClick={() => poner('<u>', '</u>', true)} title="Subrayado" aria-label="Subrayado"><u>U</u></button>
          <span>Selecciona texto y haz clic — aquí se ve como etiqueta, en el certificado sale con el formato.</span>
        </div>
        <textarea ref={ta} className="cxp-ed__ta" rows={9} maxLength={5000} value={t} onChange={(e) => setT(e.target.value)} style={{ ['--k' as string]: tipo?.color }} aria-label="Texto de la plantilla" />
        <div className="cxp-ed__count"><span>{t.length}</span> / 5000 caracteres</div>
      </div>
    </Modal>
  );
}

export function Zonas({ ejemplo }: { ejemplo?: boolean }) {
  return (
    <ol className="cxp-ed__zonas">
      <li className="cxp-zona cxp-zona--auto"><Icono n="bot" /><div><b>{ejemplo ? 'Encabezado' : 'Encabezado (auto)'}</b><small>{ejemplo ? 'Médico y paciente — automático' : '«Yo Dr/a. [Médico], especialidad… hago constar que el señor/a [Paciente]…»'}</small></div></li>
      <li className="cxp-zona cxp-zona--edit"><Icono n="pencil-line" /><div><b>{ejemplo ? 'Cuerpo' : 'Cuerpo — lo que editas aquí'}</b><small>{ejemplo ? 'Esta plantilla — lo que editas aquí' : 'Se escribe a continuación del encabezado.'}</small></div></li>
      <li className="cxp-zona cxp-zona--pie"><Icono n="calendar-days" /><div><b>{ejemplo ? 'Pie' : 'Pie (auto)'}</b><small>{ejemplo ? 'Fecha de expedición — automático' : '«Este certificado médico se expide por la parte interesada, el día [fecha].»'}</small></div></li>
    </ol>
  );
}

/** Vista previa completa (previewCompleto) con encabezado y pie de ejemplo en el idioma. */
export function VistaPrevia({ v, onCerrar }: { v: { tipo: TipoCert; idioma: IdiomaCert; texto: string } | null; onCerrar: () => void }) {
  const en = v?.idioma === 'en', otro = !!v && !esFijo(v.idioma), hoy = new Date();
  const enc = otro ? encabezadoOtro(v.idioma, { nombre: '[Médico]', sexo: 'F', especialidad: 'Médico general', cedula: '[cédula]', exequatur: '[exequátur]', cmd: '[CMD]' },
    { nombre: '[Paciente]', edad: 30 }, { valor: '[cédula paciente]', cedula: true }, (x) => String(x), true).replace(/<\/?strong>/g, '')
    : en ? 'I, Dr. [Médico], General Practitioner, holder of identification No. [cédula], medical license (exequátur) No. [exequátur], CMD [CMD], hereby certify that Mr./Ms. [Paciente], [XX] years of age, holder of identification No. [cédula paciente].'
    : 'Yo Dra. [Médico], médico general, portadora de la cédula [cédula], número de exequátur [exequátur], CMD [CMD], a través de la presente certificación, hago constar que el señor/a [Paciente], de [XX] años de edad, portador/a de la cédula número [cédula paciente].';
  const pie = otro ? pieOtro(v.idioma, hoy.getFullYear(), hoy.getMonth() + 1, hoy.getDate()) : en ? "This medical certificate is issued at the interested party's request, on [Month] [DD], [AAAA], in Santo Domingo, National District, Dominican Republic."
    : 'Este certificado médico se expide por la parte interesada, el día [DD] de [mes] del año [AAAA].';
  return (
    <Modal abierto={!!v} onCerrar={onCerrar} titulo={<>Vista previa — Certificado {v ? TIPOS[v.tipo].corto : ''}{v && v.idioma !== 'es' && <small className="cxp-idi"><Bandera pais={infoIdioma(v.idioma).bandera} tamano="sm" /> {infoIdioma(v.idioma).nombre}</small>}</>} icono="eye" acento="#0284c7" tamano="lg"
      pie={<Boton variante="primary" onClick={onCerrar}>Cerrar</Boton>}>
      <div className="cxp-pv">
        <div className="cxp-pv__z cxp-pv__z--auto"><span><Icono n="bot" /> Encabezado automático</span>{enc}</div>
        <div className="cxp-pv__z cxp-pv__z--edit"><span><Icono n="pencil-line" /> Cuerpo editable (esta plantilla)</span><div dangerouslySetInnerHTML={{ __html: htmlSeguro(v?.texto ?? '') }} /></div>
        <div className="cxp-pv__z cxp-pv__z--pie"><span><Icono n="calendar-days" /> Pie automático</span>{pie}</div>
      </div>
    </Modal>
  );
}
