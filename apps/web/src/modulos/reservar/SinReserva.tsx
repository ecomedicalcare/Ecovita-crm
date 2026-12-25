import { Aviso } from '@/components/ecognia/Bloques';
import { Button } from '@/components/ui/button';
import { Icono } from '@/kit';
import { enlacesClinica, type ClinicaReserva } from './clinica';

/**
 * ui-marco-1 (R2, Carlos 16-dic-2026): sin las claves del captcha la API no acepta reservas en producción. En vez de dejar
 * que el paciente llene los tres pasos y falle al final, la página lo dice desde el principio y le da el teléfono y
 * WhatsApp de la clínica.
 */
export function SinReserva({ clinica }: { clinica: ClinicaReserva }) {
  const e = enlacesClinica(clinica);
  return (
    <Aviso tono="aviso" icono="phone" titulo="Por ahora las citas se reservan por teléfono o WhatsApp">
      <div className="grid gap-4">
        <p className="m-0">La reserva en línea todavía no está disponible. Llámenos o escríbanos y le damos su cita.</p>
        {(e.llamar || e.whatsapp) && (
          <div className="flex flex-wrap gap-2">
            {e.llamar && (
              <Button asChild className="h-12">
                <a href={e.llamar}><Icono n="phone" /> Llamar{clinica.telefono ? ` al ${clinica.telefono}` : ''}</a>
              </Button>
            )}
            {e.whatsapp && (
              <Button asChild variant="outline" className="h-12">
                <a href={e.whatsapp} target="_blank" rel="noopener noreferrer"><Icono n="message-circle" /> Escribir por WhatsApp</a>
              </Button>
            )}
          </div>
        )}
      </div>
    </Aviso>
  );
}
