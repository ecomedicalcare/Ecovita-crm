import { useCallback, useEffect, useRef, useState } from 'react';
import type { ConversacionIaPacs, EstadoPedidoIa, HistorialIaPacs, MensajeIaPacs, ParteIaPacs, RespChatIaPacs, TextosInforme, UsoIaPacs } from '@ecovita/shared';
import { toast } from '@/kit';
import { ErrorApi, api } from '@/lib/api';
import { apiPartes } from '@/lib/partes';
import { nuevoUuid } from '@/lib/uuid';

/**
 * Plan de mejoras de la IA, ronda 2 · La conversación con la IA sobre un estudio. Vive en el asistente, no en la pestaña: una
 * respuesta sigue llegando aunque la persona pase a «Redactar». Lo que falla se queda en el chat, con su salida.
 */
export interface Vivo { texto: string; busca: boolean; parando: boolean }
/** `cortada`: se fue la conexión, pero el servidor termina y guarda la respuesta; repetirla la cobraría dos veces. */
export interface Fallo { msg: string; pregunta: string; desde?: number; cortada: boolean; /** La conversación cambió por otra persona: hay que volver a abrirla. */ cambio: boolean }
const post = <T,>(accion: string, datos: unknown) => api<T>(`/api/pacs/${accion}`, { method: 'POST', body: JSON.stringify(datos) });

