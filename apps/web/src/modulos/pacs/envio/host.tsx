import { lazy, Suspense, useSyncExternalStore } from 'react';

/**
 * Abre «Enviar al paciente» desde cualquier pantalla de PACS (lista, visor, informe, historia): abrirEnvio(id) y un
 * <EnvioHost /> en la página. El modal se descarga recién al abrirlo.
 */
const Modal = lazy(() => import('./EnviarPaciente').then((m) => ({ default: m.EnviarPaciente })));
let actual: { id: number; cambio?: () => void } | null = null;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());
export const abrirEnvio = (id: number, cambio?: () => void) => { actual = { id, cambio }; avisar(); };
export function EnvioHost() {
  const x = useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f); }, () => actual);
  if (!x) return null;
  return <Suspense fallback={null}><Modal id={x.id} cambio={x.cambio} onCerrar={() => { actual = null; avisar(); }} /></Suspense>;
}
