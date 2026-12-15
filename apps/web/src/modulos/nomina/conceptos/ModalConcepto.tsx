import { useEffect, useState } from 'react';
import { BASES_LEGALES, conceptoSchema, type ConceptoNomina } from '@ecovita/shared';
import { Alternar, Boton, CampoControl, Modal } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_CATALOGO, catalogo, guardarConcepto } from '../api';
import { APOYO, CAMPOS } from '../clases';
import { hacer } from '../novedades/comun';

/**
 * Crear o editar un concepto (nom-2). Un descuento propio tiene que caber en un numeral del art. 201 (D5): no hay
 * descuentos por daños, uniformes ni faltas. De los del sistema solo se elige la cuenta contable.
 */
type Form = { nombre: string; tipo: 'ingreso' | 'descuento'; forma: 'monto' | 'cantidad'; cotiza_tss: boolean; grava_isr: boolean; regalia: boolean;
  base_legal: string; activo: boolean; cuenta_id: string };
const VACIO: Form = { nombre: '', tipo: 'ingreso', forma: 'monto', cotiza_tss: false, grava_isr: true, regalia: false, base_legal: '', activo: true, cuenta_id: '' };
const PROPIAS = BASES_LEGALES.filter(([k]) => !['ley', 'anticipo'].includes(k));

export function ModalConcepto({ c, onCerrar }: { c: ConceptoNomina | 'nuevo' | null; onCerrar: () => void }) {
  const { datos: cat } = useConsulta(CLAVE_CATALOGO, catalogo, { activa: !!c });
  const [f, setF] = useState<Form>(VACIO);
  const [err, setErr] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (!c) return;
    setErr(null);
    setF(c === 'nuevo' ? VACIO : { nombre: c.nombre, tipo: c.tipo, forma: c.forma, cotiza_tss: c.cotiza_tss, grava_isr: c.grava_isr, regalia: c.regalia,
      base_legal: c.base_legal ?? '', activo: c.activo, cuenta_id: c.cuenta_id ? String(c.cuenta_id) : '' });
  }, [c]);
  const pon = (x: Partial<Form>) => { setF((a) => ({ ...a, ...x })); setErr(null); };
  const sistema = !!c && c !== 'nuevo' && c.sistema;
  const guardar = async () => {
    const r = conceptoSchema.safeParse({ ...f, id: c && c !== 'nuevo' ? c.id : undefined, base_legal: f.tipo === 'descuento' ? f.base_legal || null : null,
      cuenta_id: Number(f.cuenta_id) || null });
    if (!r.success) { setErr(r.error.issues[0]!.message); return; }
    setOcupado(true);
    if (await hacer(() => guardarConcepto(r.data))) onCerrar();
    setOcupado(false);
  };
  return (
    <Modal abierto={!!c} onCerrar={onCerrar} icono="list-checks" titulo={c === 'nuevo' ? 'Nuevo concepto' : sistema ? f.nombre : 'Editar concepto'}
      subtitulo={sistema ? 'Concepto del sistema: sus reglas siguen la ley. Solo se elige la cuenta contable.' : undefined}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          {!sistema && <>
            <CampoControl etiqueta="Nombre *" ancho><input className="ck-input" maxLength={80} value={f.nombre} onChange={(x) => pon({ nombre: x.target.value })} /></CampoControl>
            <CampoControl etiqueta="Tipo"><Alternar etiqueta="Tipo" valor={f.tipo} onCambiar={(v) => pon({ tipo: v as Form['tipo'] })}
              opciones={[{ valor: 'ingreso', etiqueta: 'Ingreso' }, { valor: 'descuento', etiqueta: 'Descuento' }]} /></CampoControl>
            <CampoControl etiqueta="Se registra por"><Alternar etiqueta="Forma" valor={f.forma} onCambiar={(v) => pon({ forma: v as Form['forma'] })}
              opciones={[{ valor: 'monto', etiqueta: 'Monto' }, { valor: 'cantidad', etiqueta: 'Cantidad × tarifa' }]} /></CampoControl>
            {f.tipo === 'descuento' && <CampoControl etiqueta="Numeral del art. 201 *" ancho><select className="ck-select w-full" value={f.base_legal} onChange={(x) => pon({ base_legal: x.target.value })}>
              <option value="">Elige en qué numeral cabe…</option>{PROPIAS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></CampoControl>}
          </>}
          <CampoControl etiqueta="Cuenta contable" ancho><select className="ck-select w-full" value={f.cuenta_id} onChange={(x) => pon({ cuenta_id: x.target.value })}>
            <option value="">Sin cuenta</option>{cat?.cuentas.map((k) => <option key={k.id} value={k.id}>{k.codigo} {k.nombre}</option>)}</select></CampoControl>
        </div>
        {!sistema && f.tipo === 'ingreso' && <div className="flex flex-col gap-2">
          <Casilla checked={f.cotiza_tss} onCheckedChange={(v) => pon({ cotiza_tss: v === true })} etiqueta="Cotiza a la TSS" ayuda="Salario, comisiones y vacaciones cotizan (Res. CNSS 72-03)." />
          <Casilla checked={f.grava_isr} onCheckedChange={(v) => pon({ grava_isr: v === true })} etiqueta="Paga ISR" />
          <Casilla checked={f.regalia} onCheckedChange={(v) => pon({ regalia: v === true })} etiqueta="Entra en la regalía" ayuda="Art. 219: la regalía se calcula sobre el salario ordinario. También cuenta en el promedio de las prestaciones (preaviso y cesantía)." />
        </div>}
        {!sistema && <Casilla checked={f.activo} onCheckedChange={(v) => pon({ activo: v === true })} etiqueta="Activo" ayuda="Uno desactivado ya no se ofrece en las novedades nuevas." />}
        {!sistema && f.tipo === 'descuento' && <p className={APOYO}>La ley no permite descontar por daños, uniformes ni faltas: solo los cinco casos del art. 201.</p>}
        {err && <p className="ck-tag ck-tag--danger m-0 self-start" role="alert">{err}</p>}
      </form>
    </Modal>
  );
}