export function useChatIa({ estudioId, textos, ponerUso, abierto }: { estudioId: number; textos: () => TextosInforme; ponerUso: (u: UsoIaPacs) => void; abierto: boolean }) {
  const [convs, setConvs] = useState<ConversacionIaPacs[]>([]), [conv, setConv] = useState<number | null>(null), [msgs, setMsgs] = useState<MensajeIaPacs[] | null>(null);
  const [vivo, setVivo] = useState<Vivo | null>(null), [fallo, setFallo] = useState<Fallo | null>(null), [noAbre, setNoAbre] = useState('');
  /** Lo que había antes de la pregunta en camino: vuelve si no hubo respuesta. */
  const antes = useRef<MensajeIaPacs[]>([]), pedido = useRef(''), corte = useRef<AbortController | null>(null), cuadro = useRef(0);

  const abrir = useCallback(async (c?: number | null) => {
    setMsgs(null); setNoAbre(''); setFallo(null);
    try {
      const h = await api<HistorialIaPacs>(`/api/pacs/ia_historial?id=${estudioId}${c ? `&conversacion=${c}` : ''}`, { cache: 'no-store' });
      setConvs(h.conversaciones); setConv(h.conversacion); setMsgs(h.mensajes);
    } catch (e) { setNoAbre((e as Error).message); }
  }, [estudioId]);
  const pedida = useRef(false);
  useEffect(() => { if (abierto && !pedida.current) { pedida.current = true; void abrir(); } }, [abierto, abrir]);
  // Al salir del informe se deja de leer; el servidor termina y la guarda
  useEffect(() => () => { corte.current?.abort(); cancelAnimationFrame(cuadro.current); }, []);

  const recibir = (r: RespChatIaPacs, pregunta: string, base: MensajeIaPacs[]) => {
    ponerUso(r.uso);
    if (!r.respuesta) { setMsgs(base); return false; }
    setMsgs([...base, { id: r.pregunta, rol: 'user', contenido: pregunta, creado: r.respuesta.creado }, r.respuesta]);
    setConv(r.conversacion);
    // La borró otra persona mientras se respondía: esto quedó en una nueva
    if (conv && r.conversacion !== conv) setConvs((x) => x.filter((c) => c.id !== conv));
    // El título es la primera pregunta: si se editó esa, cambia
    setConvs((x) => (x.some((c) => c.id === r.conversacion) ? x.map((c) => (c.id === r.conversacion && !base.length ? { ...c, titulo: pregunta.slice(0, 80) } : c)) : [{ id: r.conversacion!, titulo: pregunta.slice(0, 80), creado: r.respuesta!.creado, mensajes: 2 }, ...x]));
    return true;
  };

  /** Devuelve false si se paró antes de que llegara algo: la pregunta vuelve al campo. `desde`: el mensaje que se repite o se edita. */
  const mandar = async (pregunta: string, desde?: number): Promise<boolean> => {
    if (vivo || !msgs) return true;
    const todo = fallo ? antes.current : msgs, n = desde ? todo.findIndex((m) => m.id === desde) : -1, base = n >= 0 ? todo.slice(0, n) : todo;
    antes.current = todo; pedido.current = nuevoUuid(); corte.current = new AbortController();
    setFallo(null); setMsgs([...base, { id: 0, rol: 'user', contenido: pregunta, creado: '' }]); setVivo({ texto: '', busca: false, parando: false });
    let texto = '', fin: RespChatIaPacs | null = null, error: ErrorApi | null = null;
    const pintar = () => { cancelAnimationFrame(cuadro.current); cuadro.current = requestAnimationFrame(() => setVivo((v) => v && { ...v, texto, busca: false })); };
    try {
      await apiPartes<ParteIaPacs>('/api/pacs/ia_chat_vivo', { estudio_id: estudioId, conversacion: conv, desde, hasta: todo.at(-1)?.id, pedido: pedido.current, mensaje: pregunta, contexto: textos() }, (x) => {
        if (x.t === 'texto') { texto += x.v; pintar(); }
        else if (x.t === 'busca') { texto = ''; cancelAnimationFrame(cuadro.current); setVivo((v) => v && { ...v, texto: '', busca: true }); }
        else if (x.t === 'fin') fin = x.r;
        else error = new ErrorApi(0, x.msg, x.codigo);
      }, corte.current.signal);
      if (!fin && !error) error = new ErrorApi(0, 'Se cortó la conexión mientras llegaba la respuesta.', 'red');
    } catch (e) { error = e instanceof ErrorApi ? e : new ErrorApi(0, 'Se cortó la conexión mientras llegaba la respuesta.', 'red'); }
    cancelAnimationFrame(cuadro.current); setVivo(null);
    if (fin) return recibir(fin, pregunta, (fin as RespChatIaPacs).respuesta ? base : todo);
    setFallo({ msg: error!.message, pregunta, desde, cortada: error!.codigo === 'red' || error!.codigo === 'tiempo', cambio: error!.codigo === 'hay_nuevos' || error!.codigo === 'no_existe' });
    return true;
  };

  const parar = () => {
    setVivo((v) => v && { ...v, parando: true });
    const mio = corte.current;
    void post('ia_parar', { pedido: pedido.current }).catch(() => null);
    // Si el aviso no llega, al menos se deja de esperar: la respuesta aparece al volver a abrir la conversación
    window.setTimeout(() => { if (corte.current === mio) mio?.abort(); }, 8000);
  };
  /** Con la conexión cortada, primero se pregunta qué pasó: solo se manda otra vez si nunca se respondió. */
  const reintentar = async () => {
    if (!fallo) return;
    if (fallo.cambio) { await abrir(conv); return; }
    if (fallo.cortada) {
      try {
        const r = await post<EstadoPedidoIa>('ia_pedido', { estudio_id: estudioId, pedido: pedido.current });
        if (r.estado === 'camino') { setFallo({ ...fallo, msg: 'La respuesta sigue en camino. Espera unos segundos y prueba otra vez.' }); return; }
        if (r.estado === 'lista') { await abrir(r.conversacion); return; }
      } catch (e) { setFallo({ ...fallo, msg: (e as Error).message }); return; }
    }
    await mandar(fallo.pregunta, fallo.desde);
  };
  const descartar = () => { setFallo(null); setMsgs(antes.current); };
  const nueva = () => { setConv(null); setMsgs([]); setFallo(null); };
  const borrar = async () => {
    if (!conv) return;
    try { await post('ia_limpiar', { estudio_id: estudioId, conversacion: conv }); toast('ok', 'Conversación borrada.'); await abrir(); } catch (e) { toast('error', (e as Error).message); }
  };
  const valorar = async (id: number, util: boolean | null, preferencia?: string) => {
    const era = msgs?.find((m) => m.id === id)?.util ?? null, poner = (u: boolean | null) => setMsgs((x) => x && x.map((m) => (m.id === id ? { ...m, util: u } : m)));
    poner(util);
    try { await post('ia_valorar', { id, util, preferencia }); return true; } catch (e) { poner(era); toast('error', (e as Error).message); return false; }
  };
  return { convs, conv, msgs, vivo, fallo, noAbre, abrir, mandar, parar, reintentar, descartar, nueva, borrar, valorar };
}
export type ChatIaPacs = ReturnType<typeof useChatIa>;
