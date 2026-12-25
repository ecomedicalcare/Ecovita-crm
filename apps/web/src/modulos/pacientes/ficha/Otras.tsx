import { rutaValidar } from '@ecovita/shared';
import { useEffect, useState } from 'react';
import { SelloApostilla } from '../../certificados/SelloApostilla';
import type { DatosFicha } from '@ecovita/shared';
import { Icono, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { enCrm, rutaHistoria } from '../api';
import { pdf as pdfHc } from '../../historia/api';
import { Act, Badge, Btn, Cabecera, GRANDE, Item, TARJETA, TEXTO, Titulo, VacioPv, diasA, fechaLocal, fechaPv, rd } from './piezas';
import { cn } from '@/lib/utils';
import { copiarTexto } from '@/lib/portapapeles';
import { ChipCobro } from '../../ventas/ChipCobro';

/** Pestañas Historia clínica, Certificados y Facturación (pac_render_tab_hc, _certs, _factura). */
type P = { d: DatosFicha; id: number };
const TIPOS: Record<string, [string, string]> = {
  escolar: ['backpack', 'Escolar'], laboral: ['briefcase', 'Laboral'], viaje: ['plane', 'Viaje'], aptitud_fisica: ['activity', 'Aptitud física'],
  buena_salud: ['heart-pulse', 'Buena salud'], reposo: ['bed', 'Reposo'],
};
/** Cifras de Facturación: rótulo pequeño y la cifra grande con números tabulares. */
const DINERO = 'ficha-tarjeta flex flex-col gap-1 border border-border bg-muted px-4 py-3.5 animable:animate-pac-sube';
const DINERO_ROT = 'text-2xs font-extrabold tracking-wider text-muted-foreground uppercase';
const DINERO_CIFRA = 'text-xl font-extrabold tabular-nums';
/** La barra se llena al mostrarse, con el tono de su tarjeta. */
function Barra({ pct }: { pct: number }) {
  const [w, setW] = useState(0);
  useEffect(() => { const t = window.setTimeout(() => setW(pct), 60); return () => window.clearTimeout(t); }, [pct]);
  return <div className="h-1.75 overflow-hidden rounded-full bg-muted-foreground/15"><i className="block h-full rounded-full bg-tono transition-all duration-1000" style={{ width: `${w}%` }} /></div>;
}

export function Hc({ d, id, crear }: P & { crear: boolean }) {
  const p = d.paciente;
  if (!p.hc) {
    const cta = crear ? <Btn to={rutaHistoria(id, true)} ico="clipboard-list" txt="Crear historia clínica" v="primary" /> : undefined;
    return <><Cabecera ico="clipboard-list" titulo="Historia clínica" /><VacioPv ico="clipboard-list" txt="Este paciente no tiene historia clínica creada." cta={cta} /></>;
  }
  const c = d.ultimaConsulta;
  return (
    <>
      <Cabecera ico="clipboard-list" titulo="Historia clínica" sub={`Expediente ${p.hc.expediente ?? ''}`}
        cta={<><Btn to={rutaHistoria(id)} ico="clipboard-list" txt="Ver completa" v="primary" /><Btn ico="file-down" txt="Exportar PDF" onClick={() => void pdfHc(id).catch((e: Error) => toast('error', e.message))} /></>} />
      <div className="grid grid-cols-2 gap-4 max-lg:grid-cols-1">
        <article data-tono="acc" className={TARJETA}>
          <Titulo ico="hash">Expediente</Titulo>
          <div className={GRANDE}>{p.hc.expediente ?? '—'}</div>
          <div className={TEXTO}>Actualizado: {fechaPv(p.hc.actualizada)}</div>
          {c && (
            <>
              <div className="mt-3 mb-1 h-px bg-border" />
              <div className="mt-2 mb-1 text-xs font-extrabold tracking-wider text-muted-foreground uppercase">Última consulta</div>
              <div className={TEXTO}><strong>{fechaPv(c.fecha)}</strong> — {c.motivo ?? ''}</div>
              {c.dx && <Insignia tono="info" className="mt-2">Dx {c.dx}</Insignia>}
            </>
          )}
        </article>
        <article data-tono="danger" className={TARJETA}>
          <Titulo ico="siren">Alergias</Titulo>
          {d.alergias.length ? (
            <div className="flex flex-wrap gap-2">{d.alergias.map((a) => <Insignia key={a.agente} tono={['severa', 'anafilaxia'].includes(a.severidad) ? 'peligro' : 'aviso'}>{a.agente}{a.severidad && ` · ${a.severidad}`}</Insignia>)}</div>
          ) : <div className={TEXTO}>Sin alergias registradas.</div>}
        </article>
        {!!d.tratamientos.length && (
          <article data-tono="rosa" className={`${TARJETA} col-span-full`}>
            <Titulo ico="pill">Tratamientos activos</Titulo>
            <div className="grid grid-cols-auto-tratamiento gap-2">{d.tratamientos.map((t, k) => (
              <div key={k} className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3 py-2"><span className="inline-grid size-8 flex-none place-items-center rounded-full bg-tono-medio text-tono"><Icono n="pill" /></span><div className="flex min-w-0 flex-col"><b>{t.medicamento}</b><small className="text-muted-foreground">{t.dosis} · {t.frecuencia}</small></div></div>
            ))}</div>
          </article>
        )}
      </div>
    </>
  );
}

export function Certificados({ d, id, crear, editar }: P & { crear: boolean; editar: boolean }) {
  const cta = crear ? <Btn to={`/certificados?nuevo=1&pid=${id}`} ico="plus" txt="Nuevo certificado" v="primary" /> : undefined;
  const copiar = async (t: string) => {
    try { await copiarTexto(t); toast('ok', 'Enlace copiado al portapapeles'); } catch { toast('error', 'No se pudo copiar el enlace.'); }
  };
  if (!d.certs.length) return <><Cabecera ico="scroll-text" titulo="Certificados médicos" cta={cta} /><VacioPv ico="scroll-text" txt="Sin certificados médicos emitidos." cta={cta} /></>;
  return (
    <>
      <Cabecera ico="scroll-text" titulo="Certificados médicos" cta={cta} />
      <div className="grid grid-cols-auto-certificado gap-4">
        {d.certs.map((c) => {
          const [ico, lbl] = TIPOS[c.tipo] ?? ['file-text', c.tipo.replace(/_/g, ' ')];
          const activo = c.estado === 'activo';
          const dias = diasA(c.vence);
          let pct = 100;
          if (c.vence && c.emision) {
            const tot = fechaLocal(c.vence).getTime() - fechaLocal(c.emision).getTime();
            pct = tot > 0 ? Math.max(0, Math.min(100, Math.round(((fechaLocal(c.vence).getTime() - Date.now()) / tot) * 100))) : 0;
          }
          const tono = !activo || (dias !== null && dias < 0) ? 'danger' : dias !== null && dias < 15 ? 'warn' : 'ok';
          return (
            <article key={c.id} data-tono={tono} className="pac-tono ficha-tarjeta borde-arriba-tono relative flex min-w-0 flex-col gap-3 border border-border bg-muted p-4 animable:animate-pac-sube">
              <div className="flex items-center gap-3"><span className="ficha-gota inline-grid size-9 flex-none place-items-center bg-tono-medio text-tono"><Icono n={ico} /></span><div className="flex min-w-0 flex-1 flex-col"><b className="text-sm break-words">{c.numero}</b><small className="text-xs text-muted-foreground">{lbl}</small></div><Badge estado={activo ? 'activo' : 'anulado'} texto={activo ? 'Activo' : 'Anulado'} /></div>
              {c.vence && <Barra pct={pct} />}
              <div className="text-xs leading-normal text-muted-foreground">{fechaPv(c.emision)}{c.medico ? ` · ${c.medico}` : ''}
                {c.vence && <><br />Vence: {fechaPv(c.vence)}{dias !== null && (dias < 0 ? <> · <strong>vencido</strong></> : ` · ${dias} d`)}</>}</div>
              {(c.destino || c.apostilla) && <div className={`flex w-fit max-w-full items-center gap-1 truncate text-xs font-bold ${c.apostilla === 'pendiente' ? 'text-muted-foreground' : 'text-primary dark:text-primary-claro'}`}
                title={c.apostilla === 'listo' ? 'Apostillado por el MIREX' : c.apostilla ? 'Para apostillar: esperando el MIREX' : undefined}>
                {c.destino ? <><Icono n="plane" /> {c.destino}</> : 'Apostilla'}
                {c.apostilla && <SelloApostilla estado={c.apostilla} tam={24} animar={false} />}</div>}
              <div className="inline-flex gap-1">
                <Act ico="file-text" t="Ver PDF" onClick={() => window.open(`/certificados/${c.id}?pdf=1`, '_blank', 'noopener')} />
                <Act to={`/certificados/${c.id}`} ico="eye" t="Detalle" />
                {activo && editar && <Act to={`/certificados?editar=${c.id}`} ico="pencil" t="Editar" />}
                {c.qr && <Act ico="link" t="Copiar enlace QR" onClick={() => void copiar(`${location.origin}${rutaValidar('certificado', c.qr!)}`)} />}
              </div>
            </article>
          );
        })}
      </div>
      <div className="mt-4 flex justify-end"><Btn to={`/certificados?paciente=${id}`} ico="arrow-right" txt="Ver todos en Certificados" /></div>
    </>
  );
}

export function Facturacion({ d, id, crear }: P & { crear: boolean }) {
  const totalF = d.facturas.reduce((a, f) => a + f.total, 0);
  const totalP = d.facturas.reduce((a, f) => a + f.pagado, 0);
  const cta = crear ? <Btn to={`/ventas/nueva?paciente=${id}`} ico="plus" txt="Nueva factura" v="primary" /> : undefined;
  const hc = d.paciente.hc;
  return (
    <>
      <Cabecera ico="credit-card" titulo="Facturación" cta={cta} />
      <div className="mb-4 grid grid-cols-3 gap-4 max-md:grid-cols-1">
        <div className={DINERO}><small className={DINERO_ROT}>Total facturado</small><b className={DINERO_CIFRA}>{rd(totalF)}</b></div>
        <div data-tono="ok" className={`pac-tono ${DINERO}`}><small className={DINERO_ROT}>Total pagado</small><b className={`${DINERO_CIFRA} text-ok-texto`}>{rd(totalP)}</b><Barra pct={totalF > 0 ? Math.round((totalP / totalF) * 100) : 0} /></div>
        <div className={cn(DINERO, d.saldo > 0 && 'border-destructive/35 bg-destructive/5')}><small className={DINERO_ROT}>Saldo pendiente</small><b className={cn(DINERO_CIFRA, d.saldo > 0 && 'text-destructive-texto')}>{rd(d.saldo)}</b></div>
      </div>
      {hc?.seguro && <div className="mb-4 flex items-center gap-2 rounded-2xl border border-primary/20 bg-primary/8 px-3.5 py-2.5 text-sm"><Icono n="shield-check" /> <strong>Seguro:</strong> {hc.seguro}{hc.poliza && ` · Póliza ${hc.poliza}`}</div>}
      {!!d.sin_informe?.length && <>{/* fin-13g: lo que ya tiene orden y aún no tiene su informe */}
        <Cabecera ico="file-clock" titulo="Servicios facturados sin informe" sub="Con su orden (facturados, cubiertos o por facturar) y todavía sin informe firmado o documento emitido." />
        <div className="flex flex-col gap-2">
          {d.sin_informe.map((x, i) => (
            <Item key={x.orden} i={i} ico="file-clock" t={x.estudio || x.servicio}
              s={<>{x.servicio} · {fechaPv(x.fecha)} · {x.registro ? `${x.registro}${x.registro_estado ? ` (${x.registro_estado.replace('_', ' ')})` : ''}` : 'sin abrir'}</>}
              badge={<ChipCobro c={x.cobro} />} acts={x.ruta ? <Act to={x.ruta} ico="eye" t="Abrir" /> : undefined} />
          ))}
        </div>
      </>}
      {!d.facturas.length ? <VacioPv ico="credit-card" txt="Sin facturas registradas para este paciente." /> : (
        <div className="flex flex-col gap-2">
          {d.facturas.map((f, i) => (
            <Item key={f.id} i={i} ico="receipt" t={<>{f.numero ?? '—'}{f.ncf && <> <small className="font-mono text-xs text-muted-foreground">NCF {f.ncf}</small></>}</>}
              s={<>{fechaPv(f.emision)} · Total <strong>{rd(f.total)}</strong> · Saldo <strong className={f.saldo > 0 ? 'text-destructive-texto' : 'text-ok-texto'}>{rd(f.saldo)}</strong></>}
              badge={<Badge estado={f.estado} />}
              acts={<Act to={`/ventas/${f.id}`} ico="eye" t="Ver" />} />
          ))}
        </div>
      )}
    </>
  );
}
