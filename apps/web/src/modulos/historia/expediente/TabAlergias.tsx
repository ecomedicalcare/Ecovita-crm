import { useState } from 'react';
import { SEVERIDADES, TIPOS_ALERGIA, type AlergiaHc, type ExpedienteHc } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Interruptor, Modal, Vacio, confirmar, fecha, toast } from '@/kit';
import { Campo, CampoArea } from '@/components/ecognia/Campos';
import { Fecha } from '@/components/ecognia/CamposTiempo';
import { useSalirSinGuardar } from '@/components/ecognia/Formulario';
import { Chip } from '@/components/ecognia/Chips';
import { Insignia } from '@/components/ecognia/Insignias';
import { enviar } from '../api';
import { GOTA, PIE_DER, REJILLA, ROTULO, TARJETA } from '../clases';
import { CabezaPane, conK, errorDe, sevI } from '../util';
// ModalAlergia también se abre desde el Consultorio, que no carga las utilidades de Historia (index.css las excluye)
import '@/estilos/modulos-propios.css';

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
          <Boton variante="soft" tamano="sm" icono="plus" onClick={() => setModal('nueva')}>Agregar alergia</Boton>
        </>} />
      {d.alergias.length ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {d.alergias.map((a) => {
            const s = sevI(a.severidad), t = TIPOS_ALERGIA[a.tipo] ?? ['Otra', 'circle-help'];
            return (
              <article key={a.id} style={conK(s.c)} className={`${TARJETA} border-l-4 border-l-k`}>
                <span className={GOTA}><Icono n={t[1]} /></span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <b className="text-base wrap-anywhere">{a.agente}</b>
                  <small className="text-xs text-muted-foreground">{t[0]}{a.fecha_deteccion ? ` · desde ${fecha(a.fecha_deteccion)}` : ''}{a.confirmada ? '' : <> · <em>sin confirmar</em></>}</small>
                  {a.reaccion && <p className="m-0 text-sm">{a.reaccion}</p>}{a.notas && <p className="m-0 text-xs text-muted-foreground">{a.notas}</p>}
                </div>
                <Insignia color={s.c}>{s.l}</Insignia>
                {ed && <div className="flex gap-2"><BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setModal(a)} /><BotonIcono icono="trash-2" tono="danger" etiqueta="Quitar" onClick={() => void quitar(a)} /></div>}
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
  const [falta, setFalta] = useState(false);
  const [base, setBase] = useState(v);
  const preguntar = useSalirSinGuardar(!!a && !ocupado && JSON.stringify(v) !== JSON.stringify(base));
  const cerrar = () => void preguntar().then((si) => si && onCerrar());
  if (a !== abierta) {
    setAbierta(a);
    setFalta(false);
    const ini = { tipo: x?.tipo ?? 'medicamento', agente: x?.agente ?? '', reaccion: x?.reaccion ?? '', severidad: x?.severidad ?? 'leve', fecha_deteccion: x?.fecha_deteccion ?? '', confirmada: x ? x.confirmada : true, notas: x?.notas ?? '' };
    if (a) { setV(ini); setBase(ini); }
  }
  const guardar = async () => {
    if (!v.agente.trim()) { setFalta(true); return; }
    setOcupado(true);
    try { await enviar('alergia_guardar', { hc_id: hcId, id: x?.id ?? '', ...v, confirmada: v.confirmada ? 1 : 0 }); toast('ok', 'Alergia guardada.'); onCerrar(); }
    catch (e) { toast('error', errorDe(e)); } finally { setOcupado(false); }
  };
  const p = <K extends keyof typeof v>(k: K) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((o) => ({ ...o, [k]: e.target.value }));
  return (
    <Modal abierto={!!a} onCerrar={onCerrar} antesDeCerrar={preguntar} titulo="Alergia" icono="shield-alert" tamano="sm" onSubmit={(e) => { e.preventDefault(); void guardar(); }}
      pie={<div className={PIE_DER}><Boton onClick={cerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></div>}>
      <div className="flex flex-col gap-4">
        <div role="group" aria-labelledby="hcAlgTipo" className="flex flex-col gap-2">
          <span id="hcAlgTipo" className={ROTULO}>Tipo</span>
          <div className="flex flex-wrap gap-2">
            {Object.entries(TIPOS_ALERGIA).map(([k, [l, ic]]) => (
              <Chip key={k} icono={ic} seleccionado={v.tipo === k} onClick={() => setV((o) => ({ ...o, tipo: k }))}>{l}</Chip>
            ))}
          </div>
        </div>
        <Campo etiqueta="Alérgeno" obligatorio error={falta && !v.agente.trim() ? 'Escribe el alérgeno.' : undefined} maxLength={150} placeholder="Penicilina, mariscos, látex…" autoFocus value={v.agente} onChange={p('agente')} />
        <Campo etiqueta="Reacción" maxLength={200} placeholder="Urticaria, edema, broncoespasmo…" value={v.reaccion} onChange={p('reaccion')} />
        <div role="group" aria-labelledby="hcAlgSev" className="flex flex-col gap-2">
          <span id="hcAlgSev" className={ROTULO}>Severidad</span>
          <div className="flex flex-wrap gap-2">
            {Object.entries(SEVERIDADES).map(([k, [l, c]]) => (
              <Chip key={k} color={c} seleccionado={v.severidad === k} onClick={() => setV((o) => ({ ...o, severidad: k }))}>{l}</Chip>
            ))}
          </div>
        </div>
        <div className={`${REJILLA} items-end`}>
          <Fecha etiqueta="Detectada" max={hoy} valor={v.fecha_deteccion} onCambiar={(f) => setV((o) => ({ ...o, fecha_deteccion: f }))} />
          <div className="flex min-h-12 items-center"><Interruptor etiqueta="Confirmada" checked={v.confirmada} onChange={(e) => setV((o) => ({ ...o, confirmada: e.target.checked }))} /></div>
        </div>
        <CampoArea etiqueta="Notas" rows={2} maxLength={2000} contador="cerca" value={v.notas} onChange={p('notas')} />
      </div>
    </Modal>
  );
}
