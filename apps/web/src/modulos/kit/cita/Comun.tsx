import { useId, type ReactNode } from 'react';
import { Boton, BotonIcono, Icono } from '@/kit';
import { Texto } from '@/components/ecognia/Campos';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { Pares, SeccionPanel } from '@/components/ecognia/Bloques';
import { Opcion } from '@/components/ecognia/Chips';
import { hora12, fechaLegible } from '@/components/ecognia/CamposTiempo';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { DURACION, ESTUDIOS, LIBRES, MEDICOS, TOTAL, dinero } from './datos';

/** Piezas que comparten las tres propuestas de «Nueva cita» (solo vista previa, con datos ficticios). */
export function Ventana({ subtitulo, pie, children }: { subtitulo: string; pie?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card">
      <header className="flex items-center gap-3 border-b border-border px-5 py-4">
        <CajaIcono icono="calendar-plus" />
        <div className="min-w-0 flex-1">
          <h3 className="m-0 text-lg font-semibold">Nueva cita</h3>
          <p className="m-0 truncate text-xs text-muted-foreground first-letter:uppercase">{subtitulo}</p>
        </div>
        <BotonIcono icono="x" etiqueta="Cerrar" />
      </header>
      <div className="flex min-w-0 flex-col gap-6 p-5">{children}</div>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/40 px-5 py-3">
        {pie ?? <Total />}
        <div className="ml-auto flex gap-2">
          <Boton>Cancelar</Boton>
          <Boton variante="primary" icono="check">
            Agendar cita
          </Boton>
        </div>
      </footer>
    </div>
  );
}

export function Total() {
  return (
    <span className="inline-flex items-baseline gap-1.5 text-sm text-muted-foreground">
      Total <b className="text-base text-foreground tabular-nums">{dinero(TOTAL)}</b>
      <span className="text-xs">· {DURACION} min</span>
    </span>
  );
}

export function Paciente({ compacto }: { compacto?: boolean }) {
  return (
    <SeccionPanel
      titulo="Paciente"
      icono="user"
      extra={
        <Boton variante="ghost" tamano="sm" icono="scan-line">
          Leer cédula
        </Boton>
      }
    >
      <div className="flex flex-col gap-3">
        <Texto placeholder="Buscar por nombre, cédula, código o teléfono…" aria-label="Buscar paciente" />
        <div className={compacto ? 'grid gap-3 sm:grid-cols-2' : 'grid gap-3 sm:grid-cols-3'}>
          <Texto etiqueta="Nombre" obligatorio defaultValue="Ana" />
          <Texto etiqueta="Apellido" obligatorio defaultValue="Prueba Uno" />
          <Texto etiqueta="Teléfono" obligatorio inputMode="tel" defaultValue="809-555-0100" />
          {compacto && <Texto etiqueta="Correo" placeholder="Opcional" type="email" />}
        </div>
        <button
          type="button"
          className="inline-flex cursor-pointer items-center gap-1 self-start text-xs font-semibold text-muted-foreground hover:text-foreground [&_svg]:size-3.5"
        >
          <Icono n="plus" /> Cédula, correo, nacimiento y más datos
        </button>
      </div>
    </SeccionPanel>
  );
}

/** Horarios libres del día en rejilla, por mañana y tarde, en 12 h. */
export function Horarios({ hora, poner }: { hora: string; poner: (h: string) => void }) {
  const grupos = [
    { titulo: 'Mañana', horas: LIBRES.filter((h) => h < '12:00') },
    { titulo: 'Tarde', horas: LIBRES.filter((h) => h >= '12:00') },
  ];
  return (
    <div className="flex flex-col gap-3">
      {grupos.map((g) => (
        <div key={g.titulo} className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-muted-foreground">
            {g.titulo} · {g.horas.length} libres
          </span>
          <div
            role="radiogroup"
            aria-label={`Horarios de la ${g.titulo.toLowerCase()}`}
            className="flex flex-wrap gap-2"
          >
            {g.horas.map((h) => (
              <Opcion
                key={h}
                seleccionado={hora === h}
                onClick={() => poner(h)}
                className="min-h-9 min-w-28 flex-1 justify-center px-2 text-center whitespace-nowrap tabular-nums"
              >
                {hora12(h)}
              </Opcion>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Estudios() {
  return (
    <SeccionPanel
      titulo="Estudios"
      icono="clipboard-list"
      extra={
        <Boton variante="ghost" tamano="sm" icono="plus">
          Agregar
        </Boton>
      }
    >
      <ul className="m-0 flex list-none flex-col divide-y divide-border rounded-xl border border-border p-0">
        {ESTUDIOS.map((e) => (
          <li key={e.nombre} className="flex min-w-0 items-center gap-3 px-3 py-2.5">
            <span className="flex min-w-0 flex-1 flex-col">
              <b className="truncate text-sm font-medium">{e.nombre}</b>
              <small className="text-xs text-muted-foreground">{e.min} min · Médico de la cita</small>
            </span>
            <span className="text-sm tabular-nums">{dinero(e.costo)}</span>
            <BotonIcono icono="x" etiqueta={`Quitar ${e.nombre}`} />
          </li>
        ))}
      </ul>
    </SeccionPanel>
  );
}

function Opcional({ etiqueta, marcado }: { etiqueta: string; marcado?: boolean }) {
  const i = useId();
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <Label htmlFor={i} className="text-sm font-normal">
        {etiqueta}
      </Label>
      <Switch id={i} defaultChecked={marcado} />
    </div>
  );
}

/** Seguro, repetir, notas y avisos: plegados, para que lo común quede arriba. */
export function MasOpciones() {
  return (
    <Accordion type="multiple" className="rounded-xl border border-border px-4">
      <AccordionItem value="seguro">
        <AccordionTrigger>Seguro médico (ARS)</AccordionTrigger>
        <AccordionContent className="grid gap-3 sm:grid-cols-2">
          <Texto etiqueta="ARS" placeholder="Sin seguro" />
          <Texto etiqueta="Número de afiliado" />
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="repetir">
        <AccordionTrigger>Repetir la cita</AccordionTrigger>
        <AccordionContent className="text-sm text-muted-foreground">
          Cada semana, cada 15 días o cada mes, hasta una fecha.
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="notas">
        <AccordionTrigger>Notas y avisos</AccordionTrigger>
        <AccordionContent className="flex flex-col gap-1">
          <Opcional etiqueta="Confirmada" />
          <Opcional etiqueta="Urgente" />
          <Opcional etiqueta="Confirmación por WhatsApp" marcado />
          <Opcional etiqueta="Avisarle si se libera antes (lista de espera)" />
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

export function Resumen({ fecha, hora, medico }: { fecha: string; hora: string; medico: string }) {
  return (
    <Pares
      items={[
        { clave: 'Fecha', valor: <span className="first-letter:uppercase">{fechaLegible(fecha) || '—'}</span> },
        { clave: 'Hora', valor: hora12(hora) || '—' },
        { clave: 'Médico', valor: MEDICOS.find((m) => m.valor === medico)?.etiqueta.split(' · ')[0] ?? '—' },
        { clave: 'Duración', valor: `${DURACION} min` },
        { clave: 'Total', valor: dinero(TOTAL), fuerte: true },
      ]}
    />
  );
}
