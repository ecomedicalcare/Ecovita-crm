import { useEffect, useMemo, useState } from 'react';
import type { ConsultaHistoria, ExpedienteHc } from '@ecovita/shared';
import { BarraLista, Boton, BotonEnlace, Buscador, Codigo, Icono, Vacio, abrirMenu, confirmar, fechaHora, toast } from '@/kit';
import { avisarPapelera } from '../../papelera/deshacer';
import { Seleccion } from '@/components/ecognia/Campos';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import { claveConsulta, consulta, enCrm, enviar, pdf } from '../api';
import { CabezaPane, conK, errorDe, fechaLarga, hora, norm, tipoI } from '../util';
import { GOTA, VACIO_CAJA } from '../clases';
import { Detalle } from './Detalle';

/**
 * Consultas: buscador dentro de las consultas, filtro por médico, abrir / cerrar todas y cada consulta plegable con su
 * detalle y acciones (continuar, descartar, PDF, cambios, receta / orden, adenda y reabrir para el superadmin).
 */
interface Props {
  d: ExpedienteHc;
  foco: number | null;
  agenda: boolean;
  nueva: () => void;
  editar: (id: number) => void;
  comparar: (id: number) => void;
}

export function TabConsultas({ d, foco, agenda, nueva, editar, comparar }: Props) {
  const [q, setQ] = useState('');
  const [med, setMed] = useState('');
  const [abiertas, setAbiertas] = useState<Set<number>>(new Set());
  const [destello, setDestello] = useState<number | null>(null);
  useEffect(() => {
    if (!foco) return;
    setQ(''); setMed('');
    setAbiertas((a) => new Set(a).add(foco));
    window.setTimeout(() => {
      document.getElementById(`hc-consulta-${foco}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setDestello(foco);
    }, 150);
  }, [foco]);
  const cons = d.consultas;
  const medicos = useMemo(() => [...new Map(cons.filter((c) => c.medico_id).map((c) => [c.medico_id!, c.medico_nombre])).entries()], [cons]);
  const nq = norm(q);
  const ls = cons.filter((c) => (!med || String(c.medico_id) === med)
    && (!nq || norm([c.motivo_consulta, c.diagnostico_nombre, c.diagnostico_cie10, c.plan_tratamiento, c.enfermedad_actual, c.examen_fisico, c.indicaciones].join(' ')).includes(nq)));
  const alternar = (id: number) => setAbiertas((a) => { const n = new Set(a); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <>
      <CabezaPane ico="stethoscope" titulo="Consultas" sub="Cada consulta queda cerrada y firmada; para corregir se agrega una adenda." />
      {!cons.length ? <Vacio icono="stethoscope" titulo="Sin consultas" detalle="Cuando registres una consulta, aparecerá aquí con todo su detalle."
        extra={d.puede.consultar && <Boton variante="primary" icono="plus" onClick={nueva}>Registrar la primera consulta</Boton>} /> : (
        <>
          <BarraLista etiqueta="Buscar en las consultas">
            <Buscador valor={q} onCambiar={setQ} placeholder="Buscar en las consultas (motivo, diagnóstico, plan…)" etiqueta="Buscar en las consultas" />
            {medicos.length > 1 && (
              <Seleccion aria-label="Médico" className="sm:w-56" valor={med} onCambiar={setMed}
                opciones={[{ valor: '', etiqueta: 'Todos los médicos' }, ...medicos.map(([id, n]) => ({ valor: String(id), etiqueta: n ?? `Médico ${id}` }))]} />
            )}
            <Boton variante="ghost" tamano="sm" icono="chevrons-up-down"
              onClick={() => setAbiertas(cons.every((c) => abiertas.has(c.id)) ? new Set() : new Set(cons.map((c) => c.id)))}>Abrir o cerrar todas</Boton>
          </BarraLista>
          <div className="flex flex-col gap-2">
            {ls.length ? ls.map((c) => <Item key={c.id} d={d} c={c} destello={destello === c.id} abierta={abiertas.has(c.id)} alternar={alternar} agenda={agenda} editar={editar} comparar={comparar} />)
              : <div className={cn(VACIO_CAJA, 'p-4')}><Icono n="search-x" /> Ninguna consulta coincide.</div>}
          </div>
        </>
      )}
    </>
  );
}

function Item({ d, c, destello, abierta, alternar, agenda, editar, comparar }: { d: ExpedienteHc; c: ConsultaHistoria; destello: boolean; abierta: boolean; alternar: (id: number) => void } & Pick<Props, 'agenda' | 'editar' | 'comparar'>) {
  const t = tipoI(c.tipo_consulta);
  const borr = c.estado === 'borrador';
  return (
    <article id={`hc-consulta-${c.id}`} style={conK(t.c)} className={cn('scroll-mt-24 overflow-hidden rounded-md border bg-card animable:animate-pac-entra',
      borr ? 'border-dashed border-aviso/45' : 'border-border', abierta && 'shadow-suave', destello && 'animable:animate-hc-destello')}>
      <button type="button" aria-expanded={abierta} onClick={() => alternar(c.id)}
        className="flex min-h-14 w-full cursor-pointer items-center gap-3 border-0 bg-transparent p-4 text-left text-foreground hover:bg-suave focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring max-sm:flex-wrap">
        <span className={GOTA}><Icono n={t.ico} /></span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 max-sm:basis-48">
          <b className="text-sm wrap-anywhere">{c.diagnostico_nombre || c.motivo_consulta || 'Consulta'}{c.diagnostico_cie10 && <> <Codigo>{c.diagnostico_cie10}</Codigo></>}</b>
          <small className="text-xs text-muted-foreground">{fechaLarga(c.fecha_consulta)} · {hora(c.fecha_consulta)} · {t.l} · {c.medico_nombre || 'Sin médico'}</small>
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          {borr ? <Insignia tono="aviso" icono="file-pen-line">Borrador</Insignia> : <Insignia tono="ok" icono="lock">Cerrada</Insignia>}
          {c.n_adendas > 0 && <Insignia tono="info" icono="message-square-plus">{c.n_adendas} adenda{c.n_adendas === 1 ? '' : 's'}</Insignia>}
          {c.tiene_privadas && c.ve_privadas && <Insignia icono="lock-keyhole">Privada</Insignia>}
          {c.cita_id && <Insignia icono="calendar-check">Con cita</Insignia>}
        </span>
        <Icono n="chevron-down" className={cn('size-4 flex-none text-muted-foreground transition-transform', abierta && 'rotate-180')} />
      </button>
      {abierta && <div className="border-t border-border"><Cuerpo d={d} c={c} agenda={agenda} editar={editar} comparar={comparar} /></div>}
    </article>
  );
}

function Cuerpo({ d, c, agenda, editar, comparar }: { d: ExpedienteHc; c: ConsultaHistoria } & Pick<Props, 'agenda' | 'editar' | 'comparar'>) {
  // Al descartar o reabrir, el detalle deja de pedirse: la consulta ya no existe como cerrada y daría 404
  const [fuera, setFuera] = useState(false);
  const { datos: r, error, recargar } = useConsulta(claveConsulta(c.id), () => consulta(c.id), { frescoMs: 5_000, activa: !fuera });
  const pid = d.paciente.id;
  const accion = async (fn: () => Promise<{ msg?: string }>, despues?: () => void) => {
    try { const x = await fn(); toast('ok', x.msg ?? 'Listo.'); despues?.(); } catch (e) { toast('error', errorDe(e)); }
  };
  const descartar = async () => {
    if ((await confirmar({ title: '¿Descartar este borrador?', text: 'La consulta no se guardó como cerrada. Se quitará del expediente.', icon: 'warning', confirmButtonText: 'Descartar' })).isConfirmed)
    {
      setFuera(true);
      try { avisarPapelera((await enviar('consulta_eliminar', { id: c.id })).msg ?? 'Borrador descartado.', 'consulta', [c.id]); } catch (e) { setFuera(false); toast('error', errorDe(e)); }
    }
  };
  const adenda = async () => {
    const x = await confirmar({ title: 'Agregar adenda', input: 'textarea', inputLabel: 'La consulta cerrada no se modifica: la adenda queda registrada con tu nombre, fecha y hora.',
      inputPlaceholder: 'Resultado recibido, aclaración, corrección…', confirmButtonText: 'Agregar', inputValidator: (v: string) => (!v.trim() ? 'Escribe el texto de la adenda' : null) });
    if (x.isConfirmed) void accion(() => enviar('adenda_agregar', { id: c.id, texto: x.value }), recargar);
  };
  const reabrir = async () => {
    const x = await confirmar({ title: '¿Reabrir la consulta?', icon: 'warning', input: 'text', inputLabel: 'Queda registrado en el expediente como adenda. Los medicamentos que generó vuelven al borrador.',
      inputPlaceholder: 'Motivo de la corrección', confirmButtonText: 'Reabrir', inputValidator: (v: string) => (!v.trim() ? 'Indica el motivo' : null) });
    if (x.isConfirmed) { setFuera(true); void accion(() => enviar('consulta_reabrir', { id: c.id, motivo: x.value }).catch((e) => { setFuera(false); throw e; }), () => editar(c.id)); }
  };
  const docs = (b: HTMLElement) => abrirMenu(b, [
    { ico: 'pill', txt: 'Receta con los medicamentos de esta consulta', href: enCrm.receta(pid, { consulta: c.id }) },
    { ico: 'flask-conical', txt: 'Orden de laboratorio o imágenes', href: enCrm.orden(pid, c.id) },
    { ico: 'award', txt: 'Certificado médico', href: enCrm.certificadoNuevo(pid) },
  ]);
  const cerrada = c.estado === 'cerrada';
  return (
    <>
      <div className="p-4">
        {r ? <Detalle r={r} agenda={agenda} /> : error ? <p className="m-0 text-sm text-destructive-texto">{error}</p> : <div className="h-24 animate-pulse rounded-lg bg-muted" aria-busy="true" />}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-border bg-suave p-4">
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground [&>svg]:size-3.5">
          {cerrada ? <><Icono n="lock" /> Cerrada{c.cerrada_en ? ` el ${fechaHora(c.cerrada_en)}` : ''}</> : <><Icono n="file-pen-line" /> Borrador · {c.es_mia ? 'tuyo' : 'de otro usuario'}</>}
        </span>
        <div className="flex flex-wrap gap-2 print:hidden">
          {c.puede_editar && <Boton variante="soft" tamano="sm" icono="pencil" onClick={() => editar(c.id)}>Continuar</Boton>}
          {c.puede_editar && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void descartar()}>Descartar</Boton>}
          {cerrada && <Boton variante="ghost" tamano="sm" icono="file-text" onClick={() => void pdf(pid, c.id).catch((e) => toast('error', errorDe(e)))}>PDF</Boton>}
          {cerrada && r?.anterior && <Boton variante="ghost" tamano="sm" icono="git-compare-arrows" onClick={() => comparar(c.id)}>Cambios</Boton>}
          {cerrada && <Boton variante="ghost" tamano="sm" icono="file-plus-2" onClick={(e) => docs(e.currentTarget)}>Receta u orden</Boton>}
          {cerrada && <BotonEnlace variante="ghost" tamano="sm" icono="notebook-pen" href={`/notas-evolucion/consulta/${c.id}`}>Notas de evolución</BotonEnlace>}
          {cerrada && d.puede.editar && <Boton variante="ghost" tamano="sm" icono="message-square-plus" onClick={() => void adenda()}>Adenda</Boton>}
          {cerrada && d.puede.admin && <Boton variante="ghost" tamano="sm" icono="lock-open" onClick={() => void reabrir()}>Reabrir</Boton>}
        </div>
      </div>
    </>
  );
}
