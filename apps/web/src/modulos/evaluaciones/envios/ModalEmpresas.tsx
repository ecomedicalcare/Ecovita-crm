import { useEffect, useState } from 'react';
import { rellenarVars, type PreviaEmpresasEval } from '@ecovita/shared';
import { Boton, Icono, Interruptor, Modal, Vacio, toast } from '@/kit';
import { enviarEmpresa, previaEmpresas, type OrigenLote } from './api';

/**
 * Enviar a empresas (empresa-correo-actions.php › masivo del CRM): las evaluaciones firmadas de la selección o del filtro
 * agrupadas por empresa, cada una con sus correos (el de la empresa y el de Recursos Humanos para marcar), la plantilla
 * con sus variables y, por paciente, lo que va según su autorización. Se envía una empresa a la vez con su avance.
 */
type Estado = Record<number, { para: string; on: boolean; res?: 'ok' | 'error'; msg?: string }>;
const DOC = { expediente: ['file-text', 'Expediente'], aptitud: ['badge-check', 'Certificado de aptitud'] } as const;

export function ModalEmpresas({ origen, cerrar }: { origen: OrigenLote; cerrar: () => void }) {
  const [d, setD] = useState<PreviaEmpresasEval | null>(null);
  const [error, setError] = useState('');
  const [est, setEst] = useState<Estado>({});
  const [pl, setPl] = useState(0);
  const [confirmo, setConfirmo] = useState(false);
  const [copia, setCopia] = useState(false);
  const [guardar, setGuardar] = useState(true);
  const [avance, setAvance] = useState<{ emp: string; actual: string } | null>(null);
  useEffect(() => {
    previaEmpresas(origen).then((r) => {
      setD(r); setPl(r.plantillas.find((x) => x.predeterminada)?.id ?? r.plantillas[0]?.id ?? 0);
      setEst(Object.fromEntries(r.grupos.map((g) => [g.empresa_id, { para: g.email || g.email_rrhh, on: !!(g.email || g.email_rrhh) }])));
    }).catch((e: Error) => setError(e.message));
  }, [origen]);
  const plantilla = d?.plantillas.find((x) => x.id === pl);
  const docDe = (doc: 'expediente' | 'aptitud' | null) => doc ?? (confirmo ? 'expediente' : null);
  // La vista previa cuenta lo que de verdad va (como el correo que sale), no todas las de la empresa
  const primero = d?.grupos[0], van0 = String(primero?.evaluaciones.filter((x) => docDe(x.doc)).length ?? 0);
  const vars0 = { ...primero?.vars, total_evaluaciones: van0, total_evaluados: van0 };
  const enviar = async () => {
    if (!d) return;
    let bien = 0;
    for (const g of d.grupos) {
      const e = est[g.empresa_id];
      if (!e?.on || e.res === 'ok' || !g.evaluaciones.some((x) => docDe(x.doc))) continue; // nada autorizado: no se intenta
      setAvance({ emp: g.nombre, actual: '' });
      try {
        await enviarEmpresa(g, e.para, pl, { confirmo, copia, guardar, f: 'f' in origen ? origen.f : {} }, (actual) => setAvance({ emp: g.nombre, actual }));
        bien++; setEst((a) => ({ ...a, [g.empresa_id]: { ...a[g.empresa_id]!, res: 'ok', msg: 'Enviado' } }));
      } catch (x) { setEst((a) => ({ ...a, [g.empresa_id]: { ...a[g.empresa_id]!, res: 'error', msg: (x as Error).message } })); }
    }
    setAvance(null);
    toast(bien ? 'ok' : 'warn', bien ? `Enviado a ${bien} empresa(s).` : 'No se envió a ninguna empresa.');
  };
  const marcadas = d?.grupos.filter((g) => est[g.empresa_id]?.on && est[g.empresa_id]?.res !== 'ok' && g.evaluaciones.some((e) => docDe(e.doc))) ?? [];
  return (
    <Modal abierto onCerrar={() => !avance && cerrar()} titulo="Enviar a empresas" icono="building-2" tamano="lg" subtitulo="Las evaluaciones firmadas, agrupadas por empresa"
      pie={<div className="ck-modal__foot-r"><Boton variante="ghost" disabled={!!avance} onClick={cerrar}>Cerrar</Boton>
        <Boton variante="primary" icono="send" ocupado={!!avance} disabled={!marcadas.length} onClick={() => void enviar()}>Enviar a {marcadas.length} empresa(s)</Boton></div>}>
      {error ? <Vacio icono="triangle-alert" error titulo="No se pudo preparar el envío" detalle={error} /> : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : !d.grupos.length ?
        <Vacio icono="building-2" titulo="No hay evaluaciones firmadas con empresa" detalle={`${d.sin_empresa} sin empresa · ${d.no_finalizadas} sin firmar.`} /> : (
        <div className="ev-emp ck-apilado">
          {(d.sin_empresa > 0 || d.no_finalizadas > 0) && <p className="ck-hint"><Icono n="info" /> Fuera del envío: {d.sin_empresa} sin empresa asignada y {d.no_finalizadas} sin firmar.</p>}
          <label className="ck-field"><span className="ck-label">Plantilla</span>
            <select className="ck-select" value={pl} onChange={(e) => setPl(Number(e.target.value))}>{d.plantillas.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label>
          {plantilla && <div className="ev-emp__prev"><b>{rellenarVars(plantilla.asunto, vars0)}</b><p>{rellenarVars(plantilla.cuerpo, vars0)}</p>
            <small className="ck-hint">Vista previa con los datos de {d.grupos[0]!.nombre}; cada empresa recibe los suyos.</small></div>}
          <ul className="ev-emp__l">
            {d.grupos.map((g) => { const e = est[g.empresa_id] ?? { para: '', on: false }, van = g.evaluaciones.filter((x) => docDe(x.doc)), nada = !van.length;
              return (
                <li key={g.empresa_id} className={`ev-emp__g${e.res ? ` is-${e.res}` : ''}${nada ? ' is-nada' : ''}`}>
                  <div className="ev-emp__cab">
                    <label className="ev-emp__chk"><input type="checkbox" checked={e.on && !nada} disabled={!!avance || e.res === 'ok' || nada} onChange={(x) => setEst((a) => ({ ...a, [g.empresa_id]: { ...e, on: x.target.checked } }))} />
                      <b>{g.nombre}</b></label>
                    <span className="ck-tag ck-tag--info">{van.length} de {g.evaluaciones.length}</span>
                    {nada && <span className="ck-tag ck-tag--warn">Nada autorizado para enviar</span>}
                    {e.res && <span className={`ck-tag ck-tag--${e.res === 'ok' ? 'ok' : 'danger'}`}>{e.msg}</span>}
                  </div>
                  <input className="ck-input" value={e.para} placeholder="correo@empresa.com (varios separados por coma)" aria-label={`Correos de ${g.nombre}`} disabled={!!avance || e.res === 'ok'}
                    onChange={(x) => setEst((a) => ({ ...a, [g.empresa_id]: { ...e, para: x.target.value, on: !!x.target.value.trim() } }))} />
                  {g.email_rrhh && !e.para.includes(g.email_rrhh) && <button type="button" className="ev-emp__rrhh" onClick={() => setEst((a) => ({ ...a, [g.empresa_id]: { ...e, para: [e.para, g.email_rrhh].filter(Boolean).join(', '), on: true } }))}>
                    <Icono n="plus" /> Agregar Recursos Humanos ({g.email_rrhh})</button>}
                  <ul className="ev-emp__ev">{g.evaluaciones.map((x) => { const doc = docDe(x.doc);
                    return <li key={x.id} className={doc ? '' : 'is-fuera'}><span>{x.paciente} <small>{x.codigo}</small></span>
                      {doc ? <span className="ev-emp__doc"><Icono n={DOC[doc][0]} /> {DOC[doc][1]}</span> : <span className="ev-emp__doc is-no" title={x.motivo}><Icono n="ban" /> {x.motivo}</span>}</li>; })}</ul>
                </li>);
            })}
          </ul>
          <div className="ev-emp__opc">
            <Interruptor etiqueta="Incluir también las que no tienen autorización (confirmo que está autorizado)" checked={confirmo} onChange={(x) => setConfirmo(x.target.checked)} />
            <Interruptor etiqueta={`Copia a la clínica${d.admin_email ? ` (${d.admin_email})` : ''}`} checked={copia} disabled={!d.admin_email} onChange={(x) => setCopia(x.target.checked)} />
            <Interruptor etiqueta="Guardar el correo en la empresa si no tenía" checked={guardar} onChange={(x) => setGuardar(x.target.checked)} />
          </div>
          {avance && <p className="ev-emp__av" role="status"><Icono n="loader" /> {avance.emp}{avance.actual ? ` · ${avance.actual}` : ''}…</p>}
          <p className="ck-hint"><Icono n="shield-check" /> A cada empresa va lo que cada paciente autorizó: el expediente si autorizó los estudios, el certificado de aptitud (sin datos clínicos) si solo autorizó la aptitud. Máximo {d.max_mb} MB por correo.</p>
        </div>)}
    </Modal>
  );
}
