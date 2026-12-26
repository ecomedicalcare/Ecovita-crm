import { useEffect, useMemo, useRef, useState } from 'react';
import type { DocEditar, OpcionesDocs } from '@ecovita/shared';
import { Alternar, Boton, Cargando, Icono, Modal, confirmar, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { documento, enviar, tipoDe, type Ambito } from '../api';
import { verPdf } from '../envio/util';
import { abrirEspera } from '@/lib/ventanaDoc';
import { Base, type Pac } from './Base';
import { Indicacion } from './Indicacion';
import { Receta } from './Receta';
import { SIGNOS0, nuevoMed, signosLimpios, type Med, type Signos } from './estado';

/**
 * «Nueva receta / Nueva orden» y «Editar» (Modal de indicaciones.js). En Recetas: modo Receta (medicamentos) o
 * Indicación (general, reposo, dieta y los propios); en Órdenes: Estudios, Laboratorio y Referimientos. Todo lo que
 * tenga contenido se emite junto (un PDF por documento). Pregunta antes de cerrar con cambios, si falta el diagnóstico
 * (cuando Configuraciones lo pide) y si la receta lleva controlados.
 */
export interface PedidoEmitir { modo?: 'receta' | 'indicacion'; tipo?: string; pac?: Pac; editar?: number; dx?: string; meds?: Partial<Med>[];
  /** con-4: se emite desde esta consulta; firma su médico y no se le cambia el paciente. */
  consulta?: { id: number; medico: number } }
interface Props { ambito: Ambito; op: OpcionesDocs; pedido: PedidoEmitir | null; onCerrar: () => void; alPapelera?: (d: DocEditar) => void;
  /** Quien lo abre sigue por su cuenta al guardar. `ventana`: la que espera el PDF («Guardar e imprimir»). */
  alEmitir?: (ids: number[], msg: string, ventana?: Window | null) => void }

const texto = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function ModalEmitir({ ambito, op, pedido, onCerrar, alPapelera, alEmitir }: Props) {
  const tiposInd = useMemo(() => op.tipos.filter((t) => t.ambito === ambito && t.clave !== 'receta'), [op, ambito]);
  const [modo, setModo] = useState<'receta' | 'indicacion'>('indicacion');
  const [edit, setEdit] = useState<DocEditar | null>(null);
  const [pac, setPac] = useState<Pac | null>(null);
  const [med, setMed] = useState<number | null>(null);
  const [fecha, setFecha] = useState(op.hoy);
  const [dx, setDx] = useState(''); const [sv, setSv] = useState<Signos>(SIGNOS0); const [verSv, setVerSv] = useState(false);
  const [actual, setActual] = useState(tiposInd[0]?.clave ?? 'general');
  const [textos, setTextos] = useState<Record<string, string>>({});
  const [meds, setMeds] = useState<Med[]>([]);
  const [sucio, setSucio] = useState(false); const [ocupado, setOcupado] = useState(false);
  const [invalidos, setInvalidos] = useState<Record<string, string[]>>({}); const [intento, setIntento] = useState(false);
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pedido) return;
    let vivo = true;
    setEdit(null); setPac(pedido.pac ?? null); setMed(pedido.consulta?.medico ?? op.medicoDef); setFecha(op.hoy); setDx(pedido.dx ?? ''); setSv(SIGNOS0); setVerSv(false); setTextos({}); setInvalidos({}); setIntento(false);
    setMeds((pedido.meds ?? []).slice(0, op.opc.maxMeds).map((m) => nuevoMed(m)));
    setActual(pedido.tipo && tiposInd.some((t) => t.clave === pedido.tipo) ? pedido.tipo : tiposInd[0]?.clave ?? 'general');
    setModo(ambito === 'ordenes' ? 'indicacion' : pedido.modo ?? 'receta');
    if (pedido.editar) void documento(pedido.editar).then((d) => {
      if (!vivo) return;
      setEdit(d); setPac({ id: d.paciente_id, nombre: d.paciente, cedula: d.cedula, edad: d.edad }); setMed(d.medico_id); setFecha(d.fecha_emision); setDx(d.diagnostico ?? '');
      if (d.signos && Object.keys(d.signos).length) { setSv({ ...SIGNOS0, ...(d.signos as Partial<Signos>) }); setVerSv(true); }
      setMeds(d.medicamentos.map((m) => nuevoMed({ ...m, vademecum_id: m.vademecum_id ?? null, es_controlado: !!m.es_controlado } as Partial<Med>)));
      if (d.tipo === 'receta') setModo('receta'); else { setTextos({ [d.tipo]: d.cuerpo }); setActual(d.tipo); setModo('indicacion'); }
    }).catch((e: Error) => { if (vivo) { toast('error', e.message); onCerrar(); } });
    setSucio(false);
    return () => { vivo = false; };
  }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps

  const conTexto = tiposInd.filter((t) => (textos[t.clave] ?? '').trim()).map((t) => t.clave);
  const sale = edit ? [edit.tipo] : [...conTexto, ...(meds.length ? ['receta'] : [])];
  const tocar = <T,>(f: (v: T) => void) => (v: T) => { f(v); setSucio(true); };

  const antesDeCerrar = async () => (!sucio ? true : (await confirmar({ title: '¿Cerrar sin guardar?', text: 'Se perderá lo que escribiste en este formulario.', confirmButtonText: 'Cerrar sin guardar', cancelButtonText: 'Seguir editando', confirmButtonColor: 'danger' })).isConfirmed);

  const validar = () => {
    const malos: Record<string, string[]> = {};
    for (const m of meds) { const f = (['dosis', 'frecuencia', 'duracion'] as const).filter((k) => !m[k].trim()); if (f.length) malos[m._k] = f; }
    setInvalidos(malos); setIntento(true);
    // Lo que falta se marca en su campo y el foco va al primero (SIS-7)
    const alPrimero = () => setTimeout(() => caja.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 60);
    if (!pac || !med || !fecha) { alPrimero(); toast('warn', !pac ? 'Elige el paciente.' : !med ? 'Elige el médico que firma.' : 'Indica la fecha de emisión.'); return false; }
    const primero = meds.find((m) => malos[m._k]);
    if (primero) { setModo('receta'); alPrimero(); toast('warn', `«${primero.nombre_medicamento}» necesita ${malos[primero._k]!.join(', ').replace('duracion', 'duración')}.`); return false; }
    return true;
  };

  const guardar = async (imprimir = false) => {
    if (!validar()) return;
    // Primero, que haya algo que emitir; después se pregunta por el diagnóstico
    const cuerpo = edit ? (textos[edit.tipo] ?? '').trim() : '';
    if (edit?.tipo === 'receta' && !meds.length) return void toast('warn', 'Una receta necesita al menos un medicamento.');
    if (edit && !['receta', 'general'].includes(edit.tipo) && cuerpo.length < 3) return void toast('warn', 'La indicación está vacía.');
    if (!edit && !sale.length) return void toast('warn', 'No hay nada que emitir: escribe una indicación o agrega un medicamento.');
    if (op.opc.pideDx && !dx.trim() && !(await confirmar({ title: 'Sin diagnóstico', html: 'No escribiste el <b>diagnóstico</b>. ¿Emitir de todos modos?', confirmButtonText: 'Sí, emitir', cancelButtonText: 'Escribirlo' })).isConfirmed) return;
    const base = { paciente_id: pac!.id, medico_id: med, fecha_emision: fecha, diagnostico: dx.trim(), signos: signosLimpios(sv), consulta_id: pedido?.consulta?.id };
    const medicamentos = meds.map(({ _k: _x, dosis_usual: _d, ...m }) => m);
    let espera: Window | null | undefined;
    setOcupado(true);
    try {
      if (edit) {
        if (imprimir) espera = abrirEspera();
        const r = await enviar('editar', { ...base, id: edit.id, cuerpo, medicamentos });
        setSucio(false); onCerrar();
        if (alEmitir) return alEmitir([edit.id], r.msg, espera);
        toast('ok', r.msg, { accion: { txt: 'Ver PDF', fn: () => verPdf([edit.id]) } });
        return;
      }
      if (meds.some((m) => m.es_controlado) && !(await confirmar({ title: 'Incluye medicamentos controlados', html: 'La receta lleva uno o más <b>medicamentos controlados</b>. ¿Emitirla?', confirmButtonText: 'Sí, emitir', confirmButtonColor: 'danger' })).isConfirmed) return;
      if (imprimir) espera = abrirEspera();
      const r = await enviar<{ msg: string; docs: { id: number; numero: string; tipo: string }[] }>('emitir', { ...base, docs: conTexto.map((k) => ({ tipo: k, cuerpo: textos[k]!.trim() })), medicamentos });
      setSucio(false); onCerrar();
      if (alEmitir) return alEmitir(r.docs.map((d) => d.id), r.msg, espera);
      const lista = r.docs.map((d) => { const t = tipoDe(op.tipos, d.tipo); return `<li><b>${texto(t.titulo)}</b> · ${texto(d.numero)}</li>`; }).join('');
      const v = await confirmar({ icon: 'success', title: r.docs.length > 1 ? `${r.docs.length} documentos emitidos` : 'Documento emitido', html: `<ul class="m-0 grid list-none gap-2 p-0">${lista}</ul>`,
        confirmButtonText: op.perm.imprimir ? 'Ver los PDF' : 'Listo', cancelButtonText: 'Listo', showCancelButton: op.perm.imprimir, confirmButtonColor: 'var(--ck-acc)' });
      if (v.isConfirmed && op.perm.imprimir) verPdf(r.docs.map((d) => d.id));
    } catch (e) { espera?.close(); toast('error', e instanceof Error ? e.message : 'No se pudo guardar.'); } finally { setOcupado(false); }
  };

  const conImprimir = !!alEmitir && op.perm.imprimir;
  const cargando = !!pedido?.editar && !edit;
  const titulo = cargando ? 'Editar documento' : edit ? `Editar ${tipoDe(op.tipos, edit.tipo).label.toLowerCase()} · ${edit.numero}` : ambito === 'ordenes' ? 'Nueva orden' : modo === 'receta' ? 'Nueva receta' : 'Nueva indicación';
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} antesDeCerrar={antesDeCerrar} titulo={titulo} icono={modo === 'receta' ? 'pill' : ambito === 'ordenes' ? 'flask-conical' : 'clipboard-plus'} tamano="lg"
      subtitulo={modo === 'receta' ? 'Los medicamentos salen en un PDF de receta (Tx), aparte de las indicaciones.' : 'Cada pestaña con contenido se emite como un documento con su propio PDF.'}
      pie={<>
        <div className="flex min-w-0 flex-1 basis-64 flex-wrap items-center gap-2 text-sm">{edit ? <span>Editando <b>{edit.numero}</b></span> : sale.length ? <><span>Se emitirá{sale.length > 1 ? 'n' : ''} <b>{sale.length}</b> PDF:</span>
          {sale.map((k) => { const t = tipoDe(op.tipos, k); return <Insignia key={k} color={t.color} icono={t.ico}>{t.label}</Insignia>; })}</>
          : !cargando && <span className="flex items-center gap-2 text-muted-foreground"><Icono n="info" className="size-4 flex-none" /> Escribe una indicación o agrega un medicamento.</span>}</div>
        <div className="ml-auto flex flex-wrap gap-2 max-md:w-full">
          {edit && op.perm.eliminar && alPapelera && <Boton variante="danger-ghost" icono="trash-2" onClick={() => alPapelera(edit)}>Papelera</Boton>}
          <Boton variante="ghost" onClick={() => void antesDeCerrar().then((ok) => ok && onCerrar())}>Cancelar</Boton>
          <Boton variante={conImprimir ? undefined : 'primary'} icono="send" ocupado={ocupado} disabled={cargando} onClick={() => void guardar()}>{edit ? 'Guardar cambios' : sale.length > 1 ? `Emitir ${sale.length} documentos` : 'Emitir'}</Boton>
          {conImprimir && <Boton variante="primary" icono="printer" ocupado={ocupado} disabled={cargando} onClick={() => void guardar(true)}>{edit ? 'Guardar e imprimir' : 'Emitir e imprimir'}</Boton>}
        </div></>}>
      {cargando ? <Cargando /> : <div ref={caja} className="grid min-w-0 grid-cols-1 gap-6">
      {ambito === 'recetas' && (!edit || edit.tipo === 'general') && (
        <Alternar className="justify-self-start" etiqueta="Qué vas a emitir" valor={modo} onCambiar={(v) => setModo(v as 'receta' | 'indicacion')}
          opciones={[{ valor: 'receta', etiqueta: `Receta (Tx)${meds.length ? ` · ${meds.length}` : ''}` }, { valor: 'indicacion', etiqueta: `Indicaciones${conTexto.length ? ` · ${conTexto.length}` : ''}` }]} />
      )}
      <Base op={op} pac={pac} setPac={tocar(setPac)} med={med} setMed={tocar(setMed)} fecha={fecha} setFecha={tocar(setFecha)} dx={dx} setDx={tocar(setDx)} sv={sv} setSv={tocar(setSv)} verSv={verSv} setVerSv={setVerSv} fijos={!!pedido?.consulta} intento={intento} />
      {modo === 'receta' ? <Receta meds={meds} setMeds={tocar(setMeds)} max={op.opc.maxMeds} alertaCtrl={op.opc.alertaCtrl} avisar={(t, m) => toast(t, m)} invalidos={invalidos} />
        : <Indicacion tipos={edit ? tiposInd.filter((t) => t.clave === edit.tipo) : tiposInd} actual={actual} setActual={setActual} textos={textos} instr={op.opc.instr}
          setTexto={(k, t) => { setTextos((x) => ({ ...x, [k]: t })); setSucio(true); }} soloUno={!!edit} />}
      {edit?.tipo === 'general' && modo === 'indicacion' && meds.length > 0 && <p className="m-0 text-sm text-muted-foreground">Este documento también lleva {meds.length} medicamento{meds.length === 1 ? '' : 's'}: edítalos en «Receta».</p>}
      </div>}
    </Modal>
  );
}
