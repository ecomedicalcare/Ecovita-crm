import { Icono, toast } from '@/kit';
import { Button } from '@/components/ui/button';
import { Aviso } from '@/components/ecognia/Bloques';
import { copiarTexto } from '@/lib/portapapeles';
import { useConsulta } from '@/lib/consulta';
import { B, pedirConfig } from '../../reservar/api';

/**
 * Reserva en línea (lim-3): el enlace de /reservar para las redes sociales y el script para la página web de la clínica.
 * Lo que entra llega a la Agenda como cita «web» por confirmar, con los días y horarios de esta pantalla.
 */
const API = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export function ReservaEnLinea() {
  const enlace = `${location.origin}/reservar`;
  const script = `<script src="${location.origin}/reservar.js"${API && API !== location.origin ? ` data-api="${API}"` : ''} defer></script>`;
  // ui-marco-1 (R2): la clínica ve aquí si la reserva está apagada por falta de claves del captcha en el servidor.
  const { datos: cfg } = useConsulta(B, pedirConfig);
  const copiar = (t: string, que: string) => void copiarTexto(t).then(() => toast('ok', `${que} copiado.`), () => toast('error', 'No se pudo copiar.'));
  return (
    <div className="grid gap-3 text-sm">
        {cfg && !cfg.disponible && (
          <Aviso tono="aviso" titulo="La reserva en línea está apagada">
            Faltan las claves de Turnstile (o reCAPTCHA) en el servidor. Mientras tanto, los pacientes ven el aviso de reservar
            por teléfono o WhatsApp. Las claves se crean gratis en Cloudflare › Turnstile y van en el archivo de configuración de la API.
          </Aviso>
        )}
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <code className="min-w-0 flex-1 basis-56 rounded-lg border border-border bg-muted px-3 py-2 text-xs break-all">{enlace}</code>
          <Button variant="outline" onClick={() => copiar(enlace, 'Enlace')}><Icono n="copy" /> Copiar enlace</Button>
          <Button variant="outline" asChild><a href={enlace} target="_blank" rel="noopener"><Icono n="external-link" /> Abrir</a></Button>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <code className="min-w-0 flex-1 basis-56 rounded-lg border border-border bg-muted px-3 py-2 text-xs break-all">{script}</code>
          <Button variant="outline" onClick={() => copiar(script, 'Script')}><Icono n="copy" /> Copiar código para tu web</Button>
        </div>
      <p className="m-0 text-xs text-muted-foreground">
          En la página web, un botón con <code>data-ecognia-reservar</code> abre la reserva; un formulario con <code>data-ecognia-cita</code> se
          envía a Ecognia sin salir de la página. El dominio de la web debe estar en la lista de dominios permitidos del servidor.
        </p>
    </div>
  );
}
