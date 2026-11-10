import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { RespuestaSimple } from './api';
import { useAviso, useBoton, useEcg } from './piezas';

/**
 * Envío de las páginas simples (form[data-au-ajax] de login.js): éxito con destino → botón verde con su texto y, a los
 * 700 ms, a ese destino; éxito sin destino → aviso verde (y se ocultan los campos si lo pide); error → aviso rojo y el
 * electrocardiograma tiembla.
 */
export function useEnvioSimple(textoBoton: string) {
  const navegar = useNavigate();
  const btn = useBoton(textoBoton);
  const { aviso, avisar, limpiar } = useAviso();
  const ecg = useEcg();
  const [oculto, setOculto] = useState(false);

  const enviar = useCallback(
    async (pedir: () => Promise<RespuestaSimple>, alExito?: (d: RespuestaSimple) => void) => {
      if (btn.estado.e === 'is-loading' || btn.estado.e === 'is-ok') return;
      limpiar();
      btn.poner('is-loading', 'Verificando…');
      let d: RespuestaSimple;
      try {
        d = await pedir();
      } catch {
        btn.poner(null);
        avisar('err', 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.');
        return;
      }
      if (d.success && d.ir) {
        btn.poner('is-ok', d.boton || 'Listo');
        ecg.latir('is-ok');
        alExito?.(d);
        const ir = d.ir;
        window.setTimeout(() => navegar(ir, { replace: true }), 700);
        return;
      }
      btn.poner(null);
      if (d.success) {
        avisar('ok', d.mensaje || 'Listo.');
        if (d.ocultar) setOculto(true);
        alExito?.(d);
      } else {
        avisar('err', d.error || 'No se pudo completar.');
        ecg.latir('is-error', 900);
      }
    },
    [btn, limpiar, avisar, ecg, navegar],
  );
  return { btn, aviso, avisar, ecg, oculto, enviar };
}
