import { useLayoutEffect, useRef } from 'react';
import type { IdiomaCert, OpcionesCert, TipoCert } from '@ecovita/shared';
import { Icono } from '@/kit';
import { LISTA_TIPOS, TIPOS } from '../util';
import type { FormCert } from './estado';
import { encabezado, pie } from './texto';

/** Tipo (6, bloqueado al editar), idioma 🇩🇴/🇬🇧, editor de 3 zonas (azul auto · dorada editable · gris auto) y opciones. */
type Poner = (c: Partial<FormCert>) => void;
interface Props { f: FormCert; poner: Poner; op: OpcionesCert; edicion: boolean; cambiarTipo: (t: TipoCert) => void; cambiarIdioma: (i: IdiomaCert) => void; restaurar: () => void }

export function Editor({ f, poner, op, edicion, cambiarTipo, cambiarIdioma, restaurar }: Props) {
  const ta = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => { const t = ta.current; if (t) { t.style.height = 'auto'; t.style.height = `${Math.max(130, t.scrollHeight)}px`; } }, [f.cuerpo]);
  const listo = f.med || f.pac;
  return (
    <>
      <div className="sw3-section">
        <div className="sw3-legend"><Icono n="clipboard-list" /> Tipo de Certificado</div>
        <div className="sw3-tipos-grid" role="radiogroup" aria-label="Tipo de certificado">
          {LISTA_TIPOS.map((k) => (
            <button type="button" key={k} role="radio" aria-checked={f.tipo === k} disabled={edicion && f.tipo !== k}
              className={`cert-tipo-label${f.tipo === k ? ' is-on' : ''}${edicion ? ' is-fijo' : ''}`} onClick={() => !edicion && cambiarTipo(k)}>
              <span className="cert-tipo-emoji"><Icono n={TIPOS[k].ico} /></span>{TIPOS[k].corto}
            </button>))}
        </div>
      </div>
      <div className="sw3-section">
        <div className="sw3-legend"><Icono n="globe" /> Idioma del certificado</div>
        <div className="sw3-centro"><span className="sw3-switch" role="radiogroup" aria-label="Idioma">
          {(['es', 'en'] as const).map((i) => <button type="button" key={i} role="radio" aria-checked={f.idioma === i} className={f.idioma === i ? 'is-on' : ''}
            onClick={() => cambiarIdioma(i)}>{i === 'es' ? '🇩🇴 Español' : '🇬🇧 English'}</button>)}
        </span></div>
      </div>
      <div className="sw3-editor-wrap">
        <div className="sw3-editor-title"><Icono n="file-text" /> Texto del Certificado</div>
        <div className="sw3-zona sw3-zona--azul">
          <div className="sw3-zona-badge sw3-zona-badge--azul"><Icono n="bot" /> AUTO · Encabezado médico + paciente (no editable)</div>
          <div className="sw3-zona-ro" dangerouslySetInnerHTML={{ __html: listo ? encabezado(f.med, f.pac, f.tipo, f.idioma) : 'Selecciona médico y paciente para generar el encabezado...' }} />
        </div>
        <div className="sw3-zona sw3-zona--dorado">
          <div className="sw3-zona-badge sw3-zona-badge--dorado"><Icono n="pencil" /> EDITABLE · Cuerpo del certificado
            <button type="button" className="sw3-restaurar" onClick={restaurar} title="Restaurar plantilla original">↺ Restaurar</button></div>
          <textarea ref={ta} className="sw3-cuerpo-ta" value={f.cuerpo} onChange={(e) => poner({ cuerpo: e.target.value })} placeholder="El texto del certificado aparecerá aquí..." aria-label="Cuerpo del certificado" />
        </div>
        <div className="sw3-zona sw3-zona--gris">
          <div className="sw3-zona-badge sw3-zona-badge--gris"><Icono n="zap" /> AUTO · Fecha de cierre (no editable)</div>
          <div className="sw3-zona-ro sw3-zona-pie-txt">{pie(f.idioma)}</div>
        </div>
      </div>
      <div className="sw3-op sw3-op--cielo">
        <label><input type="checkbox" checked={f.tablaPac} onChange={(e) => poner({ tablaPac: e.target.checked })} /><Icono n="clipboard-list" /> Incluir tabla de datos del paciente en el PDF</label>
        <small>(los datos ya aparecen en el encabezado del texto)</small>
      </div>
      {f.tipo === 'laboral' && !edicion && <div className="sw3-op sw3-op--lila sw3-op--col">
        <label htmlFor="sw_empresa_id"><Icono n="building-2" /> Empresa/convenio (opcional — usa su logo en el PDF)</label>
        <select id="sw_empresa_id" className="ck-select" value={f.empresa || ''} onChange={(e) => poner({ empresa: Number(e.target.value) || 0 })}>
          <option value="">— Sin empresa (certificado particular) —</option>{op.empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
        </select>
      </div>}
      {!edicion && <div className="sw3-op sw3-op--azul sw3-op--col">
        <label><input type="checkbox" checked={f.cofirma} onChange={(e) => poner({ cofirma: e.target.checked })} /><Icono n="signature" /> Requiere co-firma (ej. evaluador + supervisor)</label>
        {f.cofirma && <select className="ck-select" value={f.cofirmante || ''} onChange={(e) => poner({ cofirmante: Number(e.target.value) || 0 })} aria-label="Médico co-firmante">
          <option value="">— Selecciona el médico co-firmante —</option>{op.medicos.map((m) => <option key={m.id} value={m.id}>{`${m.nombre} ${m.apellido}`}</option>)}
        </select>}
      </div>}
      {!edicion && <div className="sw3-op sw3-op--verde">
        <label><input type="checkbox" checked={f.autoCorreo} onChange={(e) => poner({ autoCorreo: e.target.checked })} /><Icono n="mail" /> Enviar por correo al emitir</label>
        <label><input type="checkbox" checked={f.autoWa} onChange={(e) => poner({ autoWa: e.target.checked })} /><Icono n="smartphone" /> Enviar por WhatsApp al emitir</label>
      </div>}
    </>
  );
}
