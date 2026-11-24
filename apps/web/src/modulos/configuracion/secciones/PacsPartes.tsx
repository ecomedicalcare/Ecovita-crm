import { useEffect, useRef, useState } from 'react';
import { Alternar, Boton, Icono, Interruptor, confirmar, nf, toast } from '@/kit';
import { api } from '@/lib/api';
import { Fila, Tarjeta } from '../empresa/piezas';
import { anios } from './Pacs';
import type { Seccion } from './useSeccion';

/** Correo al paciente y Retención de la pestaña PACS (cfg-px del CRM, RONDA 34). */
const VARS = ['nombre', 'apellido', 'numero_estudio', 'tipo_estudio', 'modalidad', 'centro'] as const;
const EJ = (centro: string): Record<string, string> => ({ nombre: 'Ana', apellido: 'Ejemplo', numero_estudio: 'PACS-2026-000124', tipo_estudio: 'Sonografía abdominal', modalidad: 'ECO', centro });
const llenar = (t: string, d: Record<string, string>) => t.replace(/\{(\w+)\}/g, (m, k: string) => d[k] ?? m);

export function PacsCorreo({ s }: { s: Seccion }) {
  const ult = useRef<{ k: string; el: HTMLInputElement | HTMLTextAreaElement } | null>(null), ej = EJ((s.d!.extra.centro as string) || 'ECOMEDICC');
  const foco = (k: string) => (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => { ult.current = { k, el: e.currentTarget }; };
  const insertar = (v: string) => {
    const u = ult.current ?? { k: 'pacs_informe_email_template', el: document.getElementById('cfgPxMsg') as HTMLTextAreaElement };
    const t = s.b<string>(u.k), a = u.el?.selectionStart ?? t.length, z = u.el?.selectionEnd ?? t.length;
    s.poner(u.k, t.slice(0, a) + `{${v}}` + t.slice(z));
    requestAnimationFrame(() => { u.el?.focus(); u.el?.setSelectionRange(a + v.length + 2, a + v.length + 2); });
  };
  return (
    <Tarjeta id="cfgPxCorreo" icono="mail" tinte="teal" titulo="Correo al paciente" desc="Lo que recibe el paciente al enviarle su informe (botón «Enviar» o aviso al firmar)">
      <div className="cfg-split">
        <div className="ck-apilado">
          <label className="ck-field"><span className="ck-lbl">Asunto</span><input id="cfgPxAsunto" className="ck-input" maxLength={200} value={s.b<string>('pacs_informe_email_subject')} onFocus={foco('pacs_informe_email_subject')} onChange={(e) => s.poner('pacs_informe_email_subject', e.target.value)} /></label>
          <label className="ck-field"><span className="ck-lbl">Mensaje</span><textarea id="cfgPxMsg" className="ck-textarea" rows={7} maxLength={4000} value={s.b<string>('pacs_informe_email_template')} onFocus={foco('pacs_informe_email_template')} onChange={(e) => s.poner('pacs_informe_email_template', e.target.value)} /></label>
          <div className="cfg-px-vars" aria-label="Insertar variable"><span>Insertar:</span>{VARS.map((v) => <button key={v} type="button" className="ck-chip" onMouseDown={(e) => e.preventDefault()} onClick={() => insertar(v)}>{`{${v}}`}</button>)}</div>
          <Fila titulo={<><Icono n="paperclip" /> Adjuntar el collage de imágenes</>} desc="Si el estudio tiene un collage guardado, va también como PDF junto al informe">
            <Interruptor checked={s.b<boolean>('pacs_adjuntar_collage_default')} onChange={(e) => s.poner('pacs_adjuntar_collage_default', e.target.checked)} aria-label="Adjuntar el collage" /></Fila>
        </div>
        <aside className="cfg-px-mail" aria-label="Vista previa del correo">
          <div className="cfg-px-mail__bar"><i /><i /><i /><span>Vista previa · datos de ejemplo</span></div>
          <div className="cfg-px-mail__head"><small>Asunto</small><b>{llenar(s.b<string>('pacs_informe_email_subject'), ej)}</b></div>
          <p className="cfg-px-mail__body">{llenar(s.b<string>('pacs_informe_email_template'), ej)}</p>
          <div className="cfg-px-mail__adj"><span><Icono n="file-text" /> Informe.pdf</span>{s.b<boolean>('pacs_adjuntar_collage_default') && <span><Icono n="image" /> Collage.pdf</span>}</div>
        </aside>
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
  const max = Math.max(1, ...(prev?.anios.map((a) => a.n) ?? [1])), chk = (k: string, t: string, d: string) => (
    <label className="cfg-px-check"><input type="checkbox" checked={s.b<boolean>(k)} onChange={(e) => s.poner(k, e.target.checked)} /><span><b>{t}</b><small>{d}</small></span></label>);
  return (
    <Tarjeta id="cfgPxRet" icono="archive" tinte="amber" titulo="Retención de estudios e informes" className={on ? 'cfg-px-ret is-on' : 'cfg-px-ret'}
      desc="Envía a la Papelera PACS, solos, los estudios con informe viejo. Se pueden restaurar"
      extra={<span title={puede ? 'Activar la retención automática' : 'Necesitas el permiso de eliminar estudios PACS'}><Interruptor checked={on} disabled={!puede && !on} onChange={(e) => s.poner('pacs_purga_activa', e.target.checked)} aria-label="Retención automática" /></span>}>
      <div className="cfg-split">
        <div className="ck-apilado">
          <span className="ck-lbl">Enviar a la papelera los estudios con más de</span>
          <div className="cfg-px-edad">
            <input type="range" min={12} max={240} step={12} value={meses - (meses % 12) || 12} onChange={(e) => s.poner('pacs_purga_meses', Number(e.target.value))} aria-label="Antigüedad" />
            <div className="cfg-px-edad__marcas" aria-hidden="true"><span>1 año</span><span>5 años</span><span>10 años</span><span>20</span></div>
            <div className="cfg-px-edad__v"><b>{anios(meses)}</b><span><input type="number" className="ck-input" min={12} max={240} value={meses} aria-label="Meses"
              onChange={(e) => s.poner('pacs_purga_meses', Math.max(12, Math.min(240, Math.round(Number(e.target.value)) || 12)))} /> meses</span></div>
          </div>
          <span className="ck-lbl">Contar desde</span>
          <Alternar etiqueta="Desde qué fecha se cuenta" valor={s.b<string>('pacs_purga_base')} onCambiar={(v) => s.poner('pacs_purga_base', v)} opciones={[{ valor: 'firma', etiqueta: 'La firma del informe' }, { valor: 'estudio', etiqueta: 'La fecha del estudio' }]} />
          <div className="cfg-px-ret__opts">
            {chk('pacs_purga_cancelados', 'Incluir estudios cancelados', 'con la misma antigüedad')}
            {chk('pacs_purga_sin_informe', 'Incluir estudios que nunca se informaron', 'solicitados o completados y olvidados')}
            {chk('pacs_purga_proteger_ultimo', 'Conservar siempre el estudio más reciente de cada paciente', 'su historia nunca queda vacía')}
          </div>
          <label className="ck-field"><span className="ck-lbl">Máximo por día</span><select className="ck-select cfg-px-lote" value={s.b<number>('pacs_purga_lote')} onChange={(e) => s.poner('pacs_purga_lote', Number(e.target.value))}>
            {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} estudios</option>)}</select></label>
          <small className="cfg-hint">Corre sola una vez al día, cuando alguien abre la lista de PACS. De a poco para no frenar el servidor.</small>
        </div>
        <aside className="cfg-px-prev" aria-live="polite">
          <span className="cfg-px-prev__cab"><Icono n="scan-eye" /> Con estas reglas, hoy entrarían</span>
          <div className="cfg-px-prev__n"><b>{prev ? nf(prev.total) : '…'}</b><span>estudio{prev?.total === 1 ? '' : 's'}{prev ? ` · ${nf(prev.imagenes)} imágenes` : ''}</span></div>
          {prev && <small className="cfg-px-prev__corte">Anteriores al {dmy(prev.corte)}{prev.total ? ` · del ${dmy(prev.desde)} al ${dmy(prev.hasta)}` : ''}</small>}
          {prev && prev.anios.length > 0 && <div className="cfg-px-prev__anios" aria-label="Estudios por año">{prev.anios.map((a) => <span key={a.anio} title={`${a.anio}: ${a.n}`}><i style={{ height: `${Math.max(8, (a.n / max) * 100)}%` }} /><small>{a.anio}</small></span>)}</div>}
          {prev && prev.filas.length > 0 && <ol className="cfg-px-prev__lista">{prev.filas.slice(0, 6).map((f) => <li key={f.id}><span className="ck-code">{f.numero}</span><span>{f.paciente}</span><small>{f.modalidad} · {dmy(f.ref ?? null)}</small></li>)}</ol>}
          <div className="cfg-px-prev__acc">
            <Boton variante="soft" tamano="sm" icono="play" ocupado={ocupado} disabled={!puede || sucio || !prev?.total} title={!puede ? 'Necesitas el permiso de eliminar estudios PACS' : sucio ? 'Guarda primero los cambios' : ''} onClick={() => void correr()}>Ejecutar ahora</Boton>
          </div>
        </aside>
      </div>
      <p className="cfg-px-aviso"><Icono n="triangle-alert" /><span>Antes de activarla, confirma el tiempo que la ley y tu política exigen conservar los estudios e informes. Lo enviado pasa a la <b>Papelera PACS</b> con sus imágenes y se puede restaurar mientras esté allí. Nunca toca estudios urgentes abiertos ni en proceso.</span></p>
    </Tarjeta>
  );
}
