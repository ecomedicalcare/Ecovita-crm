import { useState } from 'react';
import { CANALES_CHAT, NOMBRE_CHAT, nombrarCanales, type CanalChat, type PanelCanales } from '@ecovita/shared';
import { Boton } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { ModalCanal } from './ModalCanal';

const TITULO = nombrarCanales(CANALES_CHAT);
const detalle = (c: CanalChat, d: PanelCanales) => {
  const x = d.canales[c];
  if (!x.activo) return c === 'whatsapp' ? 'Meta regala 1,000 mensajes al mes. Después cobra poco más de un centavo de dólar por cada uno.' : 'Meta no cobra por estos mensajes.';
  const uso = c === 'whatsapp' ? `${d.enviados_mes.toLocaleString('es-DO')} ${Number(d.enviados_mes) === 1 ? 'mensaje' : 'mensajes'} este mes.` : '';
  return [x.cuenta && `Conectada con ${x.cuenta}.`, uso].filter(Boolean).join(' ') || 'Conectada.';
};

/** eco-8b · Comunicación › Canales: por dónde más contesta, directo con Meta. Apagados de fábrica. */
export function Canales() {
  const { datos: d, error, recargar } = useConsulta(api.CLAVE_CANALES, api.panelCanales), [edita, setEdita] = useState<CanalChat | null>(null);
  return (
    <Card className="gap-6 p-6 max-sm:p-4" role="region" aria-label={TITULO}>
      <div className="flex flex-col gap-2">
        <h3 className="m-0 text-base font-semibold">{TITULO}</h3>
        <p className="m-0 text-sm text-muted-foreground">La misma recepcionista contesta por tus mensajes. Para reservar, le manda al paciente el enlace con el turno ya elegido. Quien tenga el permiso «Atender conversaciones» los lee y contesta en Conversaciones.</p>
      </div>
      {!d ? (error ? <Vacio caso="error" titulo="No se pudieron cargar los canales" detalle={error} onReintentar={recargar} /> : <Skeleton className="h-32" />)
        : <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">{CANALES_CHAT.map((c) => (
          <li key={c} className="flex flex-wrap items-center justify-between gap-2 py-4 first:pt-0 last:pb-0">
            <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">{NOMBRE_CHAT[c]} <Insignia tono={d.canales[c].activo ? 'ok' : 'neutro'}>{d.canales[c].activo ? 'Encendido' : 'Apagado'}</Insignia></span>
              <span className="text-sm break-words text-muted-foreground">{detalle(c, d)}</span>
            </div>
            <Boton className="max-sm:w-full pointer-coarse:min-h-12" aria-label={`Configurar ${NOMBRE_CHAT[c]}`} onClick={() => setEdita(c)}>Configurar</Boton>
          </li>))}</ul>}
      {d && edita && <ModalCanal canal={edita} d={d} onCerrar={() => setEdita(null)} />}
    </Card>
  );
}
