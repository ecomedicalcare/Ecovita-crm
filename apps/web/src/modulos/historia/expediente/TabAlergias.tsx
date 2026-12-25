import { useState } from 'react';
import { SEVERIDADES, TIPOS_ALERGIA, type AlergiaHc, type ExpedienteHc } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Interruptor, Modal, Vacio, confirmar, fecha, toast } from '@/kit';
import { enviar } from '../api';
import { CabezaPane, errorDe, sevI } from '../util';
import '@/kit/estilos/modulos/historia.css';

/**
 * Alergias: tarjetas con el color de la severidad, «Niega alergias» (queda constancia), agregar / editar en un modal y
 * quitar con «Deshacer» (la alergia vuelve tal cual: se quitó con borrado lógico).
 */
export function TabAlergias({ d, hoy }: { d: ExpedienteHc; hoy: string }) {
  const ed = d.puede.editar;
  const niega = d.hc.no_aplica.includes('alergias');
  const [modal, setModal] = useState<AlergiaHc | 'nueva' | null>(null);
  const negar = async (v: boolean) => {
    try { await enviar('no_aplica', { hc_id: d.hc.id, seccion: 'alergias', valor: v ? 1 : 0 }); toast('ok', v ? 'Registrado: niega alergias.' : 'Quitado.'); } catch (e) { toast('error', errorDe(e)); }
  };
  const quitar = async (a: AlergiaHc) => {
    if (!(await confirmar({ title: `¿Quitar «${a.agente}»?`, text: 'Hazlo solo si se registró por error o se descartó la alergia.', icon: 'warning', confirmButtonText: 'Quitar' })).isConfirmed) return;
    try {
      const r = await enviar('alergia_eliminar', { id: a.id });
      toast('ok', r.msg ?? 'Alergia quitada.', { accion: { txt: 'Deshacer', fn: () => void enviar('alergia_restaurar', { id: a.id }).catch((e) => toast('error', errorDe(e))) } });
    } catch (e) { toast('error', errorDe(e)); }
  };
  return (
    <>
      <CabezaPane ico="shield-alert" titulo="Alergias" sub={d.alergias.length ? 'Se muestran en rojo en todo el expediente y al recetar' : ''}
        cta={ed && <>
          {!d.alergias.length && <Interruptor etiqueta="Niega alergias" checked={niega} onChange={(e) => void negar(e.target.checked)} />}
          <Boton variante="primary" tamano="sm" icono="plus" onClick={() => setModal('nueva')}>Agregar alergia</Boton>
        </>} />
      {d.alergias.length ? (
        <div className="hc-cards">
          {d.alergias.map((a, i) => {
            const s = sevI(a.severidad), t = TIPOS_ALERGIA[a.tipo] ?? ['Otra', 'circle-help'];
            return (
              <article key={a.id} className="hc-algc" style={{ ['--k' as string]: s.c, ['--i' as string]: i }}>
                <span className="hc-algc__ico"><Icono n={t[1]} /></span>
                <div className="hc-algc__t">
                  <b>{a.agente}</b>
                  <small>{t[0]}{a.fecha_deteccion ? ` · desde ${fecha(a.fecha_deteccion)}` : ''}{a.confirmada ? '' : <> · <em>sin confirmar</em></>}</small>
                  <p>{a.reaccion ?? ''}</p>{a.notas && <p className="ck-muted">{a.notas}</p>}
                </div>
                <span className="hc-sev" style={{ ['--k' as string]: s.c }}>{s.l}</span>
                {ed && <div className="ck-acts"><BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setModal(a)} /><BotonIcono icono="trash-2" tono="danger" etiqueta="Quitar" onClick={() => void quitar(a)} /></div>}
              </article>
            );
          })}
        </div>
      ) : <Vacio icono={niega ? 'shield-check' : 'shield-question'} titulo={niega ? 'El paciente niega alergias' : 'Alergias no registradas'}
        detalle={niega ? 'Quedó registrado que el paciente no conoce alergias.' : 'Pregúntale al paciente. Si no tiene, marca «Niega alergias» para que quede constancia.'} />}
      <ModalAlergia a={modal} hcId={d.hc.id} hoy={hoy} onCerrar={() => setModal(null)} />
    </>
  );
}

