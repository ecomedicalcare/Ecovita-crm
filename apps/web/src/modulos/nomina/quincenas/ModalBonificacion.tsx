import { useEffect, useState } from 'react';
import { Boton, Campo, CampoControl, Modal, money, Apilado } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { useConsulta } from '@/lib/consulta';
import { calcularEspecial, claveUtilidad, utilidad } from '../api';
import { APOYO, CAMPOS } from '../clases';
import { hacer } from '../novedades/comun';

/**
 * Calcular o recalcular la bonificación de un año fiscal (nom-7, D5–D6). La utilidad sale de Contabilidad; si se
 * escribe otra (la cifra final la da el contador), pide una nota y queda en la bitácora.
 */
export function ModalBonificacion({ anio, abierto, actual, onCerrar, onListo }: {
  anio: number; abierto: boolean; actual?: { utilidad: number; nota: string | null } | null;
  onCerrar: () => void; onListo: (id: number) => void;
}) {
  const { datos } = useConsulta(claveUtilidad(anio), () => utilidad(anio), { activa: abierto });
  const contable = datos?.utilidad ?? null;
  const [f, setF] = useState({ monto: '', nota: '' });
  const [err, setErr] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (abierto) { setF({ monto: actual ? String(actual.utilidad) : '', nota: actual?.nota ?? '' }); setErr(null); }
  }, [abierto, actual]);
  const monto = f.monto === '' ? contable : Number(f.monto);
  const aMano = f.monto !== '' && (contable === null || Math.abs(Number(f.monto) - contable) >= 0.005);
  const guardar = async () => {
    if (ocupado) return;
    if (monto === null || !(monto > 0)) { setErr('Escribe la utilidad neta del año (mayor que cero).'); return; }
    if (aMano && f.nota.trim().length < 10) { setErr('Explica de dónde sale la utilidad (mínimo 10 letras).'); return; }
    setOcupado(true);
    let id = 0;
    const ok = await hacer(async () => { const r = await calcularEspecial({ tipo: 'bonificacion', anio, utilidad: aMano ? monto : null, nota: aMano ? f.nota.trim() : '' }); id = r.id ?? 0; return r; });
    setOcupado(false);
    if (ok && id) onListo(id);
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} icono="gift" titulo={`Bonificación ${anio}`}
      subtitulo={monto ? `10 % a repartir: ${money(monto * 0.1)}` : 'Participación en los beneficios (CT art. 223)'}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="calculator" ocupado={ocupado} onClick={() => void guardar()}>Calcular</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <p className={APOYO}>{contable === null ? `Contabilidad no tiene asientos de ${anio}: escribe la utilidad que da el contador.`
          : `Utilidad neta de ${anio} según Contabilidad: ${money(contable)}. Déjala vacía para usarla.`}</p>
        <div className={CAMPOS}>
          <CampoControl etiqueta={contable === null ? 'Utilidad neta del año *' : 'Otra utilidad (opcional)'}>
            <Campo claseEntrada="tabular-nums" type="number" min={0} step="0.01" inputMode="decimal" value={f.monto}
              placeholder={contable === null ? '' : String(contable)} aria-invalid={(!!err && !aMano && contable === null) || undefined}
              onChange={(x) => { setF({ ...f, monto: x.target.value }); setErr(null); }} />
          </CampoControl>
          {aMano && (
            <CampoControl etiqueta="Nota *" ancho>
              <Campo maxLength={500} placeholder="Cifra del estado auditado, ajuste del contador…" value={f.nota}
                aria-invalid={(!!err && f.nota.trim().length < 10) || undefined} onChange={(x) => { setF({ ...f, nota: x.target.value }); setErr(null); }} />
            </CampoControl>)}
        </div>
        <p className={APOYO}>Se reparte en proporción al salario y a los días trabajados. Nadie pasa de 45 días de salario (60 con 3 años o más) y lo que sobra no se reparte. Paga ISR y el 0,5 % del INFOTEP; no cotiza a la TSS.</p>
        {err && <Aviso tono="peligro">{err}</Aviso>}
      </Apilado>
    </Modal>
  );
}
