import { useEffect, useState } from 'react';
import { Boton, Icono, Modal, toast } from '@/kit';
import { api } from '@/lib/api';
import { PIE_PANEL } from '../clases';

/**
 * Enlace del panel en modo TV (dash-6, decisión 10 de Carlos): de solo lectura y con vencimiento (4 h a 7 días). Muestra
 * el vigente, lo copia o lo quita. Solo «Configurar sistema»; cada cambio queda en la bitácora.
 */
type Enlace = { token: string; vence: string } | null;
const HORAS: [number, string][] = [[4, '4 horas'], [12, '12 horas'], [24, '1 día'], [72, '3 días'], [168, '7 días']];

export function ModalTv({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [e, setE] = useState<Enlace>(null), [horas, setHoras] = useState(12), [ocupado, setOcupado] = useState(false), [fallo, setFallo] = useState(false);
  useEffect(() => {
    if (!abierto) return;
    let vivo = true; // una respuesta que llega con la ventana ya cerrada se descarta
    setFallo(false);
    api<{ enlace: Enlace }>('/api/dashboard/tv?enlace=1', { cache: 'no-store' }).then((r) => { if (vivo) setE(r.enlace); }).catch(() => { if (vivo) { setE(null); setFallo(true); } });
    return () => { vivo = false; };
  }, [abierto]);
  const url = e ? `${location.origin}/panel-tv?t=${e.token}` : '';
  const pedir = async (cuerpo: object, msg: string) => {
    setOcupado(true);
    try { const r = await api<{ token?: string; vence?: string }>('/api/dashboard/tv', { method: 'POST', body: JSON.stringify(cuerpo) });
      setE(r.token && r.vence ? { token: r.token, vence: r.vence } : null); toast('ok', msg);
    } catch { toast('error', 'No se pudo guardar el enlace.'); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Panel en modo TV" subtitulo="Para la pantalla de la reunión o de la sala: sin nombres de pacientes ni montos" icono="monitor">
      <div className="ck-apilado">
        {e ? <>
          <label className="ck-field"><span className="ck-label">Enlace vigente</span>
            <input className="ck-input" readOnly value={url} onFocus={(x) => x.target.select()} /></label>
          <p className="ck-sub"><Icono n="clock" /> Vence el {new Date(e.vence).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' })}. Ábrelo en la TV; no pide iniciar sesión.</p>
          <div className={PIE_PANEL}>
            <Boton variante="primary" icono="copy" onClick={() => void (navigator.clipboard?.writeText(url) ?? Promise.reject(new Error())).then(() => toast('ok', 'Enlace copiado.'), () => toast('error', 'No se pudo copiar: selecciona el enlace y cópialo a mano.'))}>Copiar</Boton>
            <Boton variante="ghost" icono="external-link" onClick={() => window.open(url, '_blank', 'noopener')}>Abrir</Boton>
            <Boton variante="ghost" icono="trash-2" disabled={ocupado} onClick={() => void pedir({ quitar: true }, 'Enlace quitado: las pantallas que lo tenían dejan de verlo en uno o dos minutos.')}>Quitar</Boton>
          </div>
        </> : <p className="ck-sub">{fallo ? 'No se pudo leer el enlace. Cierra y vuelve a abrir esta ventana.' : 'No hay un enlace vigente.'}</p>}
        <label className="ck-field"><span className="ck-label">{e ? 'Cambiar por uno nuevo que venza en' : 'Crear un enlace que venza en'}</span>
          <select className="ck-select" value={horas} onChange={(x) => setHoras(Number(x.target.value))}>{HORAS.map(([h, t]) => <option key={h} value={h}>{t}</option>)}</select></label>
        <Boton variante={e ? 'ghost' : 'primary'} icono="link" disabled={ocupado} onClick={() => void pedir({ horas }, 'Enlace listo.')}>{e ? 'Crear uno nuevo (el anterior deja de servir)' : 'Crear enlace'}</Boton>
      </div>
    </Modal>
  );
}
