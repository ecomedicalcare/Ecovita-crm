import { CircleCheckIcon, InfoIcon, Loader2Icon, OctagonXIcon, TriangleAlertIcon } from 'lucide-react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';
import { useTema } from '@/kit/tema';

/* Avisos de shadcn (Sonner) con el tema del CRM (<html data-theme>), no con next-themes.
   Los colores salen de los tokens (estilos/tokens.css, bloque [data-sonner-toaster]). */
const Toaster = (props: ToasterProps) => {
  const { tema } = useTema();
  return (
    <Sonner
      theme={tema}
      className="group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      {...props}
    />
  );
};

export { Toaster };
