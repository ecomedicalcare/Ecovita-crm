import { useState, type ReactNode } from 'react';
import { TIPOS_CONSULTA_HC } from '@ecovita/shared';
import { Icono, Tarjeta, parseDT } from '@/kit';
import { CajaIcono, Conteo, Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { urlArchivo } from '@/lib/archivos';
import { cn } from '@/lib/utils';

/** Piezas del módulo Médicos (avatar, estados de cita, tipo de consulta, cabecera y cajas de cada pestaña). */
export const may = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
export const fechaLarga = (s: string | null | undefined) => {
  const d = parseDT(s ?? '');
  return d ? may(d.toLocaleDateString('es-DO', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '')) : 'Sin fecha';
};
export const hora = (s: string | null | undefined) => {
  const d = parseDT(s ?? '');
  return d ? d.toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' }).replace(/\s?([ap])\.?\s?m\.?/i, ' $1m') : '';
};
export const hoyIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santo_Domingo' }).format(new Date());

const ESTADOS: Record<string, [string, Tono]> = {
  pendiente: ['Pendiente', 'aviso'], confirmada: ['Confirmada', 'info'], completada: ['Completada', 'ok'], cancelada: ['Cancelada', 'peligro'], no_show: ['No asistió', 'neutro'],
};
export const EstadoCita = ({ e }: { e: string }) => {
  const [t, tono] = ESTADOS[e] ?? [may(e), 'neutro' as Tono];
  return <Insignia tono={tono} punto={tono !== 'neutro'}>{t}</Insignia>;
};
export const tipoConsulta = (k: string) => {
  const [l, ico, c] = TIPOS_CONSULTA_HC[k] ?? TIPOS_CONSULTA_HC.consulta!;
  return { l, ico, c };
};

const TAM = { sm: 'size-10 rounded-md text-xs', md: 'size-12 rounded-lg text-base', lg: 'size-16 rounded-xl text-2xl sm:size-24' } as const;

/** Foto del médico o del paciente (carpeta propia de Ecognia) o sus iniciales, con el color del sexo. */
export function Avatar({ foto, nombre, sexo, tam = 'md' }: { foto: string | null; nombre: string; sexo: string | null; tam?: keyof typeof TAM }) {
  const [rota, setRota] = useState(false);
  const ini = nombre.replace(/^(Dra?\.)\s+/, '').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  return (
    <span className={cn('md-avatar', TAM[tam])} data-sexo={String(sexo ?? '').toUpperCase()} aria-hidden="true">
      {foto && !rota ? <img src={urlArchivo(foto) ?? undefined} alt="" loading="lazy" onError={() => setRota(true)} /> : <span>{ini || '?'}</span>}
    </span>
  );
}

/** Cabecera de cada pestaña de la ficha: ícono, título, una línea y sus acciones a la derecha. */
export function Cabeza({ ico, titulo, sub, extra }: { ico: string; titulo: string; sub?: ReactNode; extra?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-4">
        <CajaIcono icono={ico} tamano="lg" />
        <div className="min-w-0"><h2 className="m-0 text-lg font-semibold">{titulo}</h2>{sub && <p className="m-0 text-sm text-muted-foreground">{sub}</p>}</div>
      </div>
      {extra && <div className="flex flex-wrap gap-2">{extra}</div>}
    </div>
  );
}

/** Caja de la ficha con título, contador y contenido. */
export function Caja({ ico, titulo, n, ancho, children }: { ico: string; titulo: string; n?: number; ancho?: boolean; children: ReactNode }) {
  return (
    <Tarjeta libre clase={cn('flex min-w-0 flex-col gap-4 p-6 max-sm:p-4', ancho && 'col-span-full')}>
      <h3 className="m-0 flex items-center gap-2 text-sm font-semibold [&>svg]:size-4 [&>svg]:text-muted-foreground"><Icono n={ico} /> {titulo}
        {n !== undefined && <Conteo className="ml-auto">{n}</Conteo>}</h3>
      {children}
    </Tarjeta>
  );
}

export const Vacia = ({ ico, txt }: { ico: string; txt: string }) => <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground"><Icono n={ico} /> {txt}</p>;
