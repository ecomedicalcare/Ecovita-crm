import type { ReactNode } from 'react';
import type { OpcionesAgenda } from '@ecovita/shared';
import { Icono } from '@/kit';
import { Area } from '@/components/ecognia/Campos';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Opcional } from './Opcional';
import { Repetir, reglaTxt, type Regla } from './Repetir';
import { Seguro } from './Seguro';
import type { FormCita, Poner } from './estado';

/**
 * Seguro, repetir y notas y avisos (Carlos, 2-dic-2026): cada uno en su propia tarjeta plegable, con lo elegido a la vista
 * en el encabezado («Sin seguro», «Cada semana · 4 veces», «Urgente · WhatsApp») para no tener que abrirlas.
 */
interface Props {
  f: FormCita;
  poner: Poner;
  op: OpcionesAgenda;
  editar: boolean;
  dur: number;
  recursos: string;
  regla: Regla | null;
  ponerRegla: (r: Regla | null) => void;
  pide: string[];
}

export function Opciones({ f, poner, op, editar, dur, recursos, regla, ponerRegla, pide }: Props) {
  const ars = op.ars.find((a) => a.id === f.ars_id)?.nombre;
  const avisos = [
    f.urgente && 'Urgente',
    !editar && f.confirmar && 'Confirmada',
    !editar && f.enviar_whatsapp && 'WhatsApp',
    !editar && f.enviar_email && f.email.trim() && 'Correo',
    !editar && f.lista_espera && 'Lista de espera',
    f.notas.trim() && 'Con nota',
  ].filter(Boolean) as string[];
  return (
    <Accordion type="multiple" className="flex flex-col gap-2">
      <Item valor="seguro" icono="shield-plus" titulo="Seguro médico (ARS)" estado={ars ?? 'Sin seguro'} activo={!!ars}>
        <Seguro f={f} poner={poner} op={op} pide={pide} />
      </Item>
      {!editar && (
        <Item valor="repetir" icono="repeat" titulo="Repetir la cita" estado={reglaTxt(regla)} activo={!!regla}>
          <Repetir f={f} dur={dur} recursos={recursos} regla={regla} poner={ponerRegla} />
        </Item>
      )}
      <Item
        valor="notas"
        icono="sticky-note"
        titulo="Notas y avisos"
        estado={avisos.length ? avisos.join(' · ') : 'Sin avisos'}
        activo={avisos.length > 0}
      >
        <div className="flex flex-col gap-2">
          <Area
            rows={2}
            maxLength={1000}
            placeholder="Indicaciones para recepción o el médico…"
            aria-label="Notas"
            className="min-h-16"
            value={f.notas}
            onChange={(e) => poner('notas', e.target.value)}
          />
          <div className="flex flex-col divide-y divide-border">
            {!editar && (
              <Opcional etiqueta="Confirmada" marcado={f.confirmar} onCambiar={(v) => poner('confirmar', v)} />
            )}
            <Opcional etiqueta="Urgente" marcado={f.urgente} onCambiar={(v) => poner('urgente', v)} />
            {!editar && (
              <Opcional
                etiqueta="Avisarle si se libera antes"
                detalle="Queda en la lista de espera"
                marcado={f.lista_espera}
                onCambiar={(v) => poner('lista_espera', v)}
              />
            )}
            {!editar && (
              <Opcional
                etiqueta="Confirmación por correo"
                detalle={f.email.trim() ? undefined : 'Escribe el correo del paciente para enviarla'}
                marcado={f.enviar_email && !!f.email.trim()}
                deshabilitado={!f.email.trim()}
                onCambiar={(v) => poner('enviar_email', v)}
              />
            )}
            {!editar && (
              <Opcional
                etiqueta="Confirmación por WhatsApp"
                marcado={f.enviar_whatsapp}
                onCambiar={(v) => poner('enviar_whatsapp', v)}
              />
            )}
          </div>
        </div>
      </Item>
    </Accordion>
  );
}

function Item({
  valor,
  icono,
  titulo,
  estado,
  activo,
  children,
}: {
  valor: string;
  icono: string;
  titulo: string;
  estado: string;
  activo: boolean;
  children: ReactNode;
}) {
  return (
    <AccordionItem value={valor} className="rounded-xl border border-border bg-card px-3.5 last:border-b">
      <AccordionTrigger className="items-center py-3 hover:no-underline">
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="grid size-8 flex-none place-items-center rounded-lg bg-muted text-muted-foreground">
            <Icono n={icono} className="size-4" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-sm font-semibold text-foreground">{titulo}</span>
            <span className={activo ? 'truncate text-xs text-foreground' : 'truncate text-xs text-muted-foreground'}>
              {estado}
            </span>
          </span>
        </span>
      </AccordionTrigger>
      <AccordionContent className="pt-1">{children}</AccordionContent>
    </AccordionItem>
  );
}
