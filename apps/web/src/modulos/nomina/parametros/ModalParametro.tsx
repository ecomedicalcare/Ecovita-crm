import { useEffect, useState } from 'react';
import { parametroNuevoSchema, type ParametroNomina } from '@ecovita/shared';
import { Boton, Campo, CampoControl, Modal, Seleccion, Apilado, useErrores, useCambios } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { guardarParametro } from '../api';
import { APOYO, CAMPOS } from '../clases';
import { hacer } from '../novedades/comun';
import { NOMBRES } from '../textos';

/**
 * Nueva vigencia de un parámetro legal (nom-3, D7): no se pisa el valor anterior; el nuevo rige desde su fecha y lleva su
 * fuente (resolución, factura de la TSS). Lo hace quien aprueba la nómina. Incluye el costo del dependiente adicional del
 * SFS, que no viene cargado.
 */
const NUEVOS: Pick<ParametroNomina, 'clave' | 'unidad'>[] = [{ clave: 'sfs_dependiente_adicional', unidad: 'rd' }];
type Form = { clave: string; valor: string; desde: string; fuente: string; nota: string };

export function ModalParametro({ abierto, vigentes, onCerrar }: { abierto: boolean; vigentes: ParametroNomina[]; onCerrar: () => void }) {
  const opciones = [...vigentes, ...NUEVOS.filter((n) => !vigentes.some((v) => v.clave === n.clave))];
  const [f, setF] = useState<Form>({ clave: '', valor: '', desde: '', fuente: '', nota: '' });
  const [err, setErr] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (abierto) { setF({ clave: 'sfs_dependiente_adicional', valor: '', desde: '', fuente: '', nota: '' }); setErr(null); e.limpiar(); } }, [abierto]);
  const pon = (x: Partial<Form>) => { setF((a) => ({ ...a, ...x })); setErr(null); };
  const elegido = opciones.find((o) => o.clave === f.clave);
  const e = useErrores(() => parametroNuevoSchema.safeParse({ ...f, unidad: elegido?.unidad }));
  const cambios = useCambios(f, abierto);
  const guardar = async () => {
    if (ocupado) return;
    const d = e.validar();
    if (!d) return;
    setOcupado(true);
    if (await hacer(() => guardarParametro(d))) onCerrar();
    setOcupado(false);
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} antesDeCerrar={cambios.preguntar} icono="scale" titulo="Nuevo valor de un parámetro" subtitulo="El anterior se conserva: el nuevo rige desde su fecha."
      pie={<><Boton onClick={cambios.cerrarCon(onCerrar)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar parámetro</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Parámetro *" ancho {...e.para('clave')}><Seleccion valor={f.clave} onCambiar={(v) => pon({ clave: v })} opciones={[...opciones.map((o) => ({ valor: String(o.clave), etiqueta: NOMBRES[o.clave] ?? o.clave }))]} /></CampoControl>
          <CampoControl etiqueta={`Valor * ${elegido?.unidad === 'pct' ? '(%)' : elegido?.unidad === 'rd' ? '(RD$)' : ''}`.trim()} {...e.para('valor')}>
            <Campo claseEntrada="tabular-nums" type="number" inputMode="decimal" min={0} step="0.01" value={f.valor} onChange={(x) => pon({ valor: x.target.value })} /></CampoControl>
          <CampoControl etiqueta="Rige desde *" {...e.para('desde')}><Campo type="date" value={f.desde} onChange={(x) => pon({ desde: x.target.value })} /></CampoControl>
          <CampoControl etiqueta="Fuente *" ancho {...e.para('fuente')}><Campo maxLength={300} placeholder="Resolución, factura de la TSS o enlace" value={f.fuente} onChange={(x) => pon({ fuente: x.target.value })} /></CampoControl>
          <CampoControl etiqueta="Nota" ancho {...e.para('nota')}><Campo maxLength={300} value={f.nota} onChange={(x) => pon({ nota: x.target.value })} /></CampoControl>
        </div>
        <p className={APOYO}>Queda como «Oficial». Las quincenas ya aprobadas no cambian; las que estén calculadas hay que recalcularlas.</p>
        {(err ?? e.general(["clave", "desde", "fuente", "nota", "valor"])) && <Aviso tono="peligro">{err ?? e.general(["clave", "desde", "fuente", "nota", "valor"])}</Aviso>}
      </Apilado>
    </Modal>
  );
}
