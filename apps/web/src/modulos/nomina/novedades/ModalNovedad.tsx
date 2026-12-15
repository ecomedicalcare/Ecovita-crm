import { useEffect, useState } from 'react';
import { nombreQuincena, novedadSchema, type ConceptoNomina, type NovedadFila } from '@ecovita/shared';
import { Alternar, Boton, CampoControl, Modal, money } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { useConsulta } from '@/lib/consulta';
import { claveFicha, ficha, guardarNovedad } from '../api';
import { APOYO, CAMPOS } from '../clases';
import { hacer, opcionesQuincena, quincenaActual } from './comun';
import { ElegirEmpleado } from './ElegirEmpleado';

/**
 * Registrar o editar una novedad (nom-2, §3.2). Única (una quincena) o fija (se repite hasta una quincena o sin fin).
 * Con cantidad × tarifa (horas extra) el monto sale solo. La cuota sindical pide la autorización escrita y el embargo, la
 * marca de orden por menores para pasar de 1/3; los topes los revisa la API con el salario vigente (arts. 200 y 201).
 */
type Form = { empleado: { id: number; nombre: string } | null; concepto_id: string; repeticion: 'unica' | 'fija'; desde: string; hasta: string;
  cantidad: string; tarifa: string; monto: string; motivo: string; autorizacion: boolean; orden_menores: boolean; documento_id: string };
const VACIO = (): Form => ({ empleado: null, concepto_id: '', repeticion: 'unica', desde: quincenaActual(), hasta: '', cantidad: '', tarifa: '', monto: '',
  motivo: '', autorizacion: false, orden_menores: false, documento_id: '' });
const desde = (n: NovedadFila): Form => ({ empleado: { id: n.empleado_id, nombre: n.empleado }, concepto_id: String(n.concepto_id), repeticion: n.repeticion,
  desde: n.desde, hasta: n.hasta ?? '', cantidad: n.cantidad === null ? '' : String(n.cantidad), tarifa: n.tarifa === null ? '' : String(n.tarifa),
  monto: String(n.monto), motivo: n.motivo, autorizacion: false, orden_menores: false, documento_id: n.documento_id ? String(n.documento_id) : '' });

