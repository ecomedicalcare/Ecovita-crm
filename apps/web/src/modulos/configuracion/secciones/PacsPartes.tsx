import { useEffect, useState } from 'react';
import { Alternar, Boton, Icono, Interruptor, ListaBarras, confirmar, nf, toast } from '@/kit';
import { api } from '@/lib/api';
import { Fila, Tarjeta } from '../empresa/piezas';
import { anios } from './Pacs';
import type { Seccion } from './useSeccion';
import { EnlaceCorreos } from '@/modulos/plantillas/correos/EnlaceCorreos';

/** Correo al paciente y Retención de la pestaña PACS (cfg-px del CRM, RONDA 34). */
/** doc-5c (C6): el asunto y el mensaje se editan en Plantillas › Correos; aquí queda qué imágenes van (pacs-e1). */
export function PacsCorreo({ s }: { s: Seccion }) {
  return (
    <Tarjeta id="cfgPxCorreo" icono="mail" tinte="teal" titulo="Correo al paciente" desc="Lo que recibe el paciente al enviarle su informe">
      <div className="ck-apilado">
        <EnlaceCorreos correo="pacs_informe" texto="El asunto, el mensaje y el WhatsApp se editan en Plantillas › Correos › PACS, para uno o varios estudios." />
        {/* pacs-e1: lo que el modal «Enviar» marca de entrada; ahí se puede cambiar en cada envío */}
        <Fila titulo={<><Icono n="paperclip" /> Imágenes que acompañan el informe</>} desc="Lo que se marca al abrir «Enviar». En cada envío se puede cambiar y quitar archivos uno por uno.">
          <Alternar etiqueta="Imágenes que acompañan el informe" valor={s.b<string>('pacs_envio_imagenes') || 'collages'} onCambiar={(v) => s.poner('pacs_envio_imagenes', v)}
            opciones={[{ valor: 'collages', etiqueta: 'Collages', icono: 'layout-grid' }, { valor: 'imagenes', etiqueta: 'Todas las imágenes', icono: 'images' }, { valor: 'ninguna', etiqueta: 'Solo el informe', icono: 'file-text' }]} /></Fila>
      </div>
    </Tarjeta>
  );
}

interface Previa { total: number; imagenes: number; desde: string | null; hasta: string | null; corte: string; anios: { anio: number; n: number }[]; filas: Record<string, string>[] }
const PURGA = ['pacs_purga_activa', 'pacs_purga_meses', 'pacs_purga_base', 'pacs_purga_cancelados', 'pacs_purga_sin_informe', 'pacs_purga_proteger_ultimo', 'pacs_purga_lote'];
const dmy = (f: string | null) => (f ? f.slice(0, 10).split('-').reverse().join('/') : '—');