export function ModalAlergia({ a, hcId, hoy, onCerrar }: { a: AlergiaHc | 'nueva' | null; hcId: number; hoy: string; onCerrar: () => void }) {
  const x = a && a !== 'nueva' ? a : null;
  const [v, setV] = useState({ tipo: 'medicamento', agente: '', reaccion: '', severidad: 'leve', fecha_deteccion: '', confirmada: true, notas: '' });
  const [abierta, setAbierta] = useState<typeof a>(null);
  const [ocupado, setOcupado] = useState(false);
  if (a !== abierta) {
    setAbierta(a);
    if (a) setV({ tipo: x?.tipo ?? 'medicamento', agente: x?.agente ?? '', reaccion: x?.reaccion ?? '', severidad: x?.severidad ?? 'leve', fecha_deteccion: x?.fecha_deteccion ?? '', confirmada: x ? x.confirmada : true, notas: x?.notas ?? '' });
  }
  const guardar = async () => {
    if (!v.agente.trim()) return toast('warn', 'Escribe el alérgeno.');
    setOcupado(true);
    try { await enviar('alergia_guardar', { hc_id: hcId, id: x?.id ?? '', ...v, confirmada: v.confirmada ? 1 : 0 }); toast('ok', 'Alergia guardada.'); onCerrar(); }
    catch (e) { toast('error', errorDe(e)); } finally { setOcupado(false); }
  };
  const p = <K extends keyof typeof v>(k: K) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((o) => ({ ...o, [k]: e.target.value }));
  return (
    <Modal abierto={!!a} onCerrar={onCerrar} titulo="Alergia" icono="shield-alert" tamano="sm" onSubmit={(e) => { e.preventDefault(); void guardar(); }}
      pie={<div className="ck-modal__foot-r"><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></div>}>
      <div className="ck-field"><span className="ck-label">Tipo</span>
        <div className="ck-chips hc-algtipo">
          {Object.entries(TIPOS_ALERGIA).map(([k, [l, ic]]) => (
            <button key={k} type="button" className={`ck-chip${v.tipo === k ? ' is-active' : ''}`} style={{ ['--k' as string]: '#dc2626' }} aria-pressed={v.tipo === k} onClick={() => setV((o) => ({ ...o, tipo: k }))}><Icono n={ic} /> {l}</button>
          ))}
        </div>
      </div>
      <div className="ck-grid">
        <div className="ck-field ck-span-2"><label className="ck-label" htmlFor="hcAlgAgente">Alérgeno <span className="req">*</span></label><input className="ck-input" id="hcAlgAgente" maxLength={150} placeholder="Penicilina, mariscos, látex…" autoFocus value={v.agente} onChange={p('agente')} /></div>
        <div className="ck-field ck-span-2"><label className="ck-label" htmlFor="hcAlgReac">Reacción</label><input className="ck-input" id="hcAlgReac" maxLength={200} placeholder="Urticaria, edema, broncoespasmo…" value={v.reaccion} onChange={p('reaccion')} /></div>
        <div className="ck-field ck-span-2"><span className="ck-label">Severidad</span>
          <div className="ck-chips">
            {Object.entries(SEVERIDADES).map(([k, [l, c]]) => (
              <button key={k} type="button" className={`ck-chip${v.severidad === k ? ' is-active' : ''}`} style={{ ['--k' as string]: c }} aria-pressed={v.severidad === k} onClick={() => setV((o) => ({ ...o, severidad: k }))}>{l}</button>
            ))}
          </div>
        </div>
        <div className="ck-field"><label className="ck-label" htmlFor="hcAlgFecha">Detectada</label><input type="date" className="ck-input" id="hcAlgFecha" max={hoy} value={v.fecha_deteccion} onChange={p('fecha_deteccion')} /></div>
        <div className="ck-field hc-switch-field"><Interruptor etiqueta="Confirmada" checked={v.confirmada} onChange={(e) => setV((o) => ({ ...o, confirmada: e.target.checked }))} /></div>
        <div className="ck-field ck-span-2"><label className="ck-label" htmlFor="hcAlgNotas">Notas</label><textarea className="ck-textarea" id="hcAlgNotas" rows={2} maxLength={2000} value={v.notas} onChange={p('notas')} /></div>
      </div>
    </Modal>
  );
}
