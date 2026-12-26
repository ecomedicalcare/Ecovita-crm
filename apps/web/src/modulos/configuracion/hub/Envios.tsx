import { useState } from 'react';
import { Boton, BotonIcono, Cargando, Celda, CeldaPrincipal, Fila, Icono, Rotulo, Tabla, Vacio, nf } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import { ModalPlantillas } from '@/modulos/empresas/ModalPlantillas';
import { Tarjeta } from '../empresa/piezas';
import * as api from '../api';
import { AYUDA, CHIPS, ICONO_FILA, ITEM, ITEM_TEXTO, RES_MAL } from '../clases';

const COLS = 'minmax(14rem, 2.4fr) minmax(8rem, 1.2fr) minmax(7rem, 1fr) minmax(7rem, .8fr)';
/** Cifra del mes (enviados, exitosos, fallidos): tres en fila también en el celular. */
const CIFRA = 'flex min-w-0 flex-col gap-0.5 rounded-2xl bg-muted/60 p-3 sm:p-4 [&_b]:text-lg [&_b]:leading-tight [&_b]:font-extrabold [&_b]:tabular-nums sm:[&_b]:text-2xl [&_small]:text-xs [&_small]:text-muted-foreground';

/**
 * Panel de envíos = «Dashboard de envíos WhatsApp» del CRM, ahora de todos los canales (correo, WhatsApp y SMS): enviados,
 * exitosos y fallidos del mes, los últimos 40 con su error en palabras, y «Correo a empresas» (plantillas + últimos envíos).
 */
const CAN: [string, string, string][] = [['todos', 'layers', 'Todos'], ['email', 'mail', 'Correo'], ['whatsapp', 'message-circle', 'WhatsApp'], ['sms', 'smartphone', 'SMS']];
const ICO: Record<string, string> = { email: 'mail', correo: 'mail', whatsapp: 'message-circle', sms: 'smartphone' };
const mal = (e: string) => ['error', 'fallido', 'failed'].includes(e.toLowerCase());
const fh = (f: string) => (f ? new Date(f.replace(' ', 'T')).toLocaleString('es-DO', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—');

export function Envios() {
  const [canal, setCanal] = useState('todos'), [plantillas, setPlantillas] = useState(false);
  const { datos: d, error, recargar, actualizando } = useConsulta(api.claveEnvios(canal), () => api.envios(canal), { mantener: true });
  return <>
    <Tarjeta id="cfgNtEnvios" icono="send" tinte="blue" titulo="Panel de envíos" desc="Lo que salió este mes por cada canal y los últimos mensajes, con su error si falló"
      extra={<BotonIcono icono="refresh-cw" etiqueta="Actualizar" onClick={recargar} />}>
      <div className={cn(CHIPS, 'mb-4')} role="group" aria-label="Canal">{CAN.map(([v, ic, t]) => <Chip key={v} icono={ic} seleccionado={canal === v} aria-pressed={canal === v} onClick={() => setCanal(v)}>{t}</Chip>)}</div>
      {error ? <p className={RES_MAL}><Icono n="circle-x" /><span>{error}</span></p> : !d ? <Cargando /> : <>
        <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-4">
          <div className={CIFRA}><b>{nf(d.stats.total)}</b><small>Enviados este mes</small></div>
          <div className={CIFRA}><b className="text-ok-texto">{nf(d.stats.ok)}</b><small>Exitosos</small></div>
          <div className={CIFRA}><b className="text-destructive-texto">{nf(d.stats.fallidos)}</b><small>Fallidos</small></div>
        </div>
        {!d.filas.length ? <Vacio icono="inbox" titulo="Aún no hay envíos" detalle="Aquí aparecerá cada mensaje que salga por este canal." />
          : <div aria-busy={actualizando}><Tabla etiqueta="Últimos envíos" cols={COLS} cabeceras={['Mensaje', 'Para', 'Estado', 'Cuándo']} acciones={false}>
            {d.filas.map((x) => (
              <Fila key={x.id}>
                <CeldaPrincipal inicio={<span className={ICONO_FILA}><Icono n={ICO[x.canal] ?? 'send'} /></span>} nombre={<span className="first-letter:uppercase">{(x.tipo || x.canal).replaceAll('_', ' ')}</span>}
                  detalle={<span className="line-clamp-1" title={x.mensaje}>{x.mensaje || '—'}</span>} />
                <Celda etiqueta="Para"><b>{x.paciente || x.telefono || '—'}</b>{x.paciente && <small className="text-xs text-muted-foreground">{x.telefono}</small>}</Celda>
                <Celda etiqueta="Estado"><Insignia tono={mal(x.estado) ? 'peligro' : 'ok'} className="self-start">{mal(x.estado) ? 'Falló' : 'Enviado'}</Insignia>
                  {x.proveedor && <small className="text-xs text-muted-foreground">por {x.proveedor}</small>}
                  {x.error && <small className="block max-w-full truncate text-2xs text-aviso-texto" title={x.error}>{x.error}</small>}</Celda>
                <Celda etiqueta="Cuándo"><b>{fh(x.fecha)}</b></Celda>
              </Fila>))}
          </Tabla></div>}
      </>}
    </Tarjeta>
    <Tarjeta id="cfgNtEmpresas" icono="building-2" tinte="teal" titulo="Correo a empresas"
      desc={<>Plantillas para enviar a cada empresa su Reporte de salud y/o sus evaluaciones. Se usan desde <b>Empresas</b>, <b>Reporte de salud</b> y <b>Evaluación médica</b>.</>}
      extra={<Boton variante="primary" icono="mail" onClick={() => setPlantillas(true)}>Plantillas</Boton>}>
      <Rotulo><Icono n="send" /> Últimos envíos a empresas</Rotulo>
      {!d ? null : !d.empresas.length ? <p className={AYUDA}>Todavía no se ha enviado ningún correo a empresas.</p>
        : <ul className="m-0 mt-2 grid list-none gap-1.5 p-0">{d.empresas.map((x, i) => <li key={i} className={ITEM}><Icono n={x.ok ? 'circle-check' : 'circle-x'} className={x.ok ? 'text-ok-texto' : 'text-destructive-texto'} />
          <span className={ITEM_TEXTO}><b>{x.empresa}</b><small className="truncate">{x.asunto} · {x.destinatarios}</small></span><em className="text-xs whitespace-nowrap text-muted-foreground not-italic">{fh(x.fecha)}</em></li>)}</ul>}
    </Tarjeta>
    <ModalPlantillas abierto={plantillas} onCerrar={() => setPlantillas(false)} />
  </>;
}
