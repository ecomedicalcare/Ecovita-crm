import { useState } from 'react';
import type { DatosTurnos } from '@ecovita/shared';
import { Boton, BotonEnlace, Campo, Interruptor, confirmar, toast } from '@/kit';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { cuerpoTicket, documento } from '@/modulos/agenda/imprimir';
import * as api from '../api';
import { Fila } from '../empresa/piezas';
import type { BorradorTv } from './useBorradorTv';
import { AYUDA, BOTONES, CON_PREVIA, PREVIA, SUBTITULO } from '../clases';

const PANEL = 'flex min-w-0 flex-col gap-4';

/**
 * Pantalla de turnos › Ticket de turno y › Conexión (RONDA 12c): el ticket para la impresora térmica con su vista previa
 * EN VIVO (el CRM la mostraba con lo guardado) y el enlace sin sesión para el TV: copiar, abrir y cambiarlo.
 */
export function Ticket({ t, d }: { t: BorradorTv; d: DatosTurnos }) {
  const a = t.aj!;
  const html = documento('Turno de ejemplo', cuerpoTicket({
    papel: { ...d.papel, ancho: a.tv_ticket_ancho === 58 ? 58 : 80, conLogo: a.tv_ticket_logo, especialidad: '' }, turno: 'T-07', delante: 2,
    nombre: a.tv_ticket_nombre ? 'María Pérez' : null, estudio: a.tv_ticket_estudio ? 'Sonografía abdominal' : null, medico: a.tv_ticket_medico ? 'Dra. Ana Pérez' : null,
    cita: '09:30', llegada: `${new Date().toISOString().slice(0, 10)} 09:12:00`, mensaje: a.tv_ticket_mensaje || 'Esté atento a la pantalla: le llamaremos por su número de turno.',
    pie: a.tv_ticket_pie || 'Gracias por preferirnos',
  }), a.tv_ticket_ancho, false, true);
  const que: ['tv_ticket_logo' | 'tv_ticket_nombre' | 'tv_ticket_estudio' | 'tv_ticket_medico', string][] = [['tv_ticket_logo', 'Logo'], ['tv_ticket_nombre', 'Nombre del paciente'], ['tv_ticket_estudio', 'Estudio'], ['tv_ticket_medico', 'Médico']];
  return (
    <div className={CON_PREVIA}>
      <div className={PANEL}>
        <Fila titulo="Imprimir el ticket al marcar la llegada" desc="Sale solo en la impresora térmica. Apagado: se imprime con el botón de impresora de la tarjeta del paciente en «Sala de espera»">
          <Interruptor checked={a.tv_ticket_auto} onChange={(e) => t.poner('tv_ticket_auto', e.target.checked)} aria-label="Ticket automático" /></Fila>
        <GrupoOpciones etiqueta="Ancho del papel" columnas={2}>
          {([[80, '80 mm', 'La más común (TM-T20, Xprinter 80)'], [58, '58 mm', 'Impresoras pequeñas / portátiles']] as const).map(([v, n, x]) => (
            <Opcion key={v} seleccionado={a.tv_ticket_ancho === v} detalle={x} onClick={() => t.poner('tv_ticket_ancho', v)}>{n}</Opcion>))}
        </GrupoOpciones>
        <GrupoOpciones etiqueta="Qué lleva el ticket" multiple columnas={4}>
          {que.map(([k, l]) => <Opcion key={k} seleccionado={a[k]} onClick={() => t.poner(k, !a[k])}>{l}</Opcion>)}
        </GrupoOpciones>
        <Campo etiqueta="Mensaje" maxLength={160} value={a.tv_ticket_mensaje} onChange={(e) => t.poner('tv_ticket_mensaje', e.target.value)} />
        <Campo etiqueta="Pie del ticket" maxLength={80} value={a.tv_ticket_pie} onChange={(e) => t.poner('tv_ticket_pie', e.target.value)} />
        <details className="text-sm [&>summary]:cursor-pointer [&>summary]:py-1.5 [&>summary]:font-bold"><summary>Cómo dejar lista la impresora térmica</summary>
          <ol className="m-0 mt-2 flex flex-col gap-1 pl-5 leading-relaxed text-muted-foreground">
            <li>Instala la impresora en la PC de recepción con su controlador y, en sus preferencias, elige el papel de <b>80 mm</b> (o 58 mm) y márgenes en 0.</li>
            <li>Imprime un ticket desde la Agenda: en el diálogo de Chrome elige la térmica, <b>Márgenes: Ninguno</b> y quita «Encabezados y pies de página». Chrome lo recuerda.</li>
            <li>Para que salga <b>sin preguntar</b>: deja la térmica como predeterminada y abre Ecognia con un acceso directo de Chrome que termine en <code>--kiosk-printing</code>.</li>
          </ol></details>
      </div>
      <div className={PREVIA}><h3 className={SUBTITULO}>Vista previa · en vivo</h3>
        <iframe title="Vista previa del ticket de turno" className="h-120 w-full rounded-xl border border-border bg-papel" sandbox="" srcDoc={html} /></div>
    </div>
  );
}

