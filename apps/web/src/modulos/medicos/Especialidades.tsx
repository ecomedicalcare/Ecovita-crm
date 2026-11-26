import { useState } from 'react';
import type { Especialidad } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Interruptor, Modal, Vacio, confirmar, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { eliminarEspecialidad, especialidades, guardarEspecialidad, refrescar } from './api';
import '@/kit/estilos/modulos/medicos.css';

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
  const fila = (e: Especialidad) => editando?.id === e.id ? (
    <div key={e.id} role="row" className="ck-fila is-sel">
      <div className="ck-fila__main"><input className="ck-input" value={editando.nombre} maxLength={100} autoFocus aria-label="Nombre" onChange={(x) => setEditando({ ...editando, nombre: x.target.value })} /></div>
      <div><input className="ck-input md-esp__orden" type="number" min={0} max={999} value={editando.orden} aria-label="Orden" onChange={(x) => setEditando({ ...editando, orden: Number(x.target.value) })} /></div>
      <div className="ck-fila__acts md-esp__guardar">
        <Boton tamano="sm" onClick={() => setEditando(null)}>Cancelar</Boton>
        <Boton tamano="sm" variante="primary" onClick={() => void correr(guardarEspecialidad(e.id, { ...e, nombre: editando.nombre, orden: editando.orden }))}>Guardar</Boton>
      </div>
    </div>
  ) : (
    <div key={e.id} role="row" className={`ck-fila${e.activo ? '' : ' is-off'}`} style={{ ['--k' as string]: e.activo ? 'var(--ck-acc)' : '#94a3b8' }}>
      <div className="ck-fila__main"><b>{e.nombre}</b></div>
      <div><span className="ck-fila__lbl">Orden</span>{e.orden}</div>
      <div><span className="ck-fila__lbl">Médicos</span><span className="ck-muted">{e.medicos} activo{e.medicos === 1 ? '' : 's'}{e.total > e.medicos ? ` · ${e.total} en total` : ''}</span></div>
      <div className="ck-fila__acts">
        <Interruptor aria-label={e.activo ? 'Desactivar' : 'Activar'} checked={e.activo} onChange={() => void correr(guardarEspecialidad(e.id, { ...e, activo: !e.activo }))} />
        <BotonIcono icono="pencil" etiqueta="Renombrar" onClick={() => setEditando({ id: e.id, nombre: e.nombre, orden: e.orden })} />
        <BotonIcono icono="trash-2" etiqueta={e.total ? 'En uso: desactívala en su lugar' : 'Eliminar'} tono="danger" disabled={e.total > 0}
          onClick={async () => { if ((await confirmar({ title: `¿Eliminar «${e.nombre}»?`, confirmButtonText: 'Eliminar', confirmButtonColor: '#dc2626' })).isConfirmed) await correr(eliminarEspecialidad(e.id)); }} />
      </div>
    </div>
  );
  const act = todas?.filter((e) => e.activo).length ?? 0, uso = todas?.filter((e) => e.total > 0).length ?? 0;
  return (
    <div className="ck-apilado">
      <form className="md-esp__nueva" onSubmit={(e) => { e.preventDefault(); if (nueva.trim()) void correr(guardarEspecialidad(0, { nombre: nueva.trim(), activo: true, orden: (todas?.length ?? 0) + 1 })).then(() => setNueva('')); }}>
        <input className="ck-input" value={nueva} maxLength={100} placeholder="Nueva especialidad…" aria-label="Nueva especialidad" onChange={(e) => setNueva(e.target.value)} />
        <Boton type="submit" variante="primary" icono="plus" disabled={!nueva.trim()}>Agregar</Boton>
      </form>
      <div className="md-esp__tools"><div className="ck-search"><Icono n="search" /><input className="ck-input" type="search" value={q} placeholder="Buscar especialidad…" aria-label="Buscar especialidad" onChange={(e) => setQ(e.target.value)} /></div>
        {todas && <small className="ck-muted">{todas.length} especialidades · {act} activas · {uso} en uso</small>}</div>
      {datos?.length ? (
        <div className="ck-filas-cont"><div className="ck-filas is-sinchk md-esp" role="table" aria-label="Especialidades">
          <div className="ck-fila is-cab" role="row"><span role="columnheader">Especialidad</span><span role="columnheader">Orden</span>
            <span role="columnheader">Médicos</span><span role="columnheader" className="ck-fila__acts">Acciones</span></div>
          {datos.map(fila)}
        </div></div>
      ) : <Vacio icono={q ? 'search-x' : 'layers'} titulo={q ? 'Ninguna coincide' : 'Sin especialidades'} detalle={q ? 'Cambia la búsqueda.' : 'Agrega la primera arriba.'} />}
    </div>
  );
}
