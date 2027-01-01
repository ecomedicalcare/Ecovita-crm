import { useEffect, useRef, useState } from 'react';
import type { ComoEntendio, ContextoRecepcion, RespuestaPrueba, ResultadoBanco } from '@ecovita/shared';
import { Boton, Interruptor, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { BurbujaChat } from '@/components/ecognia/BurbujaChat';
import { Card } from '@/components/ui/card';
import { InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { Respuesta } from '@/modulos/reservar/recepcion/Respuesta';
import * as api from './api';

type Turno = { id: number; mio: string } | { id: number; x: RespuestaPrueba } | { id: number; falla: string };
const NUEVO: ContextoRecepcion = { item: 0, fecha: '', turno: '' };
const QUIEN: Record<ComoEntendio, string> = { reglas: 'Entendió sola, sin IA', clinica: 'Contestó con una de tus respuestas', ia: 'Entendió con la IA', nadie: 'No la entendió' };
const EJEMPLOS = ['Mi mamá necesita una sono de la barriga, pero solo puede el sábado temprano', '¿Cuánto sale para verme los riñones?', 'Quiero una cita'];

/** Pasa las frases de prueba por la IA elegida y dice cuáles falló. */
function Banco() {
  const [r, setR] = useState<ResultadoBanco | null>(null), [ocupado, setOcupado] = useState(false), [error, setError] = useState('');
  const pasar = async () => {
    setOcupado(true); setError('');
    try { setR(await api.pasarBanco()); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <div className="flex flex-col gap-4 border-t border-border pt-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1 basis-60"><h4 className="m-0 text-sm font-semibold">Frases de prueba</h4><p className="m-0 text-sm text-muted-foreground">Frases como las que escribe un paciente, con la respuesta correcta ya decidida. Pásalas al cambiar de IA para comparar. Cada pasada gasta a lo sumo unos centavos.</p></div>
        <Boton className="max-sm:w-full pointer-coarse:min-h-12" ocupado={ocupado} onClick={() => void pasar()}>Pasar las frases</Boton>
      </div>
      {error && <Aviso tono="peligro" titulo="No se pudieron pasar">{error}</Aviso>}
      <div role="status" className="empty:hidden">
        {r && (
          <Aviso tono={r.fallos.length ? 'aviso' : 'ok'} titulo={`${r.bien} de ${r.total} frases bien`}>
            {r.fallos.length ? (
              <ul className="m-0 grid list-none gap-2 p-0">{r.fallos.map((f) => <li key={f.frase}>«{f.frase}»: esperaba «{f.esperado}» y dio «{f.dio}».</li>)}</ul>
            ) : 'Entendió todas como se esperaba.'}
          </Aviso>
        )}
      </div>
    </div>
  );
}

/** Ronda 4 (Carlos, 1-ene-2027) · Conversar con la recepcionista antes de encenderla. No reserva ni cuenta en sus cifras. */
export function ProbarRecepcion({ conIa, encendida }: { conIa: boolean; encendida: boolean }) {
  const [turnos, setTurnos] = useState<Turno[]>([]), [texto, setTexto] = useState(''), [ia, setIa] = useState(encendida && conIa), [ocupado, setOcupado] = useState(false);
  const campo = useRef<HTMLInputElement>(null), enfocar = () => { if (!matchMedia('(pointer: coarse)').matches) campo.current?.focus(); }; // lo tocado desaparece: el foco va a la caja
  const n = useRef(0), ctx = useRef(NUEVO), caja = useRef<HTMLDivElement>(null);
  // Solo se mueve la conversación, no la página: baja hasta la última pregunta
  useEffect(() => {
    const c = caja.current, u = c?.querySelector<HTMLElement>('[data-ultima]');
    if (c && u) c.scrollTop = u.offsetTop - c.offsetTop - 16;
  }, [turnos.length]);
  const mas = (...t: ({ mio: string } | { x: RespuestaPrueba } | { falla: string })[]) => setTurnos((v) => [...v, ...t.map((x) => ({ ...x, id: n.current++ }))]);
  const preguntar = async (t: string, elige = 0) => {
    const q = t.trim();
    if (ocupado || !q) return;
    setTexto(''); setOcupado(true); enfocar(); mas({ mio: q });
    try {
      const x = await api.probarRecepcion({ texto: q, elige, contexto: ctx.current, idioma: 'es', ia });
      ctx.current = x.r.contexto;
      mas({ x });
    } catch (e) { mas({ falla: (e as Error).message }); } finally { setOcupado(false); }
  };
  const ultimoMio = turnos.map((t) => 'mio' in t).lastIndexOf(true);
  return (
    <Card className="gap-6 p-6 max-sm:p-4" role="region" aria-label="Probar la recepcionista">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-60"><h3 className="m-0 text-base font-semibold">Probar la recepcionista</h3><p className="m-0 text-sm text-muted-foreground">Escríbele como un paciente, aunque esté apagada. Aquí no se reserva ni cuenta en las cifras.</p></div>
        {turnos.length > 0 && <Boton variante="ghost" className="max-sm:w-full pointer-coarse:min-h-12" disabled={ocupado} onClick={() => { setTurnos([]); ctx.current = NUEVO; enfocar(); }}>Empezar de nuevo</Boton>}
      </div>
      {conIa && <div className="pointer-coarse:*:min-h-12"><Interruptor checked={ia} onChange={(e) => setIa(e.target.checked)} etiqueta="Usar la IA en esta prueba" /></div>}
      {turnos.length === 0 ? (
        <div className="flex flex-wrap gap-2">{EJEMPLOS.map((o) => <Boton key={o} variante="soft" className="h-auto min-h-12 max-w-full px-4 py-2 text-left whitespace-normal" onClick={() => void preguntar(o)}>{o}</Boton>)}</div>
      ) : (
        <div ref={caja} role="log" aria-label="Conversación de prueba" aria-busy={ocupado} tabIndex={0} className="scroll-sutil -m-2 flex max-h-128 flex-col gap-6 overflow-y-auto overscroll-contain p-2">
          {turnos.map((t, i) => 'mio' in t ? (
            <div key={t.id} data-ultima={i === ultimoMio ? '' : undefined} className="max-w-5/6 self-end"><BurbujaChat propio><span className="sr-only">Tú: </span>{t.mio}</BurbujaChat></div>
          ) : 'falla' in t ? (
            <BurbujaChat key={t.id} error className="self-start">{t.falla}</BurbujaChat>
          ) : (
            <div key={t.id} className="grid gap-2">
              <Respuesta r={t.x.r} cfg={{ clinica: t.x.clinica }} ultima={i === turnos.length - 1} preguntar={(q, el) => void preguntar(q, el)}
                elegirTurno={() => toast('info', 'Es una prueba: aquí no se reserva. En la página, el paciente pasaría a llenar sus datos.')} llamada={() => toast('info', 'Es una prueba: aquí no se pide la llamada.')} esperar={() => toast('info', 'Es una prueba: aquí no se anota en la lista de espera.')} />
              <p className="m-0 text-xs text-muted-foreground">{[QUIEN[t.x.como], ...t.x.entendio].join(' · ')}{t.x.aviso && `. La IA no ayudó: ${t.x.aviso}`}</p>
            </div>
          ))}
          {ocupado && <p className="m-0 text-sm text-muted-foreground animable:animate-pulse">Buscando…</p>}
        </div>
      )}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void preguntar(texto); }}>
        <InputGroup className="h-12 min-w-0 flex-1"><InputGroupInput ref={campo} aria-label="Pregunta de prueba" placeholder="Escribe como un paciente" value={texto} maxLength={300} enterKeyHint="send" autoComplete="off" onChange={(e) => setTexto(e.target.value)} /></InputGroup>
        <Boton type="submit" variante="soft" icono="send" className="size-12 min-h-12 flex-none px-0" aria-label="Preguntar" title="Preguntar" disabled={ocupado || !texto.trim()} />
      </form>
      {conIa && <Banco />}
    </Card>
  );
}
