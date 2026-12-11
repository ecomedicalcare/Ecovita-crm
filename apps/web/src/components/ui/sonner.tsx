import { Toaster as Sonner, type ToasterProps } from 'sonner';
import { useTema } from '@/kit/tema';
import { Icono } from '@/kit/Icono';

/* Avisos de shadcn (Sonner) con el tema del CRM (<html data-theme>), no con next-themes.
   Los colores salen de los tokens (estilos/tokens.css, bloque [data-sonner-toaster]). */
const Toaster = (props: ToasterProps) => {
  const { tema } = useTema();
  return (
    <Sonner
      theme={tema}
      className="group"
      icons={{
        success: <Icono n="circle-check" className="size-4" />,
        info: <Icono n="info" className="size-4" />,
        warning: <Icono n="triangle-alert" className="size-4" />,
        error: <Icono n="circle-x" className="size-4" />,
        loading: <Icono n="loader" className="size-4 animate-spin" />,
      }}
      {...props}
    />
  );
};

export { Toaster };
