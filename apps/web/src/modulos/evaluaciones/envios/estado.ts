import { useSyncExternalStore } from 'react';
import type { OrigenLote } from './api';

/**
 * Qué modal de envío está abierto (lo piden el menú de una fila, la barra de selección y la evaluación, que no comparten
 * un componente): enviar una evaluación al paciente, enviar a empresas o descargar el ZIP. <EnviosEval /> los pinta.
 */
export type PedidoEnvio = { tipo: 'paciente'; id: number } | { tipo: 'empresas'; origen: OrigenLote } | { tipo: 'zip'; origen: OrigenLote } | null;
let actual: PedidoEnvio = null;
const oyentes = new Set<() => void>();
export function pedirEnvio(p: PedidoEnvio) { actual = p; oyentes.forEach((f) => f()); }
export const usePedidoEnvio = () => useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f); }, () => actual);
