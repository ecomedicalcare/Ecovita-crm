import { MINUTOS_CRITICO } from '@ecovita/shared';
import { Interruptor, Tarjeta } from '@/kit';
import { Campo } from '@/components/ecognia/Campos';
import { cn } from '@/lib/utils';
import { SECCION, SECCION_T } from '../comun/clases';

/**
 * pacs-m2 · F1 (Carlos, 22-dic-2026: «Acuse registrado, 60 min»): marcar el informe como hallazgo crítico. Al firmarlo
 * nace un aviso pendiente al médico que pidió el estudio; hasta registrar el aviso cuenta en la campana y a los
 * MINUTOS_CRITICO se escala al administrador. El hallazgo va en una línea (es lo que se dice por teléfono o WhatsApp).
 */
interface P { activo: boolean; texto: string; onActivo: (v: boolean) => void; onTexto: (t: string) => void; bloqueado: boolean }

export function Critico({ activo, texto, onActivo, onTexto, bloqueado }: P) {
  return (
    <Tarjeta libre clase={cn(SECCION, activo && 'border-destructive/50')} aria-label="Hallazgo crítico">
      <h2 className={SECCION_T}>Hallazgo crítico</h2>
      <div className="grid max-w-xl gap-4">
        <Interruptor checked={activo} disabled={bloqueado} onChange={(e) => onActivo(e.target.checked)}
          etiqueta="Este informe tiene un hallazgo crítico que hay que avisar al médico" />
        {activo && <Campo etiqueta="Hallazgo crítico, en una línea" obligatorio value={texto} maxLength={300} disabled={bloqueado}
          placeholder="Ej.: neumotórax derecho a tensión" onChange={(e) => onTexto(e.target.value)}
          ayuda={`Al firmar, el estudio queda con el aviso pendiente. Avise al médico y registre el aviso antes de ${MINUTOS_CRITICO} minutos.`} />}
      </div>
    </Tarjeta>
  );
}
