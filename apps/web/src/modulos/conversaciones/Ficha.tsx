import { useState } from 'react';
import { ESTADOS_CITA, type CitaChat, type DetalleConversacion, type ListaConversaciones, type PacienteChat } from '@ecovita/shared';
import { Boton, Seleccion, toast } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { SeccionPanel } from '@/components/ecognia/Bloques';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { fechaCita } from './fechas';
import { Hilos } from './Hilos';

const TACTIL = 'pointer-coarse:inline-flex pointer-coarse:min-h-12 pointer-coarse:items-center';
const TITULO = 'm-0 text-xs font-semibold normal-case tracking-normal text-muted-foreground';
const ENLACE = 'text-sm font-semibold text-foreground underline underline-offset-4 break-words hover:text-primary dark:hover:text-primary-claro';
const Cita = ({ c }: { c: CitaChat }) => (
  <li className="min-w-0 text-sm">
    <a className={`text-foreground underline underline-offset-4 ${TACTIL}`} href={`/agenda?cita=${c.id}`}>{fechaCita(c.fecha)}</a>
    <span className="block break-words text-muted-foreground">{c.que}{c.medico ? `, ${c.medico}` : ''} · {ESTADOS_CITA[c.estado]?.[0] ?? c.estado}</span>
  </li>
);
const Citas = ({ l, nombre }: { l: CitaChat[]; nombre: string }) => <ul aria-label={nombre} className="m-0 flex list-none flex-col gap-2 p-0">{l.map((c) => <Cita key={c.id} c={c} />)}</ul>;

function Paciente({ p, agendar }: { p: PacienteChat; agendar?: () => void }) {
  const datos = [p.edad !== null && `${p.edad} ${p.edad === 1 ? 'año' : 'años'}`, p.seguro].filter(Boolean).join(' · ');
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div><a className={`${ENLACE} ${TACTIL}`} href={`/pacientes/${p.id}`}>{p.nombre}</a>{datos && <p className="m-0 text-sm text-muted-foreground">{datos}</p>}</div>
      {p.proximas && (p.proximas.length ? <div className="flex flex-col gap-2"><h4 className={TITULO}>Próximas citas</h4><Citas l={p.proximas} nombre={`Próximas citas de ${p.nombre}`} /></div> : <p className="m-0 text-sm text-muted-foreground">No tiene citas próximas.</p>)}
      {p.ultima && <div className="flex flex-col gap-2"><h4 className={TITULO}>Última cita</h4><Citas l={[p.ultima]} nombre={`Última cita de ${p.nombre}`} /></div>}
      {agendar && <Boton tamano="sm" icono="calendar-plus" aria-label={`Agendar cita a ${p.nombre}`} className="self-start pointer-coarse:min-h-12" onClick={agendar}>Agendar cita</Boton>}
    </div>
  );
}

/** Ronda 3 · Al lado de la conversación: de quién es, sus etiquetas y el paciente con sus citas. */
export function Ficha({ d, lista, agendar }: { d: DetalleConversacion; lista?: ListaConversaciones; agendar?: (paciente?: number) => void }) {
  const clave = api.claveFicha(d.id), { datos: f, error, recargar } = useConsulta(clave, () => api.ficha(clave), { frescoMs: 60_000 }), [ocupado, setOcupado] = useState(false);
  const cambiar = async (a: 'asignar' | 'etiquetar', x: Record<string, unknown>) => {
    setOcupado(true);
    try { const m = await api.enviar(a, { id: d.id, ...x }); if (a === 'asignar') toast('ok', m); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const personas = lista?.personas ?? [], tags = [...new Set([...(lista?.etiquetas ?? []).map((e) => e.nombre), ...d.etiquetas])];
  return (
    <div data-sin-cajas className="flex min-w-0 flex-col gap-6">
      <Seleccion etiqueta="Quién la lleva" valor={String(d.atiende_id ?? 0)} deshabilitada={ocupado || !lista} onCambiar={(v) => void cambiar('asignar', { usuario: Number(v) || null })}
        opciones={[{ valor: '0', etiqueta: 'Nadie' }, ...personas.map((p) => ({ valor: String(p.id), etiqueta: p.id === lista?.yo ? `${p.nombre} (yo)` : p.nombre })), ...(d.atiende_id && !personas.some((p) => p.id === d.atiende_id) ? [{ valor: String(d.atiende_id), etiqueta: d.atiende ?? 'Otra persona' }] : [])]} />
      {!!tags.length && <SeccionPanel titulo="Etiquetas" icono="tag">
        <div role="group" aria-label="Etiquetas de la conversación" className="flex flex-wrap gap-2">
          {tags.map((e) => { const si = d.etiquetas.includes(e); return <Chip key={e} amplio seleccionado={si} disabled={ocupado} onClick={() => void cambiar('etiquetar', { etiqueta: e, poner: !si })}>{e}</Chip>; })}
        </div>
      </SeccionPanel>}
      <SeccionPanel titulo={f && f.pacientes.length > 1 ? 'Pacientes con este teléfono' : 'Paciente'} icono="user-round">
        {!f ? (error ? <p className="m-0 text-sm text-muted-foreground">{error} <Boton tamano="sm" variante="ghost" onClick={() => void recargar()}>Intentar de nuevo</Boton></p> : <Skeleton className="h-24" />)
          : f.pacientes.length ? <div className="flex flex-col gap-6">{f.pacientes.map((p) => <Paciente key={p.id} p={p} agendar={agendar && (() => agendar(p.id))} />)}</div>
            : <p className="m-0 text-sm text-muted-foreground">{d.telefono || d.unidas.some((u) => u.telefono) ? 'Ningún paciente tiene este teléfono.' : 'No se sabe su teléfono. Si también escribió por WhatsApp, une las dos conversaciones y saldrá aquí.'}</p>}
        {!!f?.sueltas.length && <><h4 className={TITULO}>Citas con este teléfono, sin expediente</h4><Citas l={f.sueltas} nombre="Citas sin expediente" /></>}
        {agendar && f && !f.pacientes.length && <Boton tamano="sm" icono="calendar-plus" className="self-start pointer-coarse:min-h-12" onClick={() => agendar()}>Agendar cita</Boton>}
      </SeccionPanel>
      <Hilos d={d} />
    </div>
  );
}
