import { useState } from 'react';
import { MOTIVOS_FIN, VIAS, type ExpedienteHc, type TratamientoHc } from '@ecovita/shared';
import { Autocompletar, Boton, BotonEnlace, BotonIcono, Icono, Modal, confirmar, fecha, toast } from '@/kit';
import { enCrm, enviar, meds, type MedCatalogo } from '../api';
import { CabezaPane, alergiaDe, errorDe } from '../util';
import '@/kit/estilos/modulos/historia.css';

/**
 * Medicación: activos y finalizados (plegados), finalizar con motivo, reactivar, «sin medicación habitual», receta con
 * la activa y el modal con el Vademécum (posología usual) y aviso si el paciente es alérgico.
 */
export function TabMedicacion({ d, hoy, alerta }: { d: ExpedienteHc; hoy: string; alerta: boolean }) {
  const ed = d.puede.editar;
  const act = d.tratamientos.filter((t) => t.activo), fin = d.tratamientos.filter((t) => !t.activo);
  const sinMed = d.hc.no_aplica.includes('tratamientos');
  const [modal, setModal] = useState<TratamientoHc | 'nueva' | null>(null);
  const ejecutar = async (accion: string, datos: Record<string, unknown>, ok?: string) => {
    try { const r = await enviar(accion, datos); if (ok ?? r.msg) toast('ok', ok ?? r.msg!); } catch (e) { toast('error', errorDe(e)); }
  };
  const finalizar = async (t: TratamientoHc) => {
    const r = await confirmar({ title: `Finalizar ${t.medicamento}`, input: 'select', inputOptions: Object.fromEntries(MOTIVOS_FIN.map((m) => [m, m])), confirmButtonText: 'Finalizar' });
    if (r.isConfirmed) void ejecutar('tratamiento_estado', { id: t.id, activo: 0, motivo: r.value });
  };
  const fila = (t: TratamientoHc, i: number) => (
    <article key={t.id} className={`hc-trc${t.activo ? '' : ' is-off'}`} style={{ ['--i' as string]: i }}>
      <span className="hc-trc__ico"><Icono n="pill" /></span>
      <div className="hc-trc__t">
        <b>{t.medicamento}</b>{t.principio_activo && <> <small>{t.principio_activo}</small></>}
        <p>{[t.dosis, VIAS[t.via ?? ''] ?? t.via, t.frecuencia, t.duracion].filter(Boolean).join(' · ')}</p>
        <small className="ck-muted">Desde {fecha(t.fecha_inicio)}{t.fecha_fin ? ` hasta ${fecha(t.fecha_fin)}` : ''}{t.c_dx ? ` · por ${t.c_dx}` : ''}{t.motivo_fin ? ` · ${t.motivo_fin}` : ''}</small>
        {t.indicaciones && <small>{t.indicaciones}</small>}
      </div>
      {ed && (
        <div className="ck-acts">
          {t.activo ? <Boton variante="ghost" tamano="sm" icono="circle-stop" onClick={() => void finalizar(t)}>Finalizar</Boton>
            : <Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={() => void ejecutar('tratamiento_estado', { id: t.id, activo: 1 })}>Reactivar</Boton>}
          <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setModal(t)} />
        </div>
      )}
    </article>
  );
  return (
    <>
      <CabezaPane ico="pill" titulo="Medicación" sub="Lo indicado en las consultas se agrega solo; aquí también puedes registrar la medicación habitual."
        cta={<>
          {act.length > 0 && <BotonEnlace variante="ghost" tamano="sm" icono="file-plus-2" href={enCrm.receta(d.paciente.id, { hc: d.hc.id })}>Receta con la activa</BotonEnlace>}
          {ed && <Boton variante="primary" tamano="sm" icono="plus" onClick={() => setModal('nueva')}>Agregar</Boton>}
        </>} />
      <h4 className="hc-sub"><Icono n="circle-play" /> Activos <span className="hc-count">{act.length}</span></h4>
      {act.length ? <div className="hc-trlist">{act.map(fila)}</div> : (
        <div className="hc-box__vacio hc-pad">
          {sinMed ? 'Sin medicación habitual.' : 'Ningún medicamento activo.'}
          {ed && !sinMed && <> <button type="button" className="hc-a" onClick={() => void ejecutar('no_aplica', { hc_id: d.hc.id, seccion: 'tratamientos', valor: 1 }, 'Registrado: sin medicación habitual.')}>Marcar «sin medicación habitual»</button></>}
        </div>
      )}
      {fin.length > 0 && (
        <details className="hc-fin">
          <summary><Icono n="archive" /> Finalizados <span className="hc-count">{fin.length}</span></summary>
          <div className="hc-trlist">{fin.map(fila)}</div>
        </details>
      )}
      <ModalTratamiento t={modal} d={d} hoy={hoy} alerta={alerta} onCerrar={() => setModal(null)} />
    </>
  );
}

