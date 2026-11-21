import { useState } from 'react';
import { SECCIONES_INFORME, type PlantillaInformePacs, type SeccionInforme, type TextosInforme } from '@ecovita/shared';
import { Alternar, Boton, Icono, Modal, confirmar, toast } from '@/kit';
import * as api from '../api';

/**
 * «Guardar como plantilla» (PacsInforme.guardarComoPlantilla del CRM): nombre, tipo de estudio, clasificación y qué
 * secciones incluir (las vacías no se pueden marcar). Si ya hay una con el mismo nombre, modalidad y tipo, pregunta
 * antes de reemplazarla. Recuerda revisar que no queden datos del paciente.
 */
interface P { modalidad: string; tipo: string; clase: 'normal' | 'patologica'; textos: TextosInforme; existentes: PlantillaInformePacs[]; onCerrar: () => void; alGuardar: (id: number, cl: 'normal' | 'patologica') => void }
const vacio = (h: string) => !h || h.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').trim() === '';

export function GuardarPlantilla({ modalidad, tipo: tipo0, clase, textos, existentes, onCerrar, alGuardar }: P) {
  const [nombre, setNombre] = useState(tipo0 || modalidad || 'Plantilla'), [tipo, setTipo] = useState(tipo0), [cl, setCl] = useState(clase), [ocupado, setOcupado] = useState(false);
  const [usar, setUsar] = useState<SeccionInforme[]>(SECCIONES_INFORME.filter((s) => !vacio(textos[s.k])).map((s) => s.k)), [error, setError] = useState('');
  const sinNada = SECCIONES_INFORME.every((s) => vacio(textos[s.k]));
  async function guardar() {
    const n = nombre.trim();
    if (!n) { setError('Escribe el nombre de la plantilla.'); return; }
    if (!usar.length) { setError('Elige al menos una sección.'); return; }
    const igual = existentes.find((p) => p.nombre.trim().toLowerCase() === n.toLowerCase() && p.tipo === tipo.trim() && p.modalidad === modalidad);
    if (igual && !(await confirmar({ title: 'Ya existe esa plantilla', html: `Ya hay una plantilla con ese nombre para este estudio. ¿Reemplazar su contenido con el de este informe?`, confirmButtonText: 'Reemplazar' })).isConfirmed) return;
    const c = (k: SeccionInforme) => (usar.includes(k) ? textos[k] : '');
    setOcupado(true);
    try {
      const r = await api.enviar<{ ok: boolean; id: number; msg: string }>('guardar_plantilla', { plantilla_id: igual?.id ?? 0, nombre: n, modalidad, tipo_estudio: tipo.trim(), clasificacion: cl, activa: true,
        tecnica_base: c('tecnica'), hallazgos_base: c('hallazgos'), conclusion_base: c('conclusion'), recomendaciones_base: c('recomendaciones') });
      toast('ok', `${igual ? 'Plantilla actualizada' : 'Plantilla creada'}: ${n}`); alGuardar(r.id, cl);
    } catch (e) { toast('error', e instanceof Error ? e.message : String(e)); } finally { setOcupado(false); }
  }
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Guardar como plantilla" icono="file-plus-2"
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton><Boton icono="save" ocupado={ocupado} disabled={sinNada} onClick={() => void guardar()}>Guardar plantilla</Boton></>}>
      {sinNada ? <p className="ck-muted">El informe está vacío: escribe algo antes de guardarlo como plantilla.</p> : <div className="px-tplnew ck-apilado">
        <label className="ck-field"><span className="ck-lbl">Nombre de la plantilla</span><input className="ck-input" maxLength={120} value={nombre} autoFocus onChange={(e) => { setNombre(e.target.value); setError(''); }} /></label>
        <div className="px-tplnew__dos">
          <label className="ck-field"><span className="ck-lbl">Modalidad</span><input className="ck-input" value={modalidad} disabled /></label>
          <label className="ck-field"><span className="ck-lbl">Tipo de estudio</span><input className="ck-input" maxLength={150} value={tipo} onChange={(e) => setTipo(e.target.value)} /></label>
        </div>
        <Alternar etiqueta="Clasificación" valor={cl} onCambiar={(v) => setCl(v as 'normal' | 'patologica')}
          opciones={[{ valor: 'normal', etiqueta: 'Normal', icono: 'circle-check' }, { valor: 'patologica', etiqueta: 'Patológica', icono: 'triangle-alert' }]} />
        <fieldset className="px-tplnew__secs"><legend className="ck-lbl">Incluir</legend>
          {SECCIONES_INFORME.map((s) => { const v = vacio(textos[s.k]); return <label key={s.k} className={v ? 'is-off' : ''}>
            <input type="checkbox" disabled={v} checked={usar.includes(s.k)} onChange={(e) => { setError(''); setUsar((u) => e.target.checked ? [...u, s.k] : u.filter((x) => x !== s.k)); }} /> {s.t}{v && <small> (vacío)</small>}</label>; })}
        </fieldset>
        {error && <p className="ck-field__err" role="alert">{error}</p>}
        <p className="px-tplnew__aviso"><Icono n="shield-alert" /><span>Revisa que no queden datos de este paciente (nombre, edad, fechas, medidas). Luego puedes ajustarla en <b>Plantillas de informe</b>.</span></p>
      </div>}
    </Modal>
  );
}
