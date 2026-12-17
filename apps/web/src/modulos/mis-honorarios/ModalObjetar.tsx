import { useEffect, useState } from 'react';
import { objetarMiaSchema, type ParteMia } from '@ecovita/shared';
import { Boton, Modal, money, toast } from '@/kit';
import { APOYO } from '../nomina/clases';
import { Campo } from '../nomina/ficha/FormDatos';
import { fechaCorta } from '../nomina/honorarios/ReglasTabla';
import { objetar } from './api';

/** El médico objeta un estudio o toda la liquidación (hon-4b, P8). La administración la resuelve antes de aprobar. */
export type Objetando = { liquidacion_id: number; parte: ParteMia | null };

export function ModalObjetar({ abierto, onCerrar }: { abierto: Objetando | null; onCerrar: () => void }) {
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (abierto) setMotivo(''); }, [abierto]);
  if (!abierto) return null;
  const p = abierto.parte;
  const enviar = async () => {
    const x = objetarMiaSchema.safeParse({ liquidacion_id: abierto.liquidacion_id, parte_id: p?.id ?? null, motivo });
    if (!x.success) { toast('error', x.error.issues[0]!.message); return; }
    setOcupado(true);
    try { toast('ok', (await objetar(x.data)).mensaje); onCerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto onCerrar={onCerrar} icono="flag" titulo={p ? 'Objetar un estudio' : 'Objetar la liquidación'}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="send" ocupado={ocupado} onClick={() => void enviar()}>Enviar objeción</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
        <p className={APOYO}>{p ? `${p.servicio} · ${fechaCorta(p.fecha)}${p.paciente !== '—' ? ` · paciente ${p.paciente}` : ''} · honorario ${money(p.honorario)}.`
          : 'Use esta opción si lo que no cuadra no es un estudio en particular (por ejemplo, falta uno).'} La administración la revisará antes de aprobar.</p>
        <Campo etiqueta="¿Qué no cuadra? *">
          <textarea className="ck-input" rows={3} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></Campo>
      </form>
    </Modal>
  );
}
