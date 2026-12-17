import type { DetalleLiqHonorario } from '@ecovita/shared';
import { Boton } from '@/kit';
import { APOYO } from '../clases';

/** La única acción principal del detalle según el estado (hon-3b): Aprobar, Pagar, o por qué no se puede. */
export function AccionLiq({ l, ocupado, onAprobar, onPagar }: { l: DetalleLiqHonorario; ocupado: boolean; onAprobar: () => void; onPagar: () => void }) {
  const nota = (t: string) => <p className={`${APOYO} sm:ml-auto`}>{t}</p>;
  if (l.estado === 'calculada' || l.estado === 'borrador') return l.no_aprueba ? nota(l.no_aprueba)
    : <Boton variante="primary" icono="check" className="ml-auto" ocupado={ocupado} onClick={onAprobar}>Aprobar</Boton>;
  if (l.estado === 'aprobada') return l.no_paga ? nota(l.no_paga)
    : <Boton variante="primary" icono="hand-coins" className="ml-auto" ocupado={ocupado} onClick={onPagar}>Pagar</Boton>;
  if (l.estado === 'pagada') return nota('Pagada.');
  return null;
}
