/**
 * N2-03 (auditoría de seguridad): las acciones delicadas responden `confirmar_identidad` si la persona no puso su contraseña
 * en los últimos 10 minutos. `lib/api.ts` lo detecta, pide la contraseña en una ventana y repite la misma petición: ninguna
 * pantalla tiene que saberlo. El pase vive solo en memoria, igual que el token.
 */
let pase = '';
let ventana: (() => Promise<string | null>) | null = null;
let abierta: Promise<boolean> | null = null;

export const confirmacion = {
  olvidar() { pase = ''; },
  poner(h: Headers) { if (pase) h.set('X-Confirmacion', pase); },
  /** La ventana que pide la contraseña (marco/cuenta/ConfirmarIdentidad); devuelve el pase o null si se cancela. */
  registrar(fn: (() => Promise<string | null>) | null) { ventana = fn; },
  /** ¿Se confirmó y hay que repetir la petición? Varias a la vez comparten una sola ventana. */
  async pedir(e: { codigo?: string }): Promise<boolean> {
    if (e.codigo !== 'confirmar_identidad' || !ventana) return false;
    abierta ??= ventana().then((p) => { pase = p ?? ''; return !!p; }).finally(() => { abierta = null; });
    return abierta;
  },
};
