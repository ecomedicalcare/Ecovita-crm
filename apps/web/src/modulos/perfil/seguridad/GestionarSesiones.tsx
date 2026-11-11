import { useState } from 'react';
import type { SesionPerfil } from '@ecovita/shared';
import { BotonIcono, Icono, Modal, confirmar } from '@/kit';
import { cerrarSesion, renombrarSesion } from '../api';
import { fechaHora } from '../formato';
import type { useAccion } from '../useAccion';
import { iconoDispositivo, hora, nombreDispositivo } from './dispositivo';

/** «Gestionar sesiones» de perfil.php (modalSesiones): todas, con nombre propio, ubicación, inicio y actividad. */
export function GestionarSesiones({ sesiones, abierto, onCerrar, accion }: { sesiones: SesionPerfil[]; abierto: boolean; onCerrar: () => void; accion: ReturnType<typeof useAccion> }) {
  const [editando, setEditando] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');

  const guardarNombre = async (id: string) => {
    if (await accion(() => renombrarSesion(id, nombre))) setEditando(null);
  };
  const cerrar = async (s: SesionPerfil) => {
    const r = await confirmar({ title: '¿Cerrar esta sesión?', text: `${s.nombre || nombreDispositivo(s.userAgent)} tendrá que volver a entrar.`, confirmButtonText: 'Cerrar sesión' });
    if (r.isConfirmed) await accion(() => cerrarSesion(s.id));
  };

  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo={`Gestionar sesiones (${sesiones.length})`} icono="smartphone" tamano="lg">
      {sesiones.length === 0 ? (
        <p className="ck-hint">No hay sesiones activas registradas.</p>
      ) : (
        <ul className="eco-pf-lista eco-pf-lista--grande">
          {sesiones.map((s) => (
            <li key={s.id}>
              <span className="eco-pf-lista__ico">
                <Icono n={iconoDispositivo(s.userAgent)} />
              </span>
              <span className="eco-pf-lista__txt">
                {editando === s.id ? (
                  <form className="eco-pf-renombrar" onSubmit={(e) => { e.preventDefault(); void guardarNombre(s.id); }}>
                    <input className="ck-input" value={nombre} maxLength={80} placeholder={nombreDispositivo(s.userAgent)} autoFocus onChange={(e) => setNombre(e.target.value)} aria-label="Nombre de la sesión" />
                    <BotonIcono icono="check" etiqueta="Guardar nombre" onClick={() => void guardarNombre(s.id)} />
                    <BotonIcono icono="x" etiqueta="Cancelar" onClick={() => setEditando(null)} />
                  </form>
                ) : (
                  <b>
                    {s.nombre || nombreDispositivo(s.userAgent)}
                    {s.nombre && <small className="eco-pf-tenue"> ({nombreDispositivo(s.userAgent)})</small>}
                    {s.actual && <em className="eco-pf-ahora">Esta sesión</em>}
                  </b>
                )}
                <small>
                  {s.ip}
                  {s.ubicacion ? ` · ${s.ubicacion}` : ''} · Inicio: {fechaHora(s.inicio)} · Actividad: {hora(s.actividad)}
                </small>
              </span>
              {editando !== s.id && (
                <span className="eco-pf-lista__acc">
                  <BotonIcono icono="pencil" etiqueta="Ponerle un nombre" onClick={() => { setEditando(s.id); setNombre(s.nombre ?? ''); }} />
                  {!s.actual && <BotonIcono icono="log-out" etiqueta="Cerrar esta sesión" tono="danger" onClick={() => void cerrar(s)} />}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
