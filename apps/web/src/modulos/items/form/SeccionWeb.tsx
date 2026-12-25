import { Campo, CampoArea, Interruptor } from '@/kit';
import type { FormItem, PonerForm } from './estado';

/**
 * res-1: si el servicio se ofrece en la reserva en línea (/reservar y la página web de la clínica), en qué grupo sale, qué
 * preparación lleva y si va destacado. Apagado, el servicio no aparece en línea aunque esté activo.
 */
export function SeccionWeb({ f, poner }: { f: FormItem; poner: PonerForm }) {
  return (
    <div className="grid gap-6">
      <Interruptor etiqueta="Se ofrece en la reserva en línea" checked={f.web_visible} onChange={(e) => poner({ web_visible: e.target.checked })} />
      {f.web_visible && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Grupo en la página" maxLength={60} value={f.web_categoria} placeholder="Vacío: su categoría"
            ayuda="Así se agrupan los servicios al reservar." onChange={(e) => poner({ web_categoria: e.target.value })} />
          <div className="grid content-end">
            <Interruptor etiqueta="Destacado (sale primero)" checked={f.web_destacado} onChange={(e) => poner({ web_destacado: e.target.checked })} />
          </div>
          <CampoArea className="sm:col-span-2" etiqueta="Preparación del paciente" rows={2} maxLength={500} value={f.web_preparacion}
            placeholder="Ej.: Ayuno de 8 horas. Venir con la vejiga llena." ayuda="El paciente la ve al reservar y en su confirmación."
            onChange={(e) => poner({ web_preparacion: e.target.value })} />
        </div>
      )}
    </div>
  );
}
