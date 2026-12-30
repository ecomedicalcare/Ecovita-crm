import { useCallback, useEffect, useRef, useState } from 'react';
import { PREFERENCIAS_DEFECTO, sanearPreferencias, type Preferencias } from '@ecovita/shared';
import { aplicarTema, temaAutomatico, toast, type Tema } from '@/kit';
import { api } from '@/lib/api';
import { aplicarPreferencias } from '../prepintado';

/**
 * Estado de «Personalizar» = la lógica de assets/js/crm-prefs.js:
 *   · El servidor manda (GET /api/preferencias, misma tabla usuario_preferencias del CRM); copia en localStorage
 *     «crmPrefs» para aplicarlas antes de pintar la próxima vez.
 *   · Guarda local al instante y en el servidor medio segundo después; si falla, avisa sin deshacer.
 *   · Tema con las MISMAS claves que theme-toggle.js; «Automático» = la regla de siempre (sistema, oscuro desde las 18:00).
 *     Si se cambia con el interruptor del header, se guarda también como preferencia.
 */
const leerLocal = (): unknown => {
  try {
    return JSON.parse(localStorage.getItem('crmPrefs') ?? 'null');
  } catch {
    return null;
  }
};
const guardarLocal = (p: Preferencias) => {
  try {
    localStorage.setItem('crmPrefs', JSON.stringify(p));
  } catch {
    /* sin almacenamiento: solo esta sesión */
  }
};

function temaEfectivo(t: Preferencias['tema']): Tema {
  return t === 'light' || t === 'dark' ? t : temaAutomatico();
}

let aplicandoTema = false;
function aplicarTemaPref(t: Preferencias['tema']) {
  aplicandoTema = true;
  aplicarTema(temaEfectivo(t), t !== 'auto', true);
  if (t === 'auto') {
    try {
      localStorage.removeItem('user-theme-manual');
      localStorage.removeItem('user-theme-preference');
    } catch {
      /* idem */
    }
  }
  aplicandoTema = false;
}

/** Pide un cambio de preferencia desde cualquier parte del marco (lo atiende usePreferencias, siempre montado en el encabezado). */
export const EVENTO_CAMBIO = 'crm:cambiar-preferencia';

const AVISO_FALLO = 'Se aplicó en este equipo. Se guardará en tu usuario cuando vuelva la conexión.';

// MAR-008: un cambio que no llegó al servidor queda marcado; al volver a entrar se manda el del equipo en vez de
// perderlo bajo el que trae el servidor. Se reintenta a los 3 y a los 10 s, y al volver la red.
const PENDIENTE = 'crmPrefsPendiente';
const marcar = (si: boolean) => {
  try {
    if (si) localStorage.setItem(PENDIENTE, '1');
    else localStorage.removeItem(PENDIENTE);
  } catch {
    /* idem */
  }
};
const pendiente = () => {
  try {
    return localStorage.getItem(PENDIENTE) === '1';
  } catch {
    return false;
  }
};
const ESPERAS = [3000, 10000];
function enviar(p: Preferencias, intento = 0) {
  api<{ prefs: Preferencias }>('/api/preferencias', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefs: p }) })
    .then(() => marcar(false))
    .catch(() => {
      const espera = ESPERAS[intento];
      if (espera === undefined) return toast('warn', AVISO_FALLO);
      window.setTimeout(() => enviar(sanearPreferencias(leerLocal() ?? p), intento + 1), espera);
    });
}

