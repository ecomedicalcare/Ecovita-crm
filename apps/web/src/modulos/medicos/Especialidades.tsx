import { useState } from 'react';
import type { Especialidad } from '@ecovita/shared';
import { Apilado, Boton, BotonIcono, Buscador, Campo, Celda, CeldaAcciones, CeldaTitulo, Fila, Interruptor, Modal, Tabla, Vacio, confirmar, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import '@/estilos/modulos-propios.css';
import { eliminarEspecialidad, especialidades, guardarEspecialidad, refrescar } from './api';

/**
 * Especialidades del cuerpo médico (antes solo en Configuraciones › Médicos y especialidades): crear, renombrar, ordenar,
 * activar/desactivar y eliminar (solo si ningún médico la usa). Superadmin o puede_cfg_especialidades.
 */
export function Especialidades({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Especialidades" icono="layers" tamano="lg" subtitulo="El catálogo que se elige en el perfil de cada médico.">
      {abierto && <CatalogoEspecialidades />}
    </Modal>
  );
}

/** El catálogo (también en Configuraciones › Servicios y operación › Médicos y especialidades): buscar, crear, renombrar, ordenar, activar y eliminar. */
export function CatalogoEspecialidades() {
  const { datos: todas, recargar } = useConsulta('/api/medicos/especialidades', especialidades);
  const [nueva, setNueva] = useState(''), [q, setQ] = useState('');
  const sin = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const datos = todas?.filter((e) => !q.trim() || sin(e.nombre).includes(sin(q.trim())));
  const [editando, setEditando] = useState<{ id: number; nombre: string; orden: number } | null>(null);
  const correr = async (p: Promise<{ success: boolean; mensaje?: string; error?: string }>) => {
    try {
      const r = await p;
      if (!r.success) return toast('error', r.error ?? 'No se pudo guardar.');
      toast('ok', r.mensaje ?? 'Listo.');
      refrescar();
      setEditando(null);
      await recargar();
    } catch (e) {
      toast('error', (e as Error).message);
    }
  };
  // BTN-004: Escape mientras se renombra cancela solo la fila (el modal no se cierra: data-escape-propio)
  const cancelaFila = (e: React.KeyboardEvent) => e.key === 'Escape' && setEditando(null);
  const fila = (e: Especialidad) => editando?.id === e.id ? (
    <Fila key={e.id} marcada>
      <CeldaTitulo><Campo aria-label="Nombre" data-escape-propio onKeyDown={cancelaFila} value={editando.nombre} maxLength={100} autoFocus onChange={(x) => setEditando({ ...editando, nombre: x.target.value })} /></CeldaTitulo>
      <Celda etiqueta="Orden"><Campo aria-label="Orden" data-escape-propio onKeyDown={cancelaFila} type="number" className="w-20" min={0} max={999} value={editando.orden} onChange={(x) => setEditando({ ...editando, orden: Number(x.target.value) })} /></Celda>
      <Celda etiqueta="Médicos"><span className="text-muted-foreground">{e.medicos}</span></Celda>
      <CeldaAcciones>
        <Boton tamano="sm" onClick={() => setEditando(null)}>Cancelar</Boton>
        <Boton tamano="sm" variante="soft" onClick={() => void correr(guardarEspecialidad(e.id, { ...e, nombre: editando.nombre, orden: editando.orden }))}>Guardar</Boton>
      </CeldaAcciones>
    </Fila>
  ) : (
    <Fila key={e.id} color={e.activo ? undefined : 'var(--color-muted-foreground)'}>
      <CeldaTitulo><b className={e.activo ? '' : 'text-muted-foreground line-through'}>{e.nombre}</b></CeldaTitulo>
      <Celda etiqueta="Orden" num>{e.orden}</Celda>
      <Celda etiqueta="Médicos"><span className="text-muted-foreground">{e.medicos} activo{e.medicos === 1 ? '' : 's'}{e.total > e.medicos ? ` · ${e.total} en total` : ''}</span></Celda>
      <CeldaAcciones>
        <Interruptor aria-label={`${e.activo ? 'Desactivar' : 'Activar'} ${e.nombre}`} checked={e.activo} onChange={() => void correr(guardarEspecialidad(e.id, { ...e, activo: !e.activo }))} />
        <BotonIcono icono="pencil" etiqueta={`Renombrar ${e.nombre}`} onClick={() => setEditando({ id: e.id, nombre: e.nombre, orden: e.orden })} />
        <BotonIcono icono="trash-2" etiqueta={e.total ? 'En uso: desactívala en su lugar' : `Eliminar ${e.nombre}`} tono="danger" disabled={e.total > 0}
          onClick={async () => { if ((await confirmar({ title: `¿Eliminar «${e.nombre}»?`, confirmButtonText: 'Eliminar', confirmButtonColor: '#dc2626' })).isConfirmed) await correr(eliminarEspecialidad(e.id)); }} />
      </CeldaAcciones>
    </Fila>
  );
  const act = todas?.filter((e) => e.activo).length ?? 0, uso = todas?.filter((e) => e.total > 0).length ?? 0;
  return (
    <Apilado>
      <form className="flex flex-wrap items-start gap-2" onSubmit={(e) => { e.preventDefault(); if (nueva.trim()) void correr(guardarEspecialidad(0, { nombre: nueva.trim(), activo: true, orden: (todas?.length ?? 0) + 1 })).then(() => setNueva('')); }}>
        <Campo aria-label="Nueva especialidad" className="min-w-0 flex-1 basis-56" value={nueva} maxLength={100} placeholder="Nueva especialidad…" onChange={(e) => setNueva(e.target.value)} />
        <Boton type="submit" variante="primary" icono="plus" disabled={!nueva.trim()}>Agregar especialidad</Boton>
      </form>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Buscador valor={q} onCambiar={setQ} placeholder="Buscar especialidad…" etiqueta="Buscar especialidad" />
        {todas && <small className="text-xs text-muted-foreground">{todas.length} especialidades · {act} activas · {uso} en uso</small>}
      </div>
      {datos?.length ? (
        <Tabla etiqueta="Especialidades" cols="minmax(10rem, 1.6fr) 5.5rem minmax(0, 1fr) 9.5rem" cabeceras={['Especialidad', { texto: 'Orden', num: true }, 'Médicos']}>
          {datos.map(fila)}
        </Tabla>
      ) : <Vacio icono={q ? 'search-x' : 'layers'} titulo={q ? 'Ninguna coincide' : 'Sin especialidades'} detalle={q ? 'Cambia la búsqueda.' : 'Agrega la primera arriba.'} />}
    </Apilado>
  );
}
