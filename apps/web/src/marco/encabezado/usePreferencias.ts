import { useCallback, useEffect, useRef, useState } from 'react';
import { PREFERENCIAS_DEFECTO, sanearPreferencias, type Preferencias } from '@ecovita/shared';
import { aplicarTema, toast, type Tema } from '@/kit';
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
  if (t === 'light' || t === 'dark') return t;
  if (new Date().getHours() >= 18) return 'dark';
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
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

const AVISO_FALLO = 'Se aplicó en este equipo, pero no se pudo guardar en tu usuario.';

export function usePreferencias() {
  const [prefs, setPrefs] = useState<Preferencias>(() => sanearPreferencias(leerLocal() ?? PREFERENCIAS_DEFECTO));
  const tGuardar = useRef(0);

  const guardar = useCallback((p: Preferencias) => {
    guardarLocal(p);
    window.clearTimeout(tGuardar.current);
    tGuardar.current = window.setTimeout(() => {
      api<{ prefs: Preferencias }>('/api/preferencias', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefs: p }) }).catch(() => toast('warn', AVISO_FALLO));
    }, 500);
  }, []);

  // El servidor manda: al entrar se traen las guardadas y se aplican
  useEffect(() => {
    let vivo = true;
    pedirPreferencias()
      .then(({ prefs: p }) => {
        if (!vivo) return;
        const s = sanearPreferencias(p);
        setPrefs(s);
        guardarLocal(s);
        aplicarPreferencias(s);
        if (s.tema !== 'auto') aplicarTemaPref(s.tema);
      })
      .catch(() => {
        /* sin servidor: valen las locales */
      });
    return () => {
      vivo = false;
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

  // Restablecer vuelve a todo lo de fábrica, pero con la paleta que el usuario marcó como suya
  const restablecer = useCallback(() => {
    const n = { ...PREFERENCIAS_DEFECTO, paleta: prefs.paleta_defecto, paleta_defecto: prefs.paleta_defecto };
    aplicarTemaPref('auto');
    guardar(n);
    aplicarPreferencias(n);
    setPrefs(n);
    toast('ok', 'Preferencias restablecidas');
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
