import { t } from './idioma';
import { useState } from 'react';
import { Icono } from '@/kit';
import { urlLogoPublico } from '@/lib/archivos';
import { cn } from '@/lib/utils';
import { enlacesClinica, type ClinicaReserva } from './clinica';

/** Chip de contacto de la cabecera: un enlace de 40 px con ícono (48 px en táctil). */
const CHIP =
  'inline-flex h-10 items-center gap-2 rounded-full border border-border bg-muted/60 px-4 text-sm whitespace-nowrap text-foreground no-underline transition-colors hover:bg-muted pointer-coarse:h-12 [&_svg]:size-4 [&_svg]:text-primary';

/**
 * El logo de la clínica (es de la empresa, marca §2). Si no subió uno o no carga, la primera letra de su nombre en un
 * cuadro con el degradado de la paleta.
 */
export function LogoClinica({ clinica, chico }: { clinica: ClinicaReserva; chico?: boolean }) {
  const [fallo, setFallo] = useState(false);
  const tam = chico ? 'size-8 rounded-md text-sm' : 'size-12 rounded-lg text-xl';
  if (clinica.logo && !fallo)
    return (
      <span data-logo-acceso className={cn('grid flex-none place-items-center overflow-hidden', tam)}>
        <img
          src={urlLogoPublico(clinica.logo) ?? undefined}
          alt=""
          className={cn('size-full object-contain', clinica.logoOscuro && 'dark:hidden')}
          onError={() => setFallo(true)}
        />
        {clinica.logoOscuro && (
          <img
            src={urlLogoPublico(clinica.logoOscuro) ?? undefined}
            alt=""
            className="hidden size-full object-contain dark:block"
          />
        )}
      </span>
    );
  return (
    <span
      aria-hidden
      className={cn(
        'grid flex-none place-items-center bg-primary bg-degradado font-extrabold text-primary-foreground',
        tam,
      )}
    >
      {(clinica.nombre.trim()[0] || 'E').toUpperCase()}
    </span>
  );
}

/**
 * res-5 (V1, Carlos 14-dic-2026): la clínica arriba DENTRO de la misma tarjeta de la reserva (una sola superficie):
 * logo, nombre y los contactos como enlaces. En el celular no se ve: allí va la barra de arriba con el logo chico (C2).
 */
export function CabeceraReserva({ clinica }: { clinica: ClinicaReserva }) {
  const e = enlacesClinica(clinica);
  return (
    <header className="-mx-6 -mt-6 flex flex-wrap items-center gap-4 border-b border-border px-6 py-4 max-md:hidden">
      <LogoClinica clinica={clinica} />
      <div className="grid min-w-0 flex-1">
        <p className="m-0 text-lg font-bold tracking-tight break-words">{clinica.nombre || t('Reserva de citas')}</p>
        <p className="m-0 text-sm text-muted-foreground">{t('Reserve su cita en línea')}</p>
      </div>
      <nav aria-label={t('Contacto de la clínica')} className="flex flex-wrap gap-2">
        {e.llamar && (
          <a className={CHIP} href={e.llamar}>
            <Icono n="phone" />
            {clinica.telefono}
          </a>
        )}
        {e.whatsapp && (
          <a className={CHIP} href={e.whatsapp} target="_blank" rel="noopener noreferrer">
            <Icono n="message-circle" />
            WhatsApp
          </a>
        )}
        {e.mapa && (
          <a className={CHIP} href={e.mapa} target="_blank" rel="noopener noreferrer">
            <Icono n="map-pin" />
            {t('Cómo llegar')}
          </a>
        )}
      </nav>
    </header>
  );
}

/**
 * res-5 (BTN-2): en el celular la cabecera grande no se ve; en el paso 1 van los contactos en una fila (llamar, WhatsApp
 * y cómo llegar) para que el paciente pueda llamar en vez de reservar.
 */
export function ContactoMovil({ clinica }: { clinica: ClinicaReserva }) {
  const e = enlacesClinica(clinica);
  if (!e.llamar && !e.whatsapp && !e.mapa) return null;
  return (
    <nav aria-label={t('Contacto de la clínica')} className="flex flex-wrap gap-2 md:hidden">
      {e.llamar && (
        <a className={CHIP} href={e.llamar}>
          <Icono n="phone" />
          {t('Llamar')}
        </a>
      )}
      {e.whatsapp && (
        <a className={CHIP} href={e.whatsapp} target="_blank" rel="noopener noreferrer">
          <Icono n="message-circle" />
          WhatsApp
        </a>
      )}
      {e.mapa && (
        <a className={CHIP} href={e.mapa} target="_blank" rel="noopener noreferrer">
          <Icono n="map-pin" />
          {t('Cómo llegar')}
        </a>
      )}
    </nav>
  );
}
