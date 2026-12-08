import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icono } from '@/kit';
import { AvisoAcceso, type Aviso, type EstadoHilo } from './piezas';
import { MARCA, tituloPestana } from '@/marco/marca';
import { useHojaAcceso } from './useHojaAcceso';
import { HiloTarjeta } from './HiloNeuronal';
import { PuntoLuz } from '@/marco/barra/PuntoLuz';
import { cn } from '@/lib/utils';
import { VOLVER } from './clases';

/**
 * Tarjeta de las páginas de acceso simples (verificar 2FA, recuperar / restablecer / cambiar contraseña, verificar correo,
 * elegir empresa): logo Ecognia, hilo neuronal, ícono, título y subtítulo, aviso, contenido y «Volver al inicio de sesión».
 */
/** Fondo del ícono del título según el tono (degradado de la paleta o los semánticos del kit). */
const ICONO: Record<string, string> = { ok: 'bg-ok-relleno', err: 'bg-destructive', warn: 'bg-aviso' };

interface Props {
  titulo: string;
  icono: string;
  tono?: string;
  sub?: string;
  aviso: Aviso | null;
  hilo?: EstadoHilo;
  volver?: boolean;
  children: ReactNode;
}

/** Las pantallas de acceso son de la plataforma: siempre el logo de Ecognia, nunca el de la clínica (docs/marca-ecognia.md §2). */
export function TarjetaAcceso({ titulo, icono, tono, sub, aviso, hilo, volver = true, children }: Props) {
  useHojaAcceso(tituloPestana(titulo));
  return (
    <div className="grid min-h-dvh place-items-center bg-background p-3 text-foreground sm:p-5">
      <main
        id="auShell"
        className="relative z-10 flex w-full max-w-120 flex-col gap-4 rounded-3xl border border-border/80 bg-card/80 px-5 pt-7 pb-5 shadow-lg backdrop-blur-xl animable:animate-entra sm:px-7 sm:pt-8 sm:pb-6"
      >
        <div className="flex justify-center">
          <span data-logo-acceso className="relative inline-flex">
            <img src={MARCA.logoSinPunto} alt={MARCA.nombre} className="h-6.5 w-auto dark:hidden" />
            <img src={MARCA.logoBlancoSinPunto} alt={MARCA.nombre} className="hidden h-6.5 w-auto dark:block" />
            <PuntoLuz abierto />
          </span>
        </div>
        <HiloTarjeta hilo={hilo} />
        <header className="flex items-center gap-3.5">
          <span className={cn('grid size-13 flex-none place-items-center rounded-2xl text-xl text-white shadow-md', tono ? ICONO[tono] : 'bg-primary bg-degradado')}>
            <Icono n={icono} className="size-6" />
          </span>
          <div className="min-w-0">
            <h1 className="m-0 text-xl font-bold tracking-tight">{titulo}</h1>
            {sub && <p className="mt-1 mb-0 text-sm leading-snug text-muted-foreground">{sub}</p>}
          </div>
        </header>
        <AvisoAcceso aviso={aviso} />
        {children}
        {volver && (
          <Link className={VOLVER} to="/login">
            <Icono n="arrow-left" className="size-4" /> Volver al inicio de sesión
          </Link>
        )}
      </main>
    </div>
  );
}
