import { useState } from 'react';
import { APTITUD_EVAL, type FormEval } from '@ecovita/shared';
import { Boton, Icono, Modal, confirmar, toast } from '@/kit';
import { usePad } from '../../../medicolegal/firma/usePad';
import { ResumenHallazgos } from '../Hallazgos';
import { Seccion, Texto } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Sección 14: observaciones e impresión clínica, aptitud laboral (si el motivo es laboral o así está configurado) y la
 * declaración del paciente, que incluye la autorización para remitir resultados: una sola firma cubre las dos.
 */
const ALTO = (w: number) => Math.max(180, Math.min(240, Math.round(w * 0.34)));

function PadFirma({ abierto, cerrar, guardar }: { abierto: boolean; cerrar: () => void; guardar: (url: string) => void }) {
  const p = usePad(abierto, { min: 1.2, max: 3, color: '#1e293b', alto: ALTO });
  const ok = () => {
    const url = p.imagen();
    if (!url) { toast('warn', 'Dibuje la firma antes de guardar.'); return; }
    guardar(url); cerrar();
  };
  return (
    <Modal abierto={abierto} onCerrar={cerrar} titulo="Firma digital del paciente" icono="signature" subtitulo="Firme dentro del recuadro con el dedo, el lápiz o el mouse."
      pie={<><Boton variante="danger-ghost" icono="eraser" onClick={p.limpiar}>Limpiar</Boton>
        <div className="ck-modal__foot-r"><Boton variante="ghost" onClick={cerrar}>Cancelar</Boton><Boton variante="ok" icono="check" onClick={ok}>Guardar firma</Boton></div></>}>
      <div className="ev-canvas"><canvas ref={p.ref} /><span className="ev-canvas__lbl">Firme aquí</span></div>
    </Modal>
  );
}

export function Conclusion({ f, d }: { f: Fe; d: FormEval }) {
  const [pad, setPad] = useState(false);
  const apt = f.txt('aptitud'), verApt = f.laboral || d.cfg.aptSiempre;
  const firma = f.txt('firma_paciente_img'), firmaSrc = firma.startsWith('data:') ? firma : '';
  const borrarFirma = async () => {
    const r = await confirmar({ title: '¿Borrar la firma del paciente?', text: 'Tendrá que firmar de nuevo.', icon: 'warning', confirmButtonText: 'Sí, borrar', confirmButtonColor: '#dc2626' });
    if (r.isConfirmed) f.poner({ firma_paciente_img: '' });
  };
  const aut = (c: string, on: boolean) => f.poner(c === 'aut_no_autoriza' ? { aut_no_autoriza: on, ...(on && { aut_estudios: false, aut_aptitud: false }) } : { [c]: on, ...(on && { aut_no_autoriza: false }) });
  return (
    <Seccion id="obs" f={f}>
      <ResumenHallazgos f={f} />
      <Texto f={f} c="observaciones_medicas" label="Observaciones médicas" ph="Conclusiones, diagnóstico, recomendaciones..." max={2000} area rows={4} />
      <Texto f={f} c="impresion_clinica" label="Impresión clínica" ph="Ej: Paciente clínicamente sano al momento de la evaluación." max={500} />
      {verApt && <div className="ev-apt">
        <div className="ev-apt__h"><Icono n="scale" /><div><b>Evaluación de aptitud laboral</b><small>Completar solo cuando la evaluación permita emitir una conclusión de aptitud para el puesto indicado.</small></div></div>
        <div className="ev-apt__ops" role="radiogroup" aria-label="Aptitud laboral">
          {[...APTITUD_EVAL, ['', 'Sin conclusión de aptitud', 'mute'] as const].map(([k, l, tono]) => (
            <button key={k || 'nada'} type="button" role="radio" aria-checked={apt === k} className={`ev-apt__op ev-apt__op--${tono}${apt === k ? ' is-on' : ''}`}
              disabled={f.ro} onClick={() => f.poner({ aptitud: k })}>{l}</button>))}
        </div>
        {(['apto_restricciones', 'pendiente', 'no_apto'].includes(apt) || f.txt('aptitud_restricciones')) &&
          <Texto f={f} c="aptitud_restricciones" label="Restricciones, recomendaciones o estudios pendientes" max={1000} area />}
      </div>}
      <div className="ev-decl">
        <div className="ev-decl__h"><Icono n="signature" /><div><b>Declaración del paciente</b>{f.laboral && <small>Incluye la autorización para entregar los resultados: una sola firma cubre las dos.</small>}</div></div>
        {f.laboral && <div className="ev-aut">
          <b className="ev-aut__t">Autorización para la entrega de resultados médicos</b>
          <p className="ev-aut__txt">{d.cfg.textos.autorizacion}</p>
          <div className="ck-grid">
            <Texto f={f} c="aut_destinatario" label="Destinatario autorizado" ph="Empresa o persona que recibe los resultados" max={200} />
            <Texto f={f} c="aut_correo" label="Correo electrónico autorizado" max={150} tipo="email" />
          </div>
          <span className="ck-label ev-mt">Alcance de la autorización</span>
          <div className="ev-aut__ops">
            {[['aut_estudios', 'Autorizo el envío de los resultados de los estudios complementarios solicitados para esta evaluación.'],
              ['aut_aptitud', 'Autorizo el envío del informe de evaluación de aptitud laboral, cuando corresponda.'],
              ['aut_no_autoriza', 'No autorizo el envío de resultados a la empresa; solicito recibirlos personalmente.']].map(([c, l]) => (
              <label key={c} className={`ev-mop${c === 'aut_no_autoriza' ? ' ev-mop--no' : ''}`}><input type="checkbox" checked={f.si(c!)} disabled={f.ro} onChange={(e) => aut(c!, e.target.checked)} /><span>{l}</span></label>))}
          </div>
        </div>}
        <p className="ev-decl__txt">{d.cfg.textos.declaracion}</p>
        <div className="ev-firma">
          <Texto f={f} c="firma_paciente" label="Nombre del paciente" ph="Nombre completo del paciente" />
          {firmaSrc || firma ? <div className="ev-firma__prev">
            <span className="ck-label"><Icono n="pen-line" /> Firma del paciente <span className="ck-tag ck-tag--ok"><Icono n="check" /> Firmado</span></span>
            {firmaSrc ? <div className="ev-firma__img"><img src={firmaSrc} alt="Firma del paciente" /></div> : <p className="ev-help">Firma guardada en el CRM.</p>}
            {!f.ro && <Boton variante="danger-ghost" tamano="sm" icono="eraser" onClick={() => void borrarFirma()}>Borrar y redibujar</Boton>}
          </div> : f.ro ? <p className="ev-help">Sin firma digital del paciente.</p>
            : <button type="button" className="ev-firma__btn" onClick={() => setPad(true)}><Icono n="signature" /><b>Dibujar firma del paciente</b><small>Con el dedo o con el mouse</small></button>}
        </div>
      </div>
      <PadFirma abierto={pad} cerrar={() => setPad(false)} guardar={(url) => { f.poner({ firma_paciente_img: url }); toast('ok', 'Firma registrada'); }} />
    </Seccion>
  );
}