const VACIO = { medicamento: '', medicamento_id: 0, principio_activo: '', dosis: '', via: 'oral', frecuencia: '', duracion: '', fecha_inicio: '', fecha_fin: '', indicaciones: '' };
function ModalTratamiento({ t, d, hoy, alerta, onCerrar }: { t: TratamientoHc | 'nueva' | null; d: ExpedienteHc; hoy: string; alerta: boolean; onCerrar: () => void }) {
  const x = t && t !== 'nueva' ? t : null;
  const [v, setV] = useState(VACIO);
  const [abierto, setAbierto] = useState<typeof t>(null);
  const [ocupado, setOcupado] = useState(false);
  if (t !== abierto) {
    setAbierto(t);
    if (t) setV({ medicamento: x?.medicamento ?? '', medicamento_id: x?.medicamento_id ?? 0, principio_activo: x?.principio_activo ?? '', dosis: x?.dosis ?? '', via: x?.via ?? 'oral',
      frecuencia: x?.frecuencia ?? '', duracion: x?.duracion ?? '', fecha_inicio: x?.fecha_inicio ?? hoy, fecha_fin: x?.fecha_fin ?? '', indicaciones: x?.indicaciones ?? '' });
  }
  const alg = alergiaDe(`${v.medicamento} ${v.principio_activo}`, d.alergias, alerta);
  const elegir = (m: MedCatalogo) => setV((o) => ({
    ...o, medicamento: [m.nombre_comercial, m.concentracion].filter(Boolean).join(' '), medicamento_id: m.id, principio_activo: m.principio_activo ?? '',
    dosis: o.dosis || m.dosis_usual || '', via: m.via_usual && VIAS[m.via_usual] ? m.via_usual : o.via, frecuencia: o.frecuencia || m.frecuencia_usual || '', duracion: o.duracion || m.duracion_usual || '',
  }));
  const guardar = async () => {
    if (!v.medicamento.trim()) return toast('warn', 'Escribe el medicamento.');
    setOcupado(true);
    try { await enviar('tratamiento_guardar', { hc_id: d.hc.id, id: x?.id ?? '', ...v, medicamento_id: v.medicamento_id || '' }); toast('ok', 'Medicación guardada.'); onCerrar(); }
    catch (e) { toast('error', errorDe(e)); } finally { setOcupado(false); }
  };
  const p = (k: keyof typeof VACIO) => ({ value: String(v[k] ?? ''), onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV((o) => ({ ...o, [k]: e.target.value })) });
  return (
    <Modal abierto={!!t} onCerrar={onCerrar} titulo="Medicación" icono="pill" onSubmit={(e) => { e.preventDefault(); void guardar(); }}
      pie={<div className="ck-modal__foot-r"><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></div>}>
      <div className="ck-grid ck-grid--3">
        <div className="ck-field ck-span-2"><label className="ck-label" htmlFor="hcTrMed">Medicamento <span className="req">*</span></label>
          <div className="hc-acwrap">
            <Autocompletar<MedCatalogo> id="hcTrMed" maxLength={150} placeholder="Busca en el Vademécum…" autoFocus buscar={meds} elegir={elegir}
              texto={v.medicamento} onTexto={(s) => setV((o) => ({ ...o, medicamento: s, medicamento_id: 0 }))}
              pintar={(m) => <><span className="ck-rec__ico hc-ac-pill"><Icono n="pill" /></span><div className="ck-ac__t"><b>{m.nombre_comercial}{m.concentracion ? ` ${m.concentracion}` : ''}</b><small>{[m.principio_activo, m.forma_farmaceutica].filter(Boolean).join(' · ')}</small></div></>} />
          </div>
          {alg && <span className="hc-allergy-warn"><Icono n="shield-alert" /> El paciente es alérgico a {alg.agente}</span>}
        </div>
        <div className="ck-field"><label className="ck-label" htmlFor="hcTrPa">Principio activo</label><input className="ck-input" id="hcTrPa" maxLength={120} {...p('principio_activo')} /></div>
        <div className="ck-field"><label className="ck-label" htmlFor="hcTrDosis">Dosis</label><input className="ck-input" id="hcTrDosis" maxLength={60} placeholder="1 tableta" {...p('dosis')} /></div>
        <div className="ck-field"><label className="ck-label" htmlFor="hcTrVia">Vía</label><select className="ck-select" id="hcTrVia" {...p('via')}>{Object.entries(VIAS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <div className="ck-field"><label className="ck-label" htmlFor="hcTrFrec">Frecuencia</label><input className="ck-input" id="hcTrFrec" maxLength={60} placeholder="cada 8 horas" list="hcFrecList" {...p('frecuencia')} /></div>
        <div className="ck-field"><label className="ck-label" htmlFor="hcTrDur">Duración</label><input className="ck-input" id="hcTrDur" maxLength={60} placeholder="7 días, indefinido…" list="hcDurList" {...p('duracion')} /></div>
        <div className="ck-field"><label className="ck-label" htmlFor="hcTrIni">Desde</label><input type="date" className="ck-input" id="hcTrIni" {...p('fecha_inicio')} /></div>
        <div className="ck-field"><label className="ck-label" htmlFor="hcTrFin">Hasta</label><input type="date" className="ck-input" id="hcTrFin" min={v.fecha_inicio || undefined} {...p('fecha_fin')} /></div>
        <div className="ck-field ck-span-all"><label className="ck-label" htmlFor="hcTrInd">Indicaciones</label><textarea className="ck-textarea" id="hcTrInd" rows={2} maxLength={2000} {...p('indicaciones')} /></div>
      </div>
    </Modal>
  );
}
