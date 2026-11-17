import { useEffect, useRef, useState } from 'react';
import type { ResumenVad } from '@ecovita/shared';
import { Boton, Icono, Interruptor, Modal, confirmar, toast } from '@/kit';
import { duplicado, enviar, ficha } from './api';
import { DURS, FORMAS, FRECS, VIAS_FORM, sig } from './util';

/** Nuevo / editar medicamento (vademecum.js · Form): aviso de duplicado mientras se escribe, vista de la receta y completitud. */
const VACIO = { nombre_comercial: '', principio_activo: '', concentracion: '', forma_farmaceutica: '', categoria: '', laboratorio: '', dosis_usual: '', via_usual: '',
  frecuencia_usual: '', duracion_usual: '', indicaciones: '', contraindicaciones: '', reacciones_adversas: '', requiere_receta: true, es_controlado: false };
type Form = typeof VACIO;
export interface PedidoMed { id: number; enfocar?: string }
interface Props { pedido: PedidoMed | null; r: ResumenVad | null | undefined; onCerrar: () => void; alGuardar: (id: number) => void; reactivar: (id: number, nombre: string) => void }

export function ModalMed({ pedido, r, onCerrar, alGuardar, reactivar }: Props) {
  const [f, setF] = useState<Form>(VACIO);
  const [sucio, setSucio] = useState(false), [ocupado, setOcupado] = useState(false);
  const [dup, setDup] = useState<Awaited<ReturnType<typeof duplicado>>>(null);
  const caja = useRef<HTMLDivElement>(null);
  const id = pedido?.id ?? 0;
  useEffect(() => {
    if (!pedido) return;
    setF(VACIO); setSucio(false); setDup(null);
    if (pedido.id) void ficha(pedido.id).then(({ medicamento: m }) => {
      setF(Object.fromEntries(Object.entries(VACIO).map(([k, v]) => [k, typeof v === 'boolean' ? !!m[k as keyof typeof m] : String(m[k as keyof typeof m] ?? '')])) as Form);
      if (pedido.enfocar) window.setTimeout(() => caja.current?.querySelector<HTMLElement>(`[name="${pedido.enfocar}"]`)?.focus(), 120);
    }).catch((e: Error) => { toast('error', e.message); onCerrar(); });
  }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // ¿ya existe ese nombre + concentración?
    if (!pedido || f.nombre_comercial.trim().length < 2) return setDup(null);
    const t = window.setTimeout(() => void duplicado(f.nombre_comercial.trim(), f.concentracion.trim(), id).then(setDup).catch(() => undefined), 350);
    return () => window.clearTimeout(t);
  }, [f.nombre_comercial, f.concentracion]); // eslint-disable-line react-hooks/exhaustive-deps

  const poner = (k: keyof Form, v: string | boolean) => { setF((x) => ({ ...x, [k]: v, ...(k === 'es_controlado' && v ? { requiere_receta: true } : {}) })); setSucio(true); };
  const campo = (k: keyof Form, l: string, o: { req?: boolean; max?: number; ph?: string; list?: string; span?: boolean } = {}) => (
    <label className={`vd-campo${o.span ? ' is-2' : ''}`}><span className="ck-label">{l}{o.req && <span className="req"> *</span>}</span>
      <input className="ck-input" name={k} value={f[k] as string} maxLength={o.max} placeholder={o.ph} list={o.list} onChange={(e) => poner(k, e.target.value)} required={o.req} /></label>);
  const area = (k: keyof Form, l: string, ph: string) => <label className="vd-campo"><span className="ck-label">{l}</span><textarea className="ck-textarea" name={k} rows={3} placeholder={ph} value={f[k] as string} onChange={(e) => poner(k, e.target.value)} /></label>;
  const s = sig(f), nom = [f.nombre_comercial.trim(), f.concentracion.trim()].filter(Boolean).join(' ');
  const llenos = (['nombre_comercial', 'principio_activo', 'concentracion', 'forma_farmaceutica', 'categoria', 'dosis_usual', 'frecuencia_usual', 'duracion_usual', 'indicaciones', 'contraindicaciones'] as const).filter((k) => f[k].trim()).length;
  const pct = llenos * 10, kc = pct >= 80 ? '#059669' : pct >= 50 ? '#d97706' : '#94a3b8';
  const antesDeCerrar = async () => !sucio || (await confirmar({ title: '¿Cerrar sin guardar?', text: 'Se perderán los cambios de este medicamento.', confirmButtonText: 'Cerrar sin guardar', confirmButtonColor: '#dc2626' })).isConfirmed;
  const guardar = async () => {
    if (!f.nombre_comercial.trim() || !f.principio_activo.trim()) return toast('warn', 'Nombre comercial y principio activo son obligatorios.');
    if (dup) return toast('warn', `Ya existe «${dup.nombre_comercial}${dup.concentracion ? ` ${dup.concentracion}` : ''}» en el Vademécum.`);
    setOcupado(true);
    try { const x = await enviar<{ id: number; msg: string }>('guardar', { ...f, id }); setSucio(false); onCerrar(); toast('ok', x.msg); alGuardar(x.id); }
    catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo guardar.'); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} antesDeCerrar={antesDeCerrar} tamano="lg" acento="#059669" icono="pill" titulo={id ? 'Editar medicamento' : 'Nuevo medicamento'}
      subtitulo="Los campos con * son obligatorios. La posología sugerida se usa para llenar la receta sola."
      pie={<div className="vd-pie"><span className="vd-comp" style={{ ['--k' as string]: kc }}><span className="vd-anillo" style={{ ['--p' as string]: `${pct}%` }}><b>{pct}</b></span> Ficha completa al {pct}%</span>
        <span className="vd-pie__r"><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></span></div>}>
      <div className="vd-form" ref={caja}>
        <fieldset><legend>Identificación</legend>
          <div className="vd-grid">{campo('nombre_comercial', 'Nombre comercial', { req: true, max: 200, ph: 'Ej.: Amoxil' })}{campo('principio_activo', 'Principio activo', { req: true, max: 200, ph: 'Ej.: Amoxicilina' })}</div>
          {dup && <div className="vd-dup"><Icono n="copy" /><div><b>Ya existe «{dup.nombre_comercial}{dup.concentracion ? ` ${dup.concentracion}` : ''}»{dup.activo ? '' : ' (desactivado)'}.</b>
            <small>{dup.activo ? 'Usa otra concentración o edita el existente.' : 'Puedes reactivarlo en vez de crear uno nuevo.'}</small></div>
            {!dup.activo && <Boton variante="soft" tamano="sm" icono="rotate-ccw" onClick={() => { onCerrar(); reactivar(dup.id, dup.nombre_comercial); }}>Reactivar</Boton>}</div>}
          <div className="vd-grid is-4">{campo('concentracion', 'Concentración', { max: 100, ph: '500mg · 5mg/5ml' })}{campo('forma_farmaceutica', 'Forma farmacéutica', { max: 60, ph: 'Tableta…', list: 'vdFormas' })}
            {campo('categoria', 'Categoría', { max: 100, ph: 'Antibiótico…', list: 'vdCats' })}{campo('laboratorio', 'Laboratorio', { max: 150, ph: 'Fabricante' })}</div>
          <datalist id="vdFormas">{[...new Set([...FORMAS, ...(r?.formas ?? [])])].map((x) => <option key={x} value={x} />)}</datalist>
          <datalist id="vdCats">{(r?.categorias ?? []).map((x) => <option key={x.c} value={x.c} />)}</datalist>
        </fieldset>
        <fieldset className="vd-poso"><legend>Posología sugerida <span className="vd-poso__tip">se completa sola en la receta</span></legend>
          <div className="vd-grid is-4">{campo('dosis_usual', 'Dosis usual (referencia)', { max: 200, ph: 'Ej.: 1 cápsula cada 8 horas por 7 días', span: true })}
            <label className="vd-campo"><span className="ck-label">Vía</span><select className="ck-select" name="via_usual" value={f.via_usual} onChange={(e) => poner('via_usual', e.target.value)}><option value="">—</option>{VIAS_FORM.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            {campo('frecuencia_usual', 'Frecuencia', { max: 80, ph: 'cada 8 horas', list: 'vdFrecs' })}{campo('duracion_usual', 'Duración', { max: 80, ph: '7 días', list: 'vdDurs' })}
            <div className="vd-campo is-prev"><span className="ck-label">Así saldrá en la receta</span><div className="vd-sig">{nom || s || f.dosis_usual ? <><b>{nom || 'Medicamento'}</b>{f.dosis_usual && <span>{f.dosis_usual}</span>}
              {s ? <em><Icono n="sparkles" /> {s}</em> : <em className="is-soft">Añade vía, frecuencia y duración</em>}</> : <em className="is-soft">Escribe la posología para ver cómo saldrá en la receta</em>}</div></div></div>
          <datalist id="vdFrecs">{FRECS.map((x) => <option key={x} value={x} />)}</datalist><datalist id="vdDurs">{DURS.map((x) => <option key={x} value={x} />)}</datalist>
        </fieldset>
        <fieldset><legend>Información clínica</legend>
          <div className="vd-grid is-3">{area('indicaciones', 'Indicaciones', 'Para qué se usa')}{area('contraindicaciones', 'Contraindicaciones', 'Cuándo NO usarlo')}{area('reacciones_adversas', 'Reacciones adversas', 'Efectos secundarios')}</div>
        </fieldset>
        <div className="vd-switches">
          <Interruptor checked={f.requiere_receta} disabled={f.es_controlado} onChange={(e) => poner('requiere_receta', e.target.checked)} etiqueta={<span><b>Requiere receta médica</b><small>Si lo apagas, se marca como venta libre</small></span>} />
          <Interruptor checked={f.es_controlado} onChange={(e) => poner('es_controlado', e.target.checked)} etiqueta={<span><b>Medicamento controlado</b><small>Pide confirmación al recetar · siempre requiere receta</small></span>} />
        </div>
      </div>
    </Modal>
  );
}
