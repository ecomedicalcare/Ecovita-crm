import { useRef, useState } from 'react';
import { alTocarEco, fraseEscrita, saludoEco, type DichoEco } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import type { Dicho } from './voz';

/** Cuántas veces saludó en esta visita, a cada quien: en recepción varias personas usan el mismo equipo. */
const veces = new Map<number, number>();
const horaRd = () => Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Santo_Domingo' }).format(new Date()));

/**
 * eco-15 (Carlos, 27-dic-2026: «cada vez que abro el chat me da el estado del CRM; quiero que salude») · Al abrirse, Eco saluda y pregunta.
 * eco-16 (28-dic-2026) · Al tocar la esfera pregunta en qué ayuda. Las cifras se ven en las tarjetas; nunca se dicen solas.
 */
export function useSaludo() {
  const { usuario } = useAuth(), uid = usuario?.id ?? 0, nombre = (usuario?.nombreCompleto ?? '').trim().split(/\s+/)[0], contado = useRef(false), toques = useRef(0);
  const de = (frase: DichoEco): Dicho => ({ texto: fraseEscrita(frase, nombre), frase });
  const [que, setQue] = useState(() => de(saludoEco(horaRd(), veces.get(uid) ?? 0)));
  if (!contado.current) { contado.current = true; veces.set(uid, (veces.get(uid) ?? 0) + 1); }
  /** La próxima pregunta, para decirla al tocar la esfera. */
  const otra = () => { const d = de(alTocarEco(toques.current++)); setQue(d); return d; };
  return { que, otra };
}
