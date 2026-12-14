import { useState, type ReactNode } from 'react';
import { Icono } from '@/kit/Icono';
import { Spinner } from '@/components/ui/spinner';
import { urlLogoPublico } from '@/lib/archivos';
import { MARCA } from '@/marco/marca';
import { PuntoLuz } from '@/marco/barra/PuntoLuz';
import { useHojaAcceso } from '@/marco/hojaPublica';
import { cn } from '@/lib/utils';

export * from './ValidacionPartes';

/**
 * Validaciones públicas por QR (certificados, recetas y órdenes, evaluaciones, PACS, reporte de salud, médico-legales y
 * facturas; ronda id-6). Una sola pieza para las 7 páginas:
 * - `PaginaValidacion`: fondo Ecognia con la red neuronal, cabecera de la clínica (es de la empresa: su logo, nombre y
 *   RNC; docs/marca-ecognia.md §2) y el pie «con tecnología de Ecognia» (lo de la plataforma).
 * - `CargandoValidacion` y `ErrorValidacion`: los dos estados antes de tener el documento.
 * - Las partes de la tarjeta (`TarjetaValidacion`, `EstadoValidacion`, `SeccionValidacion`…) en ValidacionPartes.tsx.
 * Sin sesión, sin Personalizar: paleta Ecognia y tema del sistema. Nunca muestra más de lo que la API ya hace público.
 */

/** Datos públicos de la clínica que emitió el documento (todos opcionales menos el nombre). */
export interface CentroPublico {
  nombre: string;
  logo?: string | null;
  /** logo-3: el logo para fondos oscuros (en modo oscuro reemplaza al de arriba). */
  logoOscuro?: string | null;
  slogan?: string | null;
  rnc?: string | null;
  telefono?: string | null;
  whatsapp?: string | null;
  direccion?: string | null;
}

/** Vidrio de las tarjetas: deja ver la red de fondo sin perder contraste. */
export const VIDRIO = 'rounded-2xl border border-border/80 bg-card/90 shadow-lg backdrop-blur-xl';

