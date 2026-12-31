import { useEffect, useState } from 'react';
import { Boton, Icono, Modal, toast, Campo, Apilado, Seleccion, confirmar } from '@/kit';
import { api } from '@/lib/api';
import { PIE_PANEL } from '../clases';

/**
 * Enlace del panel en modo TV (dash-6, decisión 10 de Carlos): de solo lectura y con vencimiento (4 h a 7 días). Muestra
 * el vigente, lo copia o lo quita. Solo «Configurar sistema»; cada cambio queda en la bitácora.
 */
type Enlace = { token: string; vence: string } | null;
const HORAS: [number, string][] = [[4, '4 horas'], [12, '12 horas'], [24, '1 día'], [72, '3 días'], [168, '7 días']];

export function ModalTv({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [e, setE] = useState<Enlace>(null), [horas, setHoras] = useState(12), [ocupado, setOcupado] = useState<'' | 'quitar' | 'crear'>(''), [fallo, setFallo] = useState(false);
  useEffect(() => {
    if (!abierto) return;
    let vivo = true; // una respuesta que llega con la ventana ya cerrada se descarta
    setFallo(false);
    api<{ enlace: Enlace }>('/api/dashboard/tv?enlace=1', { cache: 'no-store' }).then((r) => { if (vivo) setE(r.enlace); }).catch(() => { if (vivo) { setE(null); setFallo(true); } });
    return () => { vivo = false; };
  }, [abierto]);
  const url = e ? `${location.origin}/panel-tv?t=${e.token}` : '';
  // Quitar o cambiar el enlace deja sin panel a las pantallas que lo usan: se confirma antes (M3, FRM-003)
  const pedir = async (cuerpo: object, msg: string, cual: 'quitar' | 'crear', aviso?: { titulo: string; boton: string }) => {
    if (aviso && !(await confirmar({ title: aviso.titulo, text: 'Las pantallas que tienen el enlace de ahora dejan de ver el panel en uno o dos minutos.',
      confirmButtonText: aviso.boton, cancelButtonText: 'Cancelar', confirmButtonColor: 'danger' })).isConfirmed) return;
    setOcupado(cual);
    try { const r = await api<{ token?: string; vence?: string }>('/api/dashboard/tv', { method: 'POST', body: JSON.stringify(cuerpo) });
      setE(r.token && r.vence ? { token: r.token, vence: r.vence } : null); toast('ok', msg);
    } catch { toast('error', 'No se pudo guardar el enlace. Revisa la conexión e inténtalo de nuevo.'); } finally { setOcupado(''); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Panel en modo TV" subtitulo="Para la pantalla de la reunión o de la sala: sin nombres de pacientes ni montos" icono="monitor">
      <Apilado>
        {e ? <>
          <Campo etiqueta="Enlace vigente" type="url" readOnly value={url} onFocus={(x) => x.target.select()} />
          <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground"><Icono n="clock" /> Vence el {new Date(e.vence).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' }).replace(/\.$/, '')}. Ábrelo en la TV; no pide iniciar sesión.</p>
          <div className={PIE_PANEL}>
            <Boton variante="primary" icono="copy" onClick={() => void (navigator.clipboard?.writeText(url) ?? Promise.reject(new Error())).then(() => toast('ok', 'Enlace copiado.'), () => toast('error', 'No se pudo copiar: selecciona el enlace y cópialo a mano.'))}>Copiar enlace</Boton>
            <Boton variante="ghost" icono="external-link" onClick={() => window.open(url, '_blank', 'noopener')}>Abrir enlace</Boton>
            <Boton variante="ghost" icono="trash-2" ocupado={ocupado === 'quitar'} disabled={!!ocupado}
              onClick={() => void pedir({ quitar: true }, 'Enlace quitado: las pantallas que lo tenían dejan de verlo en uno o dos minutos.', 'quitar', { titulo: '¿Quitar el enlace?', boton: 'Quitar enlace' })}>Quitar enlace</Boton>
          </div>
        </> : <p className="m-0 text-sm text-muted-foreground">{fallo ? 'No se pudo leer el enlace. Cierra y vuelve a abrir esta ventana.' : 'No hay un enlace vigente.'}</p>}
        <Seleccion etiqueta={e ? 'Cambiar por uno nuevo que venza en' : 'Crear un enlace que venza en'} valor={String(horas)}
          onCambiar={(v) => setHoras(Number(v))} opciones={HORAS.map(([h, t]) => ({ valor: String(h), etiqueta: t }))} />
        <Boton variante={e ? 'ghost' : 'primary'} icono="link" ocupado={ocupado === 'crear'} disabled={!!ocupado}
          onClick={() => void pedir({ horas }, 'Enlace listo.', 'crear', e ? { titulo: '¿Cambiar el enlace?', boton: 'Cambiar enlace' } : undefined)}>{e ? 'Cambiar enlace' : 'Crear enlace'}</Boton>
        {e && <small className="text-xs text-muted-foreground">El enlace de ahora deja de servir al cambiarlo.</small>}
      </Apilado>
    </Modal>
  );
}