export function Conexion({ d, onToken }: { d: DatosTurnos; onToken: (t: string) => void }) {
  const [ocupado, setOcupado] = useState(false);
  const url = d.token ? `${location.origin}/tv?t=${d.token}` : '';
  const generar = async () => {
    if (d.token && !(await confirmar({ title: '¿Cambiar el enlace?', html: 'El enlace anterior dejará de funcionar y tendrás que abrir el nuevo en el TV.', confirmButtonText: 'Cambiar enlace' })).isConfirmed) return;
    setOcupado(true);
    try { const r = await api.enlaceTurnos(); onToken(r.token); toast('ok', r.msg); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const copiar = async () => { try { await navigator.clipboard.writeText(url); toast('ok', '¡Copiado!'); } catch { toast('error', 'No se pudo copiar: selecciónalo y cópialo a mano.'); } };
  return (
    <div className={PANEL}>
      <div className="flex min-w-0 flex-col gap-2">
        {url ? <><Campo etiqueta="Enlace para conectar el TV o la tablet" claseEntrada="font-mono" readOnly value={url} onFocus={(e) => e.target.select()} />
          <div className={BOTONES}><Boton variante="ghost" icono="copy" onClick={() => void copiar()}>Copiar</Boton>
            <BotonEnlace variante="ghost" icono="external-link" href={url} target="_blank" rel="noopener">Abrir pantalla</BotonEnlace>
            <Boton variante="danger" icono="refresh-cw" ocupado={ocupado} onClick={() => void generar()}>Cambiar enlace</Boton></div></>
          : <div className="flex flex-col items-start gap-2"><h3 className={SUBTITULO}>Enlace para conectar el TV o la tablet</h3><Boton variante="primary" icono="link" ocupado={ocupado} onClick={() => void generar()}>Generar enlace de la pantalla</Boton></div>}
      </div>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-3 [&>div]:flex [&>div]:flex-col [&>div]:gap-1 [&>div]:rounded-xl [&>div]:bg-muted/60 [&>div]:px-3 [&>div]:py-3 [&>div]:text-sm [&_span]:text-muted-foreground">
        <div><b>Smart TV</b><span>Abre el enlace en el navegador del TV. Doble toque o «OK» → pantalla completa.</span></div>
        <div><b>Chromecast · Google TV · Fire TV</b><span>Abre el enlace en su navegador (Chrome si lo tiene) o, desde Chrome en tu equipo, menú ⋮ → Transmitir.</span></div>
        <div><b>Tablet o mini PC por HDMI</b><span>Abre el enlace y haz doble toque para pantalla completa. La opción más confiable para la voz.</span></div>
      </div>
      <p className={AYUDA}>El enlace abre la pantalla <b>sin iniciar sesión</b> (así el TV no queda con tu usuario abierto). Quien lo tenga puede verla: si se filtra, cámbialo.</p>
    </div>
  );
}