export function usePreferencias() {
  const [prefs, setPrefs] = useState<Preferencias>(() => sanearPreferencias(leerLocal() ?? PREFERENCIAS_DEFECTO));
  const tGuardar = useRef(0);

  const guardar = useCallback((p: Preferencias) => {
    guardarLocal(p);
    marcar(true);
    window.clearTimeout(tGuardar.current);
    tGuardar.current = window.setTimeout(() => enviar(p), 500);
  }, []);

  // El servidor manda: al entrar se traen las guardadas y se aplican
  useEffect(() => {
    let vivo = true;
    const alVolver = () => pendiente() && enviar(sanearPreferencias(leerLocal() ?? PREFERENCIAS_DEFECTO));
    window.addEventListener('online', alVolver);
    // Quedó un cambio sin guardar en el servidor: manda el del equipo, que es el último que eligió la persona
    if (pendiente()) {
      alVolver();
      return () => {
        vivo = false;
        window.removeEventListener('online', alVolver);
      };
    }
    pedirPreferencias()
      .then(({ prefs: p }) => {
        if (!vivo) return;
        const s = sanearPreferencias(p);
        setPrefs(s);
        guardarLocal(s);
        aplicarPreferencias(s);
        aplicarTemaPref(s.tema); // también «auto»: corrige un oscuro manual viejo del equipo (MAR-003)
      })
      .catch(() => {
        /* sin servidor: valen las locales */
      });
    return () => {
      vivo = false;
      window.removeEventListener('online', alVolver);
    };
  }, []);

  // El interruptor del header (cambio manual de tema) también queda guardado como preferencia
  useEffect(() => {
    const al = (e: Event) => {
      const d = (e as CustomEvent<{ theme: Tema; isManual: boolean }>).detail;
      if (aplicandoTema || !d.isManual) return;
      setPrefs((p) => {
        if (p.tema === d.theme) return p;
        const n = { ...p, tema: d.theme };
        guardar(n);
        return n;
      });
    };
    window.addEventListener('themechange', al);
    return () => window.removeEventListener('themechange', al);
  }, [guardar]);

  const cambiar = useCallback(
    <K extends keyof Preferencias>(k: K, v: Preferencias[K], extra: Partial<Preferencias> = {}) => {
      setPrefs((p) => {
        const n = { ...p, ...extra, [k]: v };
        if (k === 'tema') aplicarTemaPref(v as Preferencias['tema']);
        // Primero se guarda en el equipo: lo que se repinta al aviso (gráficas, menú) lee las preferencias de ahí
        guardar(n);
        aplicarPreferencias(n);
        return n;
      });
    },
    [guardar],
  );

  // Un cambio pedido desde fuera de Personalizar (marco/navegacion.ts: «Vista aplicaciones», «Volver a la barra lateral»)
  // pasa por aquí para que este estado, el equipo y el servidor queden iguales
  useEffect(() => {
    const al = (e: Event) => {
      const { k, v } = (e as CustomEvent<{ k: keyof Preferencias; v: Preferencias[keyof Preferencias] }>).detail;
      cambiar(k, v);
    };
    window.addEventListener(EVENTO_CAMBIO, al);
    return () => window.removeEventListener(EVENTO_CAMBIO, al);
  }, [cambiar]);

  // Restablecer vuelve a todo lo de fábrica, pero con la paleta que el usuario marcó como suya
  const restablecer = useCallback(() => {
    const n = { ...PREFERENCIAS_DEFECTO, paleta: prefs.paleta_defecto, paleta_defecto: prefs.paleta_defecto };
    aplicarTemaPref('auto');
    guardar(n);
    aplicarPreferencias(n);
    setPrefs(n);
  }, [guardar, prefs.paleta_defecto]);

  // Aplicar una apariencia completa (el tema de la clínica), conservando la paleta predeterminada de la persona
  const reemplazar = useCallback((t: Preferencias) => {
    const n = sanearPreferencias({ ...t, paleta_defecto: prefs.paleta_defecto });
    aplicarTemaPref(n.tema);
    guardar(n);
    aplicarPreferencias(n);
    setPrefs(n);
  }, [guardar, prefs.paleta_defecto]);

  return { prefs, cambiar, restablecer, reemplazar };
}

let adelantadas: Promise<{ prefs: Preferencias }> | null = null;
/** El arranque las pide apenas hay sesión (marco/arranque.ts); la pantalla usa esa respuesta una vez y después pide de nuevo. */
export function adelantarPreferencias() {
  adelantadas ??= api<{ prefs: Preferencias }>('/api/preferencias');
  adelantadas.catch(() => undefined);
}
function pedirPreferencias() {
  const p = adelantadas ?? api<{ prefs: Preferencias }>('/api/preferencias');
  adelantadas = null;
  return p;
}
