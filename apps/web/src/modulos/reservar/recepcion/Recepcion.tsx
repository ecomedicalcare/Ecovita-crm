import { t as tr } from '../idioma';
import { useEffect, useRef, useState } from 'react';
import type { ConfigReserva } from '@ecovita/shared';
import { Boton, BotonIcono, Icono } from '@/kit';
import { InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { hora } from '../idioma';
import { EsperaPublica } from '../EsperaPublica';
import { diaLargo } from '../fechas';
import { QueMeLlamen } from './QueMeLlamen';
import { DATOS_VACIOS, ReservarAqui } from './ReservarAqui';
import { Respuesta } from './Respuesta';
import { BurbujaChat } from '@/components/ecognia/BurbujaChat';
import { useRecepcion, type TurnoElegido } from './useRecepcion';

const SIN_CONTEXTO = { item: 0, fecha: '', turno: '' as const };

interface Props {
  cfg: ConfigReserva;
  abierta: boolean;
  cambiar: (v: boolean) => void;
  elegirTurno: (item: number, fecha: string, hora: string) => void;
}

/**
 * eco-8 (Carlos, 26-dic-2026) · La recepcionista en línea de /reservar: panel lateral en pantallas grandes y pantalla
 * completa en el celular. Dice que es automática y no pide datos en la conversación. Al tocar una hora, la reserva se termina
 * aquí mismo en un formulario corto (ronda 5, si la clínica lo encendió) o pasa a «Sus datos», como siempre.
 */
export default function Recepcion({ cfg, abierta, cambiar, elegirTurno }: Props) {
  const c = useRecepcion(cfg);
  const [texto, setTexto] = useState(''), [vista, setVista] = useState<'' | 'llamar' | 'espera' | TurnoElegido>('');
  const [datos, setDatos] = useState(DATOS_VACIOS), [itemEspera, setItemEspera] = useState(0), [aviso, setAviso] = useState('');
  const fin = useRef<HTMLDivElement>(null), caja = useRef<HTMLInputElement>(null), eligio = useRef(false);
  // Cada respuesta se lee desde su principio: baja hasta la última pregunta, no hasta el final
  useEffect(() => {
    if (c.turnos.length > 1) fin.current?.scrollIntoView({ block: 'start' });
  }, [c.turnos.length]);
  const preguntar = (t: string, elige = 0) => {
    setTexto('');
    void c.preguntar(t, elige);
    // El botón tocado desaparece: el foco va a la caja, sin abrir el teclado del celular
    if (!matchMedia('(pointer: coarse)').matches) caja.current?.focus();
  };
  const tomar = (item: number, fecha: string, hora: string) => {
    if (cfg.recepcion?.citas) return setVista({ item, fecha, hora });
    eligio.current = true;
    elegirTurno(item, fecha, hora);
    cambiar(false);
  };
  const volver = () => setVista('');
  // La conversación vuelve con la respuesta ya puesta y el lector de pantalla no la anuncia sola
  const terminar = () => { volver(); setAviso(tr('Listo. Lea la respuesta en la conversación.')); };
  const hecha = (v: TurnoElegido, h: { codigo: string; estado: string }) => {
    const s = cfg.servicios.find((x) => x.id === v.item);
    terminar();
    setDatos(DATOS_VACIOS);
    c.agregar({ texto: tr(h.estado === 'confirmada' ? 'Listo, su cita está confirmada: {servicio}, {dia} a las {hora}, a nombre de {nombre}.' : 'Listo, su cita quedó registrada: {servicio}, {dia} a las {hora}, a nombre de {nombre}. La clínica le llamará para confirmarla.',
      { servicio: s?.nombre ?? '', dia: diaLargo(v.fecha), hora: hora(v.hora), nombre: datos.nombre.trim() }), contacto: true, opciones: [], contexto: SIN_CONTEXTO }, false, { codigo: h.codigo, preparacion: s?.preparacion ?? '' });
  };
  const otraHora = (item: number) => { volver(); void c.preguntar(cfg.servicios.find((x) => x.id === item)?.nombre ?? tr('Quiero una cita'), item); };
  const ultimaPregunta = c.turnos.map((t) => t.mio).lastIndexOf(true);
  return (
    <Sheet open={abierta} onOpenChange={cambiar}>
      <SheetContent
        showCloseButton={false}
        className="h-dvh w-full gap-0 border-border sm:max-w-md"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          if (matchMedia('(pointer: coarse)').matches) (e.currentTarget as HTMLElement).focus();
          else caja.current?.focus();
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          document.querySelector<HTMLElement>(eligio.current ? 'h1[tabindex]' : '[data-recepcion]')?.focus();
          eligio.current = false;
        }}
      >
        <header className="flex items-center gap-2 border-b border-border p-4">
          <span aria-hidden className="grid size-10 flex-none place-items-center rounded-full bg-primary/10 text-primary xxs:hidden dark:text-primary-claro"><Icono n="headset" className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <SheetTitle className="text-base">{tr('Recepcionista en línea')}</SheetTitle>
            <SheetDescription className="text-xs break-words">{cfg.clinica.nombre ? tr('Asistente automática de {clinica}', { clinica: cfg.clinica.nombre }) : tr('Asistente automática')}</SheetDescription>
          </div>
          <SheetClose asChild><BotonIcono icono="x" etiqueta={tr('Cerrar')} className="size-12" /></SheetClose>
        </header>
        <p aria-live="polite" className="sr-only">{vista ? '' : aviso}</p>
        {vista ? (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
            {vista === 'llamar' ? (
              <QueMeLlamen cfg={cfg} volver={volver} listo={(t, urgente) => {
                terminar();
                c.agregar({ texto: t, urgente, opciones: urgente ? [] : [tr('Quiero una cita')], contexto: SIN_CONTEXTO });
              }} />
            ) : vista === 'espera' ? (
              <EsperaPublica cfg={cfg} item={itemEspera} volver={volver} listo={(t) => { terminar(); c.agregar({ texto: tr(t), opciones: [tr('Quiero una cita')], contexto: SIN_CONTEXTO }); }} />
            ) : (
              <ReservarAqui cfg={cfg} elegido={vista} d={datos} setD={setDatos} listo={(h) => hecha(vista, h)} otraHora={() => otraHora(vista.item)} volver={volver} />
            )}
          </div>
        ) : (
          <>
            <div role="log" aria-label={tr('Conversación')} aria-busy={c.ocupada} className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain p-4">
              {c.turnos.map((t, i) => t.mio ? (
                <div key={t.id} ref={i === ultimaPregunta ? fin : undefined} className="max-w-5/6 scroll-mt-4 self-end">
                  <BurbujaChat propio><span className="sr-only">{tr('Usted:')} </span>{t.texto}</BurbujaChat>
                </div>
              ) : (
                <Respuesta key={t.id} r={t.r} error={t.error} cfg={cfg} ultima={i === c.turnos.length - 1} preguntar={preguntar} elegirTurno={tomar} llamada={() => setVista('llamar')} cita={t.cita} esperar={() => { setItemEspera(t.r.contexto.item); setVista('espera'); }} />
              ))}
              {c.ocupada && <p className="m-0 text-sm text-muted-foreground animable:animate-pulse">{tr('Buscando…')}</p>}
            </div>
            <form className="grid gap-2 border-t border-border p-4 pb-4-zona-segura" onSubmit={(e) => { e.preventDefault(); preguntar(texto); }}>
              <div className="flex gap-2">
                <InputGroup className="h-12 min-w-0 flex-1">
                  <InputGroupInput ref={caja} aria-label={tr('Escriba su pregunta')} placeholder={tr('Su pregunta')} value={texto} maxLength={300} enterKeyHint="send" autoComplete="off" onChange={(e) => setTexto(e.target.value)} />
                </InputGroup>
                <Boton type="submit" variante="primary" icono="send" className="size-12 min-h-12 flex-none px-0" aria-label={tr('Enviar')} title={tr('Enviar')} disabled={c.ocupada || !texto.trim()} />
              </div>
              <p className="m-0 text-xs text-muted-foreground">{tr('No escriba aquí datos personales. En una emergencia, llame al 911.')}{cfg.recepcion?.ia && ` ${tr('Una inteligencia artificial puede ayudar a entender lo que escribe.')}`}</p>
            </form>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