export function ModalNovedad({ n, conceptos, onCerrar }: { n: NovedadFila | 'nueva' | null; conceptos: ConceptoNomina[]; onCerrar: () => void }) {
  const [f, setF] = useState<Form>(VACIO);
  const [err, setErr] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (n) { setF(n === 'nueva' ? VACIO() : desde(n)); setErr(null); } }, [n]);
  const pon = (x: Partial<Form>) => { setF((a) => ({ ...a, ...x })); setErr(null); };
  const c = conceptos.find((x) => String(x.id) === f.concepto_id);
  const porCantidad = c?.forma === 'cantidad';
  const monto = porCantidad ? Math.round(Number(f.cantidad) * Number(f.tarifa) * 100) / 100 : Number(f.monto);
  const eid = f.empleado?.id ?? 0;
  const { datos: fi } = useConsulta(claveFicha(eid), () => ficha(eid), { activa: eid > 0 });
  const quincenas = opcionesQuincena(0, 24);
  const guardar = async () => {
    // Por cantidad no hay campo Monto: el error apunta a la tarifa (BTN-003)
    if (porCantidad && !(Number(f.cantidad) > 0)) { setErr('Escribe la cantidad.'); return; }
    if (porCantidad && !(Number(f.tarifa) > 0)) { setErr('Escribe la tarifa por hora.'); return; }
    const r = novedadSchema.safeParse({
      id: n && n !== 'nueva' ? n.id : undefined, empleado_id: eid, concepto_id: Number(f.concepto_id) || 0, repeticion: f.repeticion, desde: f.desde,
      hasta: f.repeticion === 'fija' ? f.hasta : null, cantidad: porCantidad ? Number(f.cantidad) || null : null, tarifa: porCantidad ? Number(f.tarifa) || null : null,
      monto: monto || 0, motivo: f.motivo, autorizacion: f.autorizacion, orden_menores: f.orden_menores, documento_id: Number(f.documento_id) || null,
    });
    if (!r.success) { setErr(r.error.issues[0]!.message); return; }
    setOcupado(true);
    if (await hacer(() => guardarNovedad(r.data))) onCerrar();
    setOcupado(false);
  };
  const editando = !!n && n !== 'nueva';
  return (
    <Modal abierto={!!n} onCerrar={onCerrar} tamano="lg" icono="clipboard-list" titulo={editando ? 'Editar novedad' : 'Nueva novedad'}
      subtitulo="Queda por aprobar: la aprueba otra persona."
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Empleado *" ancho><ElegirEmpleado nombre={f.empleado?.nombre ?? ''} fijo={editando} elegir={(e) => pon({ empleado: e, documento_id: '' })} /></CampoControl>
          <CampoControl etiqueta="Concepto *"><select className="ck-select w-full" value={f.concepto_id} onChange={(x) => pon({ concepto_id: x.target.value })}>
            <option value="">Elige el concepto…</option>
            <optgroup label="Ingresos">{conceptos.filter((x) => x.manual && x.activo && x.tipo === 'ingreso').map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</optgroup>
            <optgroup label="Descuentos (art. 201)">{conceptos.filter((x) => x.manual && x.activo && x.tipo === 'descuento').map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</optgroup>
          </select></CampoControl>
          <CampoControl etiqueta="Se aplica"><Alternar etiqueta="Repetición" valor={f.repeticion} onCambiar={(v) => pon({ repeticion: v as Form['repeticion'] })}
            opciones={[{ valor: 'unica', etiqueta: 'Una quincena' }, { valor: 'fija', etiqueta: 'Cada quincena' }]} /></CampoControl>
          <CampoControl etiqueta={f.repeticion === 'fija' ? 'Desde la quincena *' : 'Quincena *'}><select className="ck-select w-full" value={f.desde} onChange={(x) => pon({ desde: x.target.value })}>
            {!quincenas.some((q) => q.valor === f.desde) && <option value={f.desde}>{nombreQuincena(f.desde)}</option>}
            {quincenas.map((q) => <option key={q.valor} value={q.valor}>{q.etiqueta}</option>)}</select></CampoControl>
          {f.repeticion === 'fija' && <CampoControl etiqueta="Hasta la quincena"><select className="ck-select w-full" value={f.hasta} onChange={(x) => pon({ hasta: x.target.value })}>
            <option value="">Sin fecha de fin</option>{quincenas.filter((q) => q.valor >= f.desde).map((q) => <option key={q.valor} value={q.valor}>{q.etiqueta}</option>)}</select></CampoControl>}
          {porCantidad ? <>
            <CampoControl etiqueta="Cantidad (horas) *"><input className="ck-input tabular-nums" type="number" inputMode="decimal" min={0} step="0.5" value={f.cantidad} onChange={(x) => pon({ cantidad: x.target.value })} /></CampoControl>
            <CampoControl etiqueta="Tarifa por hora *" ayuda={monto > 0 ? `Monto: ${money(monto)}` : undefined}><input className="ck-input tabular-nums" type="number" inputMode="decimal" min={0} step="0.01" value={f.tarifa} onChange={(x) => pon({ tarifa: x.target.value })} /></CampoControl>
          </> : <CampoControl etiqueta={`Monto${f.repeticion === 'fija' ? ' por quincena' : ''} *`}><input className="ck-input tabular-nums" type="number" inputMode="decimal" min={0} step="0.01" value={f.monto} onChange={(x) => pon({ monto: x.target.value })} /></CampoControl>}
          <CampoControl etiqueta="Motivo" ancho><input className="ck-input" maxLength={300} placeholder="Ventas de noviembre, guardia del sábado…" value={f.motivo} onChange={(x) => pon({ motivo: x.target.value })} /></CampoControl>
          {!!fi?.documentos.length && <CampoControl etiqueta="Documento de respaldo" ancho><select className="ck-select w-full" value={f.documento_id} onChange={(x) => pon({ documento_id: x.target.value })}>
            <option value="">Ninguno</option>{fi.documentos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}</select></CampoControl>}
        </div>
        {c?.base_legal === 'sindical' && <Casilla checked={f.autorizacion} onCheckedChange={(v) => pon({ autorizacion: v === true })}
          etiqueta="Tengo la autorización escrita del empleado" ayuda="El art. 201-2 del Código de Trabajo la exige para descontar la cuota sindical." />}
        {c?.base_legal === 'embargo_alimentario' && <Casilla checked={f.orden_menores} onCheckedChange={(v) => pon({ orden_menores: v === true })}
          etiqueta="Hay orden judicial por pensión de menores" ayuda="Sin esa orden, el embargo no puede pasar de la tercera parte del salario (art. 200)." />}
        {c?.base_legal === 'credito_bancario' && <p className={APOYO}>El crédito bancario no puede pasar de la sexta parte del salario mensual (art. 201-4).</p>}
        {!fi?.documentos.length && eid > 0 && <p className={APOYO}>Para adjuntar un respaldo, súbelo antes en la ficha del empleado › Documentos.</p>}
        {err && <p className="ck-tag ck-tag--danger m-0 self-start" role="alert">{err}</p>}
      </form>
    </Modal>
  );
}
