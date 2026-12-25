import { useLayoutEffect, useRef } from 'react';
import type { IdiomaCert, OpcionesCert, TipoCert } from '@ecovita/shared';
import { Icono, Interruptor } from '@/kit';
import { LISTA_EMITIR, TIPOS } from '../util';
import { listaIdiomas } from '../pdf/otros';
import { ElegirIdioma } from './ElegirIdioma';
import type { FormCert } from './estado';
import { encabezado, pie } from './texto';

/**
 * Tipo (6, bloqueado al editar) e idioma con su bandera en una sola sección; editor de 3 zonas (azul auto · dorada
 * editable · gris auto) y las opciones del PDF y del envío como interruptores del kit, en dos columnas.
 */
type Poner = (c: Partial<FormCert>) => void;
interface Props { f: FormCert; poner: Poner; op: OpcionesCert; edicion: boolean; cambiarTipo: (t: TipoCert) => void; cambiarIdioma: (i: IdiomaCert) => void; restaurar: () => void }

export function TipoIdioma({ f, edicion, cambiarTipo, cambiarIdioma }: Pick<Props, 'f' | 'edicion' | 'cambiarTipo' | 'cambiarIdioma'>) {
  return (
    <div className="sw3-section">
      <div className="sw3-legend"><Icono n="clipboard-list" /> Tipo e idioma</div>
      <div className="sw3-tipos-grid" role="radiogroup" aria-label="Tipo de certificado">
        {LISTA_EMITIR.map((k) => (
          <button type="button" key={k} role="radio" aria-checked={f.tipo === k} disabled={edicion && f.tipo !== k} style={{ ['--k' as string]: TIPOS[k].color }}
            className={`cert-tipo-label${f.tipo === k ? ' is-on' : ''}${edicion ? ' is-fijo' : ''}`} onClick={() => !edicion && cambiarTipo(k)}>
            <span className="cert-tipo-emoji"><Icono n={TIPOS[k].ico} /></span>{TIPOS[k].corto}
          </button>))}
      </div>
      <div className="sw3-idioma"><span className="sw3-sublbl"><Icono n="languages" /> Idioma</span>
        <ElegirIdioma valor={f.idioma} idiomas={listaIdiomas()} onCambiar={cambiarIdioma} etiqueta="Idioma del certificado" /></div>
    </div>
  );
}

export function Editor({ f, poner, op, edicion, restaurar }: Omit<Props, 'cambiarTipo' | 'cambiarIdioma'>) {
  const ta = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => { const t = ta.current; if (t) { t.style.height = 'auto'; t.style.height = `${Math.max(110, t.scrollHeight)}px`; } }, [f.cuerpo]);
  const listo = f.med || f.pac;
  return (
    <>
      <div className="sw3-editor-wrap">
        <div className="sw3-editor-title"><Icono n="file-text" /> Texto del certificado</div>
        <div className="sw3-zona sw3-zona--azul">
          <div className="sw3-zona-badge sw3-zona-badge--azul"><Icono n="bot" /> Automático · encabezado del médico y del paciente</div>
          <div className="sw3-zona-ro" dangerouslySetInnerHTML={{ __html: listo ? encabezado(f.med, f.pac, f.tipo, f.idioma) : 'Elige el médico y el paciente para armar el encabezado…' }} />
        </div>
        <div className="sw3-zona sw3-zona--dorado">
          <div className="sw3-zona-badge sw3-zona-badge--dorado"><Icono n="pencil" /> Editable · cuerpo del certificado
            <button type="button" className="sw3-restaurar" onClick={restaurar} title="Volver a la plantilla del tipo e idioma"><Icono n="rotate-ccw" /> Restaurar</button></div>
          <textarea ref={ta} className="sw3-cuerpo-ta" value={f.cuerpo} onChange={(e) => poner({ cuerpo: e.target.value })} placeholder="El texto del certificado aparecerá aquí..." aria-label="Cuerpo del certificado" />
        </div>
        <div className="sw3-zona sw3-zona--gris">
          <div className="sw3-zona-badge sw3-zona-badge--gris"><Icono n="zap" /> Automático · fecha de cierre</div>
          <div className="sw3-zona-ro sw3-zona-pie-txt">{pie(f.idioma)}</div>
        </div>
      </div>
      <div className="sw3-section">
        <div className="sw3-legend"><Icono n="sliders-horizontal" /> Opciones del PDF y del envío</div>
        <div className="sw3-ops">
          <Interruptor checked={f.tablaPac} onChange={(e) => poner({ tablaPac: e.target.checked })}
            etiqueta={<span className="sw3-opt"><b>Tabla de datos del paciente</b><small>Los datos ya van en el encabezado</small></span>} />
          {!edicion && <Interruptor checked={f.cofirma} onChange={(e) => poner({ cofirma: e.target.checked })}
            etiqueta={<span className="sw3-opt"><b>Co-firma</b><small>Ej.: evaluador + supervisor</small></span>} />}
          {!edicion && <Interruptor checked={f.autoCorreo} onChange={(e) => poner({ autoCorreo: e.target.checked })}
            etiqueta={<span className="sw3-opt"><b>Enviar por correo al emitir</b><small>Con el PDF adjunto</small></span>} />}
          {!edicion && <Interruptor checked={f.autoWa} onChange={(e) => poner({ autoWa: e.target.checked })}
            etiqueta={<span className="sw3-opt"><b>Enviar por WhatsApp al emitir</b><small>Con el enlace de validación</small></span>} />}
        </div>
        {(f.cofirma && !edicion) || (f.tipo === 'laboral' && !edicion) ? <div className="sw3-grid2 sw3-ops__extra">
          {f.cofirma && !edicion && <div className="sw3-fgroup"><label htmlFor="sw_cofirmante">Médico co-firmante</label>
            <select id="sw_cofirmante" className="ck-select" value={f.cofirmante || ''} onChange={(e) => poner({ cofirmante: Number(e.target.value) || 0 })}>
              <option value="">— Selecciona el médico —</option>{op.medicos.map((m) => <option key={m.id} value={m.id}>{`${m.nombre} ${m.apellido}`}</option>)}
            </select></div>}
          {f.tipo === 'laboral' && !edicion && <div className="sw3-fgroup"><label htmlFor="sw_empresa_id">Empresa / convenio <small className="sw3-opc">(usa su logo en el PDF)</small></label>
            <select id="sw_empresa_id" className="ck-select" value={f.empresa || ''} onChange={(e) => poner({ empresa: Number(e.target.value) || 0 })}>
              <option value="">— Sin empresa (particular) —</option>{op.empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
            </select></div>}
        </div> : null}
      </div>
    </>
  );
}
