import { useState } from 'react';
import type { Medico } from '@ecovita/shared';
import { Boton, BotonIcono, Cargando, Icono, Seleccion, Tarjeta, confirmar, toast } from '@/kit';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { autorizados, autorizar, claveAutorizados, desautorizar } from '../api';
import { RENGLON, RENGLONES, SUB } from '../clases';
import { Cabeza } from '../piezas';

/**
 * Quién emite a nombre del médico (Carlos, 1-ene-2027): además de esa persona, solo quien esté en esta lista emite sus recetas,
 * certificados e informes. La cambian el propio médico y el superadministrador; los demás solo la ven.
 */
const dia = (f: string) => new Date(`${f}T00:00:00`).toLocaleDateString('es-DO', { day: 'numeric', month: 'short', year: 'numeric' });

export function Autorizados({ m }: { m: Medico }) {
  const { datos, error, recargar } = useConsulta(claveAutorizados(m.id), () => autorizados(m.id));
  const [persona, setPersona] = useState(''), [ocupado, setOcupado] = useState(false);
  const agregar = async () => {
    setOcupado(true);
    try { toast('ok', (await autorizar(m.id, Number(persona))).mensaje); setPersona(''); recargar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const quitar = async (id: number, nombre: string) => {
    if (!(await confirmar({ title: `¿Quitar la autorización de ${nombre}?`, text: 'Ya no podrá emitir a nombre de este médico. Lo que ya emitió sigue siendo válido.', icon: 'question', confirmButtonText: 'Quitar' })).isConfirmed) return;
    try { toast('ok', (await desautorizar(m.id, id)).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <section className="flex flex-col gap-6" aria-label="Quién emite a su nombre">
      <Cabeza ico="user-check" titulo="Quién emite a su nombre" sub="Además del propio médico, solo estas personas emiten sus recetas, certificados e informes." />
      {datos?.cambiar && (
        <Tarjeta libre clase="flex flex-wrap items-end gap-2 p-6 max-sm:p-4">
          <Seleccion etiqueta="Persona" className="min-w-0 flex-1 basis-56" placeholder="Elige a quién autorizas" valor={persona || undefined} onCambiar={setPersona}
            opciones={datos.personas.map((x) => ({ valor: String(x.id), etiqueta: x.nombre }))} />
          <Boton variante="primary" icono="plus" ocupado={ocupado} disabled={!persona} onClick={() => void agregar()}>Autorizar</Boton>
        </Tarjeta>)}
      {error ? (
        <p role="alert" className="m-0 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><Icono n="circle-alert" /> No se pudo cargar la lista. <Boton tamano="sm" onClick={recargar}>Reintentar</Boton></p>
      ) : !datos ? <Cargando /> : !datos.autorizados.length ? (
        <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground"><Icono n="info" /> Nadie más emite a su nombre.</p>
      ) : (
        <ul className={RENGLONES}>
          {datos.autorizados.map((a) => (
            <li key={a.usuario_id} className={cn(RENGLON, 'flex-nowrap')}>
              <CajaIcono icono="user-check" />
              <span className="flex min-w-0 flex-1 flex-col"><b className="break-words">{a.nombre}</b><small className={cn(SUB, 'whitespace-normal')}>Desde el {dia(a.desde)}{a.por && `, por ${a.por}`}</small></span>
              {datos.cambiar && <BotonIcono icono="trash-2" etiqueta={`Quitar la autorización de ${a.nombre}`} tono="danger" onClick={() => void quitar(a.usuario_id, a.nombre)} />}
            </li>))}
        </ul>)}
    </section>
  );
}