export function PacsRetencion({ s }: { s: Seccion }) {
  const [prev, setPrev] = useState<Previa | null>(null), [ocupado, setOcupado] = useState(false), puede = !!s.d!.extra.puedeEliminar;
  const on = s.b<boolean>('pacs_purga_activa'), meses = s.b<number>('pacs_purga_meses'), sucio = s.cambios.some((k) => PURGA.includes(k));
  const q = PURGA.map((k) => { const v = s.b<unknown>(k); return `${k}=${encodeURIComponent(typeof v === 'boolean' ? (v ? '1' : '0') : String(v))}`; }).join('&');
  useEffect(() => {
    const t = window.setTimeout(() => { void api<Previa>(`/api/pacs/purga_previa?${q}`, { cache: 'no-store' }).then(setPrev).catch(() => setPrev(null)); }, 350);
    return () => window.clearTimeout(t);
  }, [q]);
  const correr = async () => {
    if (!(await confirmar({ title: '¿Enviar un lote a la papelera ahora?', text: `Se envían hasta ${s.b<number>('pacs_purga_lote')} estudios (los más viejos) a la papelera PACS. Se pueden restaurar.`, confirmButtonText: 'Ejecutar ahora' })).isConfirmed) return;
    setOcupado(true);
    try { const r = await api<{ movidos: number; quedan: number }>('/api/pacs/purga_ejecutar', { method: 'POST', body: '{}' }); toast('ok', `${r.movidos} estudio(s) a la papelera · quedan ${r.quedan}`); setPrev(null); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const chk = (k: string, t: string, d: string) => (
    <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-muted p-2"><input type="checkbox" className="mt-1 accent-primary" checked={s.b<boolean>(k)} onChange={(e) => s.poner(k, e.target.checked)} />
      <span className="flex flex-col"><b className="text-sm">{t}</b><small className="text-xs text-muted-foreground">{d}</small></span></label>);
  return (
    <Tarjeta id="cfgPxRet" icono="archive" tinte="amber" titulo="Retención de estudios e informes"
      desc="Envía a la Papelera PACS, solos, los estudios con informe viejo. Se pueden restaurar"
      extra={<span title={puede ? 'Activar la retención automática' : 'Necesitas el permiso de eliminar estudios PACS'}><Interruptor checked={on} disabled={!puede && !on} onChange={(e) => s.poner('pacs_purga_activa', e.target.checked)} aria-label="Retención automática" /></span>}>
      <div className="cfg-split">
        <div className="ck-apilado">
          <span className="ck-lbl">Enviar a la papelera los estudios con más de</span>
          <div className="flex flex-col gap-1">
            <input type="range" className="accent-primary" min={12} max={240} step={12} value={meses - (meses % 12) || 12} onChange={(e) => s.poner('pacs_purga_meses', Number(e.target.value))} aria-label="Antigüedad" />
            <div className="flex justify-between text-2xs text-muted-foreground" aria-hidden="true"><span>1 año</span><span>5 años</span><span>10 años</span><span>20</span></div>
            <div className="flex items-center justify-between gap-2"><b className="text-lg text-primary">{anios(meses)}</b><span className="inline-flex items-center gap-2 text-sm"><input type="number" className="ck-input w-20" min={12} max={240} value={meses} aria-label="Meses"
              onChange={(e) => s.poner('pacs_purga_meses', Math.max(12, Math.min(240, Math.round(Number(e.target.value)) || 12)))} /> meses</span></div>
          </div>
          <span className="ck-lbl">Contar desde</span>
          <Alternar etiqueta="Desde qué fecha se cuenta" valor={s.b<string>('pacs_purga_base')} onCambiar={(v) => s.poner('pacs_purga_base', v)} opciones={[{ valor: 'firma', etiqueta: 'La firma del informe' }, { valor: 'estudio', etiqueta: 'La fecha del estudio' }]} />
          <div className="grid gap-2">
            {chk('pacs_purga_cancelados', 'Incluir estudios cancelados', 'con la misma antigüedad')}
            {chk('pacs_purga_sin_informe', 'Incluir estudios que nunca se informaron', 'solicitados o completados y olvidados')}
            {chk('pacs_purga_proteger_ultimo', 'Conservar siempre el estudio más reciente de cada paciente', 'su historia nunca queda vacía')}
          </div>
          <label className="ck-field"><span className="ck-lbl">Máximo por día</span><select className="ck-select max-w-48" value={s.b<number>('pacs_purga_lote')} onChange={(e) => s.poner('pacs_purga_lote', Number(e.target.value))}>
            {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} estudios</option>)}</select></label>
          <small className="cfg-hint">Corre sola una vez al día, cuando alguien abre la lista de PACS. De a poco para no frenar el servidor.</small>
        </div>
        <aside className="sticky top-20 flex flex-col gap-2 rounded-2xl border border-dashed border-border bg-muted p-4 max-lg:static" aria-live="polite">
          <span className="inline-flex items-center gap-2 text-xs font-bold text-muted-foreground"><Icono n="scan-eye" /> Con estas reglas, hoy entrarían</span>
          <div className="flex items-baseline gap-2"><b className="text-3xl leading-none text-aviso-texto tabular-nums">{prev ? nf(prev.total) : '…'}</b><span className="text-sm text-muted-foreground">estudio{prev?.total === 1 ? '' : 's'}{prev ? ` · ${nf(prev.imagenes)} imágenes` : ''}</span></div>
          {prev && <small className="text-xs text-muted-foreground">Anteriores al {dmy(prev.corte)}{prev.total ? ` · del ${dmy(prev.desde)} al ${dmy(prev.hasta)}` : ''}</small>}
          {prev && prev.anios.length > 0 && <ListaBarras etiqueta="Estudios por año" vacio="" filas={prev.anios.map((a) => ({ clave: a.anio, etiqueta: String(a.anio), n: a.n, texto: nf(a.n) }))} />}
          {prev && prev.filas.length > 0 && <ol className="m-0 grid list-none gap-1 p-0">{prev.filas.slice(0, 6).map((f) => (
            <li key={f.id} className="grid min-w-0 grid-cols-2 gap-x-2 text-xs"><span className="ck-code">{f.numero}</span><span className="truncate">{f.paciente}</span><small className="col-start-2 text-muted-foreground">{f.modalidad} · {dmy(f.ref ?? null)}</small></li>))}</ol>}
          <div>
            <Boton variante="soft" tamano="sm" icono="play" ocupado={ocupado} disabled={!puede || sucio || !prev?.total} title={!puede ? 'Necesitas el permiso de eliminar estudios PACS' : sucio ? 'Guarda primero los cambios' : ''} onClick={() => void correr()}>Ejecutar ahora</Boton>
          </div>
        </aside>
      </div>
      <p className="m-0 flex items-start gap-2 rounded-xl border border-aviso/35 bg-aviso/10 p-4 text-sm text-foreground"><Icono n="triangle-alert" className="mt-0.5 flex-none text-aviso-texto" /><span>Antes de activarla, confirma el tiempo que la ley y tu política exigen conservar los estudios e informes. Lo enviado pasa a la <b>Papelera PACS</b> con sus imágenes y se puede restaurar mientras esté allí. Nunca toca estudios urgentes abiertos ni en proceso.</span></p>
    </Tarjeta>
  );
}
