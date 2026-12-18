import { createRoot } from 'react-dom/client';
import { Confirmacion } from './Confirmacion';
import { debeDevolverFoco } from './foco';
import type { OpcionesConfirmar, ResultadoConfirmar } from './tipos';

/**
 * Ventana de confirmación del kit (antes SweetAlert2). Misma firma y mismo resultado:
 *   const r = await confirmar({ title: '¿Eliminar?', confirmButtonText: 'Eliminar', confirmButtonColor: '#dc2626' });
 *   if (r.isConfirmed) …
 * Por defecto: ícono de advertencia, botón Cancelar con el foco y Cancelar a la izquierda (como el CRM).
 */
export function confirmar(opciones: OpcionesConfirmar): Promise<ResultadoConfirmar> {
  const o: OpcionesConfirmar = { icon: 'warning', showCancelButton: true, cancelButtonText: 'Cancelar', focusCancel: true, ...opciones };
  return new Promise((resolver) => {
    // El campo o el botón toman el foco al abrir (autoFocus); se guarda antes quién lo tenía para devolvérselo al cerrar
    const previo = document.activeElement as HTMLElement | null;
    const caja = document.createElement('div');
    document.body.appendChild(caja);
    const raiz = createRoot(caja);
    const terminar = (r: ResultadoConfirmar) => {
      resolver(r);
      // Se desmonta después de la animación de salida del Modal (260 ms)
      window.setTimeout(() => {
        const libre = debeDevolverFoco(document.activeElement, caja, document.body);
        raiz.unmount();
        caja.remove();
        if (libre && previo?.isConnected) previo.focus({ preventScroll: true });
      }, 320);
    };
    raiz.render(<Confirmacion opciones={o} onFin={terminar} />);
  });
}