function Cabecera({ centro, sub, className }: { centro: CentroPublico | null; sub: string; className?: string }) {
  // res-1: si el logo no carga (ruta vieja o archivo borrado), queda el nombre de la clínica en vez de una imagen rota
  const [fallo, setFallo] = useState(false);
  const logo = centro?.logo && !fallo ? urlLogoPublico(centro.logo) : null;
  const oscuro = logo && centro?.logoOscuro ? urlLogoPublico(centro.logoOscuro) : null;
  const meta = [
    centro?.rnc && { i: 'id-card', t: `RNC ${centro.rnc}` },
    centro?.telefono && { i: 'phone', t: centro.telefono },
    centro?.whatsapp && { i: 'message-circle', t: centro.whatsapp },
    centro?.direccion && { i: 'map-pin', t: centro.direccion },
  ].filter(Boolean) as { i: string; t: string }[];
  return (
    <header
      className={cn(
        VIDRIO,
        'grid justify-items-center gap-2 p-6 text-center max-sm:p-4 animable:animate-entra',
        className,
      )}
    >
      {/* El logo es el de la clínica; si no subió uno, basta su nombre. Sin clínica todavía (cargando, error), Ecognia. */}
      {(logo || !centro?.nombre) && (
        <span data-logo-acceso className="inline-flex items-center">
          {logo ? (
            <>
              <img
                src={logo}
                alt={centro?.nombre}
                className={cn('h-12 max-w-56 object-contain', oscuro && 'dark:hidden')}
                onError={() => setFallo(true)}
              />
              {oscuro && (
                <img
                  src={oscuro}
                  alt={centro?.nombre}
                  className="hidden h-12 max-w-56 object-contain dark:block"
                  onError={() => setFallo(true)}
                />
              )}
            </>
          ) : (
            <>
              <img src={MARCA.logo} alt={MARCA.nombre} className="h-7 w-auto dark:hidden" />
              <img src={MARCA.logoBlanco} alt={MARCA.nombre} className="hidden h-7 w-auto dark:block" />
            </>
          )}
        </span>
      )}
      {centro?.nombre && <p className="m-0 text-lg font-bold tracking-tight break-words">{centro.nombre}</p>}
      <p className="m-0 text-sm text-muted-foreground">{centro?.slogan || sub}</p>
      {meta.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap justify-center gap-x-4 gap-y-2 p-0 text-xs text-muted-foreground">
          {meta.map((m) => (
            <li key={m.i} className="inline-flex min-w-0 items-center gap-1.5 break-words">
              <Icono n={m.i} className="size-3.5 flex-none" />
              {m.t}
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}

/** Pie: la clínica que verifica y la plataforma que lo hace posible. */
function Pie({ centro, provista, children }: { centro: CentroPublico | null; provista: string; children?: ReactNode }) {
  return (
    <footer className="grid justify-items-center gap-2 px-2 pb-2 text-center text-xs text-muted-foreground">
      {children}
      <p className="m-0">
        {provista} <b className="text-foreground">{centro?.nombre || 'el centro médico'}</b> · República Dominicana
      </p>
      {/* res-4: la plataforma firma con su logo y el punto de luz que viaja de la E a la «i» (como en el menú). */}
      <p className="m-0 inline-flex items-center gap-2">
        <span className="sr-only">Con tecnología de</span>
        <span className="relative inline-flex">
          <img src={MARCA.logoSinPunto} alt={MARCA.nombre} className="h-5 w-auto dark:hidden" />
          <img src={MARCA.logoBlancoSinPunto} alt={MARCA.nombre} className="hidden h-5 w-auto dark:block" />
          <PuntoLuz abierto />
        </span>
      </p>
    </footer>
  );
}

/** La página completa: cabecera de la clínica, el contenido (estado, tarjeta, acciones) y el pie. */
export function PaginaValidacion({
  titulo,
  centro,
  sub,
  pie,
  provista = 'Verificación provista por',
  amplia,
  movilApp,
  sereno,
  sinCabecera,
  abajo,
  children,
}: {
  /** Título de la pestaña. */
  titulo: string;
  centro: CentroPublico | null;
  /** Qué se verifica («Verificación de certificados médicos»); el eslogan de la clínica lo reemplaza si existe. */
  sub: string;
  /** Líneas extra del pie (hora de la verificación, teléfono para consultas). */
  pie?: ReactNode;
  /** Comienzo de la línea del pie antes del nombre de la clínica (la reserva pública dice «Reservas de»). */
  provista?: string;
  /** res-2: más ancha, para un contenido con resumen al lado (la reserva). */
  amplia?: boolean;
  /** res-3: en celular la página trae su propia barra de arriba (estilo app): la cabecera grande se oculta. */
  movilApp?: boolean;
  /** res-5 (V2): fondo sereno, sin la red animada. */
  sereno?: boolean;
  /** res-5 (V1): la página pone la clínica dentro de su propia tarjeta (una sola superficie). */
  sinCabecera?: boolean;
  /** res-3: lo que va después del pie (el espacio y la barra fija de abajo), para que nada tape el pie. */
  abajo?: ReactNode;
  children: ReactNode;
}) {
  useHojaAcceso(titulo, sereno);
  return (
    <div className="grid min-h-dvh justify-items-center p-4 text-foreground sm:p-6">
      <main className={cn('relative z-10 flex w-full min-w-0 flex-col gap-4', amplia ? 'max-w-280' : 'max-w-170')}>
        {!sinCabecera && <Cabecera centro={centro} sub={sub} className={cn(movilApp && 'max-md:hidden')} />}
        {children}
        <Pie centro={centro} provista={provista}>
          {pie}
        </Pie>
        {abajo}
      </main>
    </div>
  );
}

/** Mientras llega la respuesta: misma tarjeta, sin saltos. */
export function CargandoValidacion({ texto = 'Verificando…' }: { texto?: string }) {
  return (
    <section
      aria-busy="true"
      className={cn(VIDRIO, 'grid justify-items-center gap-3 px-6 py-10 text-muted-foreground')}
    >
      <Spinner className="size-7" />
      <p className="m-0 text-sm">{texto}</p>
    </section>
  );
}

/** No se encontró, el enlace está incompleto o hay demasiados intentos (bloqueado). */
export function ErrorValidacion({
  titulo,
  mensaje,
  bloqueado,
  ayuda = 'Si cree que es un error, comuníquese con el centro médico que emitió el documento.',
  children,
}: {
  titulo: string;
  mensaje: string;
  bloqueado?: boolean;
  ayuda?: string | null;
  /** Debajo: por ejemplo, el formulario del código corto. */
  children?: ReactNode;
}) {
  return (
    <section role="alert" className={cn(VIDRIO, 'overflow-hidden')}>
      <div className="grid justify-items-center gap-2 px-6 pt-8 pb-6 text-center">
        <span className="mb-1 grid size-14 place-items-center rounded-full bg-muted text-muted-foreground">
          <Icono n={bloqueado ? 'lock' : 'search-x'} className="size-7" />
        </span>
        <h1 className="m-0 text-xl font-bold tracking-tight">{bloqueado ? 'Verificación en pausa' : titulo}</h1>
        <p className="m-0 max-w-110 text-sm text-muted-foreground">{mensaje}</p>
        {ayuda && <p className="m-0 max-w-110 text-sm text-muted-foreground">{ayuda}</p>}
      </div>
      {children}
    </section>
  );
}
