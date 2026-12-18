import type { ReactNode } from 'react';
import type { OpcionesAgenda } from '@ecovita/shared';
import { Acordeon, type SeccionAcordeon } from '@/kit';
import { CampoArea } from '@/components/ecognia/Campos';
import { Opcional } from './Opcional';
import { Repetir, reglaTxt, type Regla } from './Repetir';
import { Seguro } from './Seguro';
import { cambioDeHora, type FormCita, type Poner } from './estado';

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
    editar && cambioDeHora(f) && f.avisar_cambio && 'Avisar del cambio',
    !editar && f.lista_espera && 'Lista de espera',
    f.notas.trim() && 'Con nota',
  ].filter(Boolean) as string[];
  // S7 (CMP-010): el acordeón del kit (el mismo de todos los módulos), con lo elegido a la vista bajo cada título
  const secciones: SeccionAcordeon[] = [
    { id: 'seguro', icono: 'shield-plus', titulo: <Titulo t="Seguro médico (ARS)" estado={ars ?? 'Sin seguro'} activo={!!ars} />, contenido: <Seguro f={f} poner={poner} op={op} pide={pide} /> },
    ...(!editar ? [{ id: 'repetir', icono: 'repeat', titulo: <Titulo t="Repetir la cita" estado={reglaTxt(regla)} activo={!!regla} />,
      contenido: <Repetir f={f} dur={dur} recursos={recursos} regla={regla} poner={ponerRegla} /> }] : []),
    { id: 'notas', icono: 'sticky-note', titulo: <Titulo t="Notas y avisos" estado={avisos.length ? avisos.join(' · ') : 'Sin avisos'} activo={avisos.length > 0} />, contenido: (
        <div className="flex flex-col gap-2">
        <CampoArea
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
          {editar && cambioDeHora(f) && (
            // doc-5b: el aviso «Cambio de cita» (Plantillas › Correos › Agenda), marcado de entrada
            <Opcional
              etiqueta="Avisar al paciente del cambio"
              detalle="Correo, y SMS o WhatsApp si están activos"
              marcado={f.avisar_cambio}
              onCambiar={(v) => poner('avisar_cambio', v)}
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
      ) },
  ];
  return <Acordeon secciones={secciones} />;
}

function Titulo({ t, estado, activo }: { t: string; estado: string; activo: boolean }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="text-sm font-semibold text-foreground">{t}</span>
      <span className={activo ? 'text-xs font-normal break-words text-foreground' : 'text-xs font-normal break-words text-muted-foreground'}>{estado}</span>
    </span>
  );
}
