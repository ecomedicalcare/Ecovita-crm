import type { OpcionesDocs } from '@ecovita/shared';
import { Boton, BotonIcono, Cargando, EstadoCarga, Icono, Panel, fecha as fmtFecha } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { CONTROLADO, SIMBOLO_MINI, SUB, conK } from './clases';
import { useConsulta } from '@/lib/consulta';
import { claveExp, expediente, tipoDe, type Ambito } from './api';
import { menuDoc } from './acciones';
import { CANAL, abrirEnvio, abrirZip, resumenEnvio, verPdf } from './envio/util';
import { abrirTicket } from './pdf/recibo';
import type { PedidoEmitir } from './emitir/ModalEmitir';

/**
 * Expediente de documentos de un paciente (panel lateral de indicaciones.php): datos, conteos por tipo y cada documento
 * como tarjeta (líneas o medicamentos con su posología, vigencia y acciones). «Nueva» abre el modal con el paciente puesto.
 */
const TONO_VIG: Record<string, Tono> = { vigente: 'ok', pronto: 'aviso', vencida: 'neutro', anulada: 'peligro' };
interface Props { pid: number | null; ambito: Ambito; op: OpcionesDocs; onCerrar: () => void; emitir: (p: PedidoEmitir) => void; editar: (id: number) => void }

export function Expediente({ pid, ambito, op, onCerrar, emitir, editar }: Props) {
  const k = pid ? claveExp(pid, ambito) : '';
  const { datos: d, error, recargar } = useConsulta(k, () => expediente(k), { activa: !!pid, mantener: true });
  const p = d?.paciente;
  const pac = p ? { id: p.id, nombre: p.nombre, cedula: p.cedula, edad: p.edad } : undefined;
  return (
    <Panel abierto={!!pid} onCerrar={onCerrar} ancho antetitulo={ambito === 'ordenes' ? 'Órdenes del paciente' : 'Recetas e indicaciones del paciente'} iconoAntetitulo="folder-heart"
      nombre={p?.nombre ?? '—'} meta={p && <span className="text-sm text-muted-foreground">{[p.cedula, p.edad != null ? `${p.edad} años` : '', p.telefono, p.seguro ? `ARS ${p.seguro}` : 'Privado', p.expediente ? `Exp. ${p.expediente}` : ''].filter(Boolean).join(' · ')}</span>}
      pie={pac && (op.perm.crear || op.perm.imprimir) && <>
        {op.perm.imprimir && !!d?.docs.length && <Boton variante="ghost" icono="package" onClick={() => abrirZip(d.docs.map((x) => x.id))}>Todo en ZIP</Boton>}
        {op.perm.crear && <>{ambito === 'recetas' && <Boton variante="primary" icono="pill" onClick={() => emitir({ modo: 'receta', pac })}>Nueva receta</Boton>}
        <Boton variante={ambito === 'recetas' ? 'ghost' : 'primary'} icono="clipboard-plus" onClick={() => emitir({ modo: 'indicacion', pac })}>{ambito === 'ordenes' ? 'Nueva orden' : 'Nueva indicación'}</Boton></>}</>}>
      {!d && error ? <EstadoCarga q={{ cargando: false, error, recargar }} titulo="No se pudo cargar el expediente" /> : !d ? <Cargando /> : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">{Object.entries(d.conteos).map(([k2, n]) => { const t = tipoDe(op.tipos, k2); return <Insignia key={k2} color={t.color} icono={t.ico}>{t.label} {n}</Insignia>; })}</div>
          {!d.docs.length && <p className="m-0 py-4 text-center text-sm text-muted-foreground">Este paciente todavía no tiene documentos aquí.</p>}
          {d.docs.map((x) => {
            const t = tipoDe(op.tipos, x.tipo);
            return (
              <article key={x.id} className={cn('relative flex flex-col gap-2 overflow-hidden rounded-lg border border-border bg-card p-4 before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-k', x.estado === 'anulada' && 'opacity-70')} style={conK(t.color)}>
                <header className="flex flex-wrap items-center gap-2"><span className={SIMBOLO_MINI} aria-hidden="true">{t.simbolo}</span><span className="flex min-w-0 flex-1 flex-col"><b>{t.titulo}</b><small className={SUB}>{x.numero} · {fmtFecha(x.fecha)} · {x.medico}</small></span>
                  <Insignia tono={TONO_VIG[x.vig.estado] ?? 'neutro'} className="order-last flex-none basis-full sm:order-none sm:basis-auto">{{ vigente: `Vigente · ${x.vig.restantes} d`, pronto: `Vence en ${x.vig.restantes} d`, vencida: 'Vencida', anulada: 'Anulada' }[x.vig.estado]}</Insignia>
                  <BotonIcono icono="ellipsis" etiqueta={`Acciones de ${x.numero}`} onClick={(e) => menuDoc(e.currentTarget, x, op, editar)} /></header>
                {x.diagnostico && <p className="m-0 flex items-center gap-2 text-sm font-semibold [&>svg]:size-4 [&>svg]:text-k"><Icono n="stethoscope" /> {x.diagnostico}</p>}
                {x.meds.length > 0 && <ul className="m-0 grid gap-2 pl-4 text-sm">{x.meds.map((m) => <li key={m.n}>{m.ctrl && <Icono n="shield-alert" className={CONTROLADO} />}<b>{m.n}</b><small className={cn(SUB, 'block')}>{m.pos}</small></li>)}</ul>}
                {x.lineas.length > 0 && <ul className="m-0 grid gap-2 pl-4 text-sm marker:text-k">{x.lineas.map((l, j) => <li key={j}>{l}</li>)}{x.n_lineas > x.lineas.length && <li className="list-none text-xs text-muted-foreground">+ {x.n_lineas - x.lineas.length} más</li>}</ul>}
                {x.envio && <Insignia tono="ok" icono={CANAL[x.envio.canal]?.ico ?? 'send'} className="self-start">{resumenEnvio(x.envio)}</Insignia>}
                {op.perm.imprimir && <footer className="flex flex-wrap items-center gap-2"><Boton variante="soft" tamano="sm" icono="file-text" onClick={() => { const g = x.grupo ? d.docs.filter((y) => y.grupo === x.grupo) : [x]; verPdf(g.map((y) => y.id), g.findIndex((y) => y.id === x.id)); }}>Ver PDF</Boton>
                  <Boton variante="ghost" tamano="sm" icono="send" disabled={x.estado === 'anulada'} onClick={() => abrirEnvio(x.id)}>Enviar</Boton>
                  <BotonIcono icono="qr-code" etiqueta="Ticket de acceso para imprimir" onClick={() => void abrirTicket('indicacion', x.id)} />
                  {x.impresa > 0 && <small className={SUB}>Impreso {x.impresa}×</small>}</footer>}
              </article>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
