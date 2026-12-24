import { useEffect, useState } from 'react';
import { BASES_LEGALES, conceptoSchema, type ConceptoNomina } from '@ecovita/shared';
import { Alternar, Boton, Campo, CampoControl, Modal, Seleccion, Apilado, useErrores, useCambios } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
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
  const e = useErrores(() => conceptoSchema.safeParse({ ...f, id: c && c !== 'nuevo' ? c.id : undefined, base_legal: f.tipo === 'descuento' ? f.base_legal || null : null,
      cuenta_id: Number(f.cuenta_id) || null }));
  const cambios = useCambios(f, !!c);
  const guardar = async () => {
    if (ocupado) return;
    const d = e.validar();
    if (!d) return;
    setOcupado(true);
    if (await hacer(() => guardarConcepto(d))) onCerrar();
    setOcupado(false);
  };
  return (
    <Modal abierto={!!c} onCerrar={onCerrar} antesDeCerrar={cambios.preguntar} icono="list-checks" titulo={c === 'nuevo' ? 'Nuevo concepto' : sistema ? f.nombre : 'Editar concepto'}
      subtitulo={sistema ? 'Concepto del sistema: sus reglas siguen la ley. Solo se elige la cuenta contable.' : undefined}
      pie={<><Boton onClick={cambios.cerrarCon(onCerrar)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar concepto</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          {!sistema && <>
            <CampoControl etiqueta="Nombre *" ancho {...e.para('nombre')}><Campo maxLength={80} value={f.nombre} onChange={(x) => pon({ nombre: x.target.value })} /></CampoControl>
            <CampoControl etiqueta="Tipo" {...e.para('tipo')}><Alternar etiqueta="Tipo" valor={f.tipo} onCambiar={(v) => pon({ tipo: v as Form['tipo'] })}
              opciones={[{ valor: 'ingreso', etiqueta: 'Ingreso' }, { valor: 'descuento', etiqueta: 'Descuento' }]} /></CampoControl>
            <CampoControl etiqueta="Se registra por" {...e.para('forma')}><Alternar etiqueta="Forma" valor={f.forma} onCambiar={(v) => pon({ forma: v as Form['forma'] })}
              opciones={[{ valor: 'monto', etiqueta: 'Monto' }, { valor: 'cantidad', etiqueta: 'Cantidad × tarifa' }]} /></CampoControl>
            {f.tipo === 'descuento' && <CampoControl etiqueta="Numeral del art. 201 *" ancho {...e.para('base_legal')}><Seleccion valor={f.base_legal} onCambiar={(v) => pon({ base_legal: v })} opciones={[{ valor: "", etiqueta: "Elige en qué numeral cabe…" }, ...PROPIAS.map(([k, n]) => ({ valor: String(k), etiqueta: n }))]} /></CampoControl>}
          </>}
          <CampoControl etiqueta="Cuenta contable" ancho {...e.para('cuenta_id')}><Seleccion valor={f.cuenta_id} onCambiar={(v) => pon({ cuenta_id: v })} opciones={[{ valor: "", etiqueta: "Sin cuenta" }, ...(cat?.cuentas ?? []).map((k) => ({ valor: String(k.id), etiqueta: <>{k.codigo} {k.nombre}</> }))]} /></CampoControl>
        </div>
        {!sistema && f.tipo === 'ingreso' && <div className="flex flex-col gap-2">
          <Casilla checked={f.cotiza_tss} onCheckedChange={(v) => pon({ cotiza_tss: v === true })} etiqueta="Cotiza a la TSS" ayuda="Salario, comisiones y vacaciones cotizan (Res. CNSS 72-03)." />
          <Casilla checked={f.grava_isr} onCheckedChange={(v) => pon({ grava_isr: v === true })} etiqueta="Paga ISR" />
          <Casilla checked={f.regalia} onCheckedChange={(v) => pon({ regalia: v === true })} etiqueta="Entra en la regalía" ayuda="Art. 219: la regalía se calcula sobre el salario ordinario. También cuenta en el promedio de las prestaciones (preaviso y cesantía)." />
        </div>}
        {!sistema && <Casilla checked={f.activo} onCheckedChange={(v) => pon({ activo: v === true })} etiqueta="Activo" ayuda="Uno desactivado ya no se ofrece en las novedades nuevas." />}
        {!sistema && f.tipo === 'descuento' && <p className={APOYO}>La ley no permite descontar por daños, uniformes ni faltas: solo los cinco casos del art. 201.</p>}
        {(err ?? e.general(["base_legal", "cuenta_id", "forma", "nombre", "tipo"])) && <Aviso tono="peligro">{err ?? e.general(["base_legal", "cuenta_id", "forma", "nombre", "tipo"])}</Aviso>}
      </Apilado>
    </Modal>
  );
}
