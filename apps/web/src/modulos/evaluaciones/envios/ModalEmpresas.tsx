import { useEffect, useState } from 'react';
import { rellenarVars, type PreviaEmpresasEval } from '@ecovita/shared';
import { Boton, Campo, Cargando, Icono, Interruptor, Modal, Seleccion, Vacio, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Casilla } from '@/components/ecognia/Chips';
import { Insignia } from '@/components/ecognia/Insignias';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { APOYO } from '../clases';
import { correosOk } from '../util';
import { enviarEmpresa, previaEmpresas, type OrigenLote } from './api';

/**
 * Enviar a empresas: las evaluaciones firmadas de la selección o del filtro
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
  const malo = (g: { empresa_id: number }) => { const e = est[g.empresa_id]; return !!e?.on && !correosOk(e.para, 10); };
  const marcadas = d?.grupos.filter((g) => est[g.empresa_id]?.on && est[g.empresa_id]?.res !== 'ok' && g.evaluaciones.some((e) => docDe(e.doc))) ?? [];
  return (
    <Modal abierto onCerrar={() => !avance && cerrar()} titulo="Enviar a empresas" icono="building-2" tamano="lg" subtitulo="Las evaluaciones firmadas, agrupadas por empresa"
      pie={<><Boton variante="ghost" disabled={!!avance} onClick={cerrar}>Cerrar</Boton>
        <Boton variante="primary" icono="send" ocupado={!!avance} disabled={!marcadas.length || marcadas.some(malo)} onClick={() => void enviar()}>Enviar a {marcadas.length} empresa(s)</Boton></>}>
      {error ? <Vacio icono="triangle-alert" error titulo="No se pudo preparar el envío" detalle={error} /> : !d ? <Cargando /> : !d.grupos.length ?
        <Vacio icono="building-2" titulo="No hay evaluaciones firmadas con empresa" detalle={`${d.sin_empresa} sin empresa · ${d.no_finalizadas} sin firmar.`} /> : (
        <div className="flex flex-col gap-6">
          {(d.sin_empresa > 0 || d.no_finalizadas > 0) && <Aviso tono="info">Fuera del envío: {d.sin_empresa} sin empresa asignada y {d.no_finalizadas} sin firmar.</Aviso>}
          <div className="grid gap-2"><Seleccion etiqueta="Plantilla" valor={String(pl)} onCambiar={(v) => setPl(Number(v))} opciones={d.plantillas.map((x) => ({ valor: String(x.id), etiqueta: x.nombre }))} />
          {plantilla && <div className="grid min-w-0 gap-2 rounded-lg bg-muted p-4 text-sm"><b className="font-semibold break-words">{rellenarVars(plantilla.asunto, vars0)}</b>
            <p className="m-0 max-h-36 overflow-auto break-words whitespace-pre-line" tabIndex={0} role="group" aria-label="Mensaje del correo">{rellenarVars(plantilla.cuerpo, vars0)}</p>
            <small className="text-xs text-muted-foreground">Vista previa con los datos de {d.grupos[0]!.nombre}; cada empresa recibe los suyos.</small></div>}</div>
          <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0">
            {d.grupos.map((g) => { const e = est[g.empresa_id] ?? { para: '', on: false }, van = g.evaluaciones.filter((x) => docDe(x.doc)), nada = !van.length, quieto = !!avance || e.res === 'ok';
              const poner = (c: Partial<Estado[number]>) => setEst((a) => ({ ...a, [g.empresa_id]: { ...e, ...c } }));
              return (
                <li key={g.empresa_id} className={cn('grid min-w-0 grid-cols-1 gap-4 rounded-lg border border-border bg-card p-4', nada && 'border-dashed', e.res === 'ok' && 'border-ok/50', e.res === 'error' && 'border-destructive/50')}>
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                    <Casilla className="pointer-coarse:items-center pointer-coarse:[&_label]:min-h-12" etiqueta={g.nombre} checked={e.on && !nada} disabled={quieto || nada} onCheckedChange={(x) => poner({ on: x === true })} />
                    <span className="flex flex-wrap gap-2">
                      <Insignia tono="info">{van.length} de {g.evaluaciones.length}</Insignia>
                      {nada && <Insignia tono="aviso">Nada autorizado</Insignia>}
                      {e.res === 'ok' && <Insignia tono="ok" icono="check">Enviado</Insignia>}
                    </span>
                  </div>
                  <Campo etiqueta="Correos" ayuda="Varios separados por coma." value={e.para} placeholder="correo@empresa.com" aria-label={`Correos de ${g.nombre}`} disabled={quieto}
                    error={e.res === 'error' ? e.msg : e.para.trim() && malo(g) ? 'Revisa los correos: hay uno que no es válido (máximo 10).' : undefined} onChange={(x) => poner({ para: x.target.value, on: !!x.target.value.trim() })} />
                  {g.email_rrhh && !e.para.includes(g.email_rrhh) && <Boton variante="ghost" tamano="sm" icono="plus" className="h-auto min-h-8 max-w-full justify-self-start break-all whitespace-normal" disabled={quieto}
                    onClick={() => poner({ para: [e.para, g.email_rrhh].filter(Boolean).join(', '), on: true })}>Agregar Recursos Humanos ({g.email_rrhh})</Boton>}
                  <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0">{g.evaluaciones.map((x) => { const doc = docDe(x.doc);
                    return <li key={x.id} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm"><span className="min-w-0 break-words">{x.paciente} <small className="text-xs text-muted-foreground tabular-nums">{x.codigo}</small></span>
                      {doc ? <span className="inline-flex items-center gap-1 text-xs font-medium [&_svg]:size-3.5"><Icono n={DOC[doc][0]} /> {DOC[doc][1]}</span>
                        : <span className="inline-flex items-center gap-1 text-xs text-muted-foreground [&_svg]:size-3.5"><Icono n="ban" /> {x.motivo}</span>}</li>; })}</ul>
                </li>);
            })}
          </ul>
          <div className="grid gap-2 pointer-coarse:gap-6">
            <Interruptor etiqueta="Incluir también las que no tienen autorización (confirmo que está autorizado)" checked={confirmo} onChange={(x) => setConfirmo(x.target.checked)} />
            <Interruptor etiqueta={`Copia a la clínica${d.admin_email ? ` (${d.admin_email})` : ''}`} checked={copia} disabled={!d.admin_email} onChange={(x) => setCopia(x.target.checked)} />
            <Interruptor etiqueta="Guardar el correo en la empresa si no tenía" checked={guardar} onChange={(x) => setGuardar(x.target.checked)} />
          </div>
          {avance && <p className="m-0 flex items-center gap-2 text-sm font-medium" role="status"><Spinner aria-hidden="true" /> {avance.emp}{avance.actual ? ` · ${avance.actual}` : ''}…</p>}
          <p className={APOYO}><Icono n="shield-check" /><span>A cada empresa va lo que cada paciente autorizó: el expediente si autorizó los estudios, el certificado de aptitud (sin datos clínicos) si solo autorizó la aptitud. Máximo {d.max_mb} MB por correo.</span></p>
        </div>)}
    </Modal>
  );
}
