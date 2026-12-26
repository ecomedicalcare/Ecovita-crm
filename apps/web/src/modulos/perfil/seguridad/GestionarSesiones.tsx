import { useState } from 'react';
import type { SesionPerfil } from '@ecovita/shared';
import { Insignia } from '@/components/ecognia/Insignias';
import { Input } from '@/components/ui/input';
import { BotonIcono, Icono, Modal, confirmar } from '@/kit';
import { cn } from '@/lib/utils';
import { ACCIONES_FILA, AYUDA, FILA_TXT, ICONO_FILA, LISTA, TENUE } from '../piezas';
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
        <p className={AYUDA}>No hay sesiones activas registradas.</p>
      ) : (
        <ul className={cn(LISTA, '*:py-3')}>
          {sesiones.map((s) => (
            <li key={s.id}>
              <span className={ICONO_FILA}>
                <Icono n={iconoDispositivo(s.userAgent)} />
              </span>
              <span className={FILA_TXT}>
                {editando === s.id ? (
                  <form className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); void guardarNombre(s.id); }}>
                    <Input className="min-w-0 flex-1" value={nombre} maxLength={80} placeholder={nombreDispositivo(s.userAgent)} autoFocus onChange={(e) => setNombre(e.target.value)} aria-label="Nombre de la sesión" />
                    <BotonIcono icono="check" etiqueta="Guardar nombre" onClick={() => void guardarNombre(s.id)} />
                    <BotonIcono icono="x" etiqueta="Cancelar" onClick={() => setEditando(null)} />
                  </form>
                ) : (
                  <b className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {s.nombre || nombreDispositivo(s.userAgent)}
                    {s.nombre && <small className={TENUE}>({nombreDispositivo(s.userAgent)})</small>}
                    {s.actual && <Insignia tono="ok" punto>Esta sesión</Insignia>}
                  </b>
                )}
                <small>
                  {s.ip}
                  {s.ubicacion ? ` · ${s.ubicacion}` : ''} · Inicio: {fechaHora(s.inicio)} · Actividad: {hora(s.actividad)}
                </small>
              </span>
              {editando !== s.id && (
                <span className={ACCIONES_FILA}>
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
