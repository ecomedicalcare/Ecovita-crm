/**
 * BTN-002 (16-dic-2026): ¿el error es falta de internet? api() la avisa con ErrorApi(0, 'red') y el tiempo agotado con 408;
 * un fetch que falla solo lanza un error sin `status`. Un rechazo de la API (4xx, 5xx) no lo es: se le muestra a la persona.
 */
export function esSinInternet(e: unknown): boolean {
  const status = (e as { status?: unknown } | null)?.status;
  return typeof status !== 'number' || status === 0 || status === 408;
}
