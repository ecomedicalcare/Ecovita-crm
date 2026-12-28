import { useRef, useState } from 'react';
import { fraseEscrita, saludoEco, type ResumenEco } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import type { Dicho } from './voz';

/** Cuántas veces saludó en esta visita, a cada quien: en recepción varias personas usan el mismo equipo. */
const veces = new Map<number, number>();
const horaRd = () => Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Santo_Domingo' }).format(new Date()));

/**
 * eco-15 (Carlos, 27-dic-2026: «cada vez que abro el chat me da el estado del CRM; quiero que salude») · Al abrirse, Eco saluda y pregunta.
 * Cómo va el día lo cuenta solo si se lo piden, tocando la esfera; las cifras de cada módulo siguen a la vista.
 */
export function useSaludo(res: ResumenEco | undefined) {
  const { usuario } = useAuth(), uid = usuario?.id ?? 0, nombre = (usuario?.nombreCompleto ?? '').trim().split(/\s+/)[0], contado = useRef(false);
  const [frase] = useState(() => saludoEco(horaRd(), veces.get(uid) ?? 0)), [contar, setContar] = useState(false);
  if (!contado.current) { contado.current = true; veces.set(uid, (veces.get(uid) ?? 0) + 1); }
  const saludo: Dicho = { texto: fraseEscrita(frase, nombre), frase }, dia: Dicho = { texto: res?.frase ?? '', firma: res?.firma };
  return { saludo, contar, setContar, que: contar ? dia : saludo };
}
