import { useRef, useState } from 'react';
import { Boton, Icono, nf, toast } from '@/kit';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { Tarjeta } from '../empresa/piezas';
import { AYUDA } from '../clases';

/**
 * Padrón de RNC de la DGII (fin-5a): cuántos contribuyentes hay, la última actualización y cómo renovarlo. Se baja
 * del portal de la DGII (también lo hace la tarea semanal del servidor) o se sube el DGII_RNC.zip / .TXT a mano.
 * Con él, Contactos y Ventas completan la razón social y avisan si un RNC está suspendido o dado de baja.
 */
interface Estado { filas: number; ultima: { fecha: string; origen: string; filas: number; ok: boolean; detalle: string } | null; url: string }
const CLAVE = '/api/padron/estado';

export function Padron() {
  const { datos: d, recargar } = useConsulta(CLAVE, () => api<Estado>(CLAVE, { cache: 'no-store' }), { mantener: true });
  const [oc, setOc] = useState<'' | 'bajar' | 'subir'>(''), archivo = useRef<HTMLInputElement>(null);
  const correr = async (tipo: 'bajar' | 'subir', f?: File) => {
    setOc(tipo);
    try {
      const r = tipo === 'bajar' ? await api<{ mensaje: string }>('/api/padron/descargar', { method: 'POST' })
        : await api<{ mensaje: string }>('/api/padron/subir', { method: 'POST', body: f, headers: { 'Content-Type': 'application/octet-stream' } });
      toast('ok', r.mensaje);
    } catch (e) { toast('error', (e as Error).message); } finally { setOc(''); recargar(); }
  };
  const u = d?.ultima;
  return (
    <Tarjeta id="cfgPadron" icono="database" tinte="teal" titulo="Padrón de RNC (DGII)" desc="Copia local del registro de contribuyentes: busca RNC y cédulas al instante y completa la razón social"
      extra={<div className="flex flex-wrap gap-2">
        <Boton variante="primary" icono="download" ocupado={oc === 'bajar'} disabled={!!oc} onClick={() => void correr('bajar')}>Actualizar desde la DGII</Boton>
        <Boton variante="ghost" icono="upload" ocupado={oc === 'subir'} disabled={!!oc} onClick={() => archivo.current?.click()}>Subir archivo</Boton>
        <input ref={archivo} type="file" accept=".zip,.txt,.csv" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void correr('subir', f); }} /></div>}>
      <div className="mb-2 grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 [&>div]:grid [&>div]:gap-0.5 [&_small]:text-xs [&_small]:text-muted-foreground [&_b]:text-lg [&_b]:tabular-nums">
        <div><small>Contribuyentes</small><b>{d ? nf(d.filas) : '—'}</b></div>
        <div><small>Última actualización</small><b>{u ? new Date(u.fecha).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' }) : 'Nunca'}</b>
          {u && <span className={u.ok ? 'text-xs text-muted-foreground' : 'text-xs text-destructive-texto'}>{u.ok ? `${u.origen === 'descarga' ? 'Bajado de la DGII' : 'Archivo subido'} · ${nf(u.filas)} · ${u.detalle}` : `Falló: ${u.detalle}`}</span>}</div>
      </div>
      {oc && <p className={AYUDA}><Icono n="loader" /> Importando… puede tardar uno o dos minutos (son cientos de miles de contribuyentes).</p>}
      <p className={AYUDA}>Si el servidor no llega a la DGII, descarga el archivo en <b>dgii.gov.do › Herramientas › Consultas › RNC</b> («DGII_RNC.zip») y súbelo aquí. El servidor lo renueva solo cada semana.</p>
    </Tarjeta>
  );
}
