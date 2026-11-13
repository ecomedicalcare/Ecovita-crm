import { useEffect, useState } from 'react';
import type { PermisosResumen, PlantillasRoles } from '@ecovita/shared';
import { Boton, Modal, Vacio, confirmar, toast } from '@/kit';
import { invalidar, useConsulta } from '@/lib/consulta';
import * as api from './api';
import { rolInfo } from './formato';
import { EditorPermisos } from './permisos/EditorPermisos';
import { diferencias, type Valores } from './permisos/catalogo';

/**
 * Permisos de una persona (guPermModal + usuarios-permisos.php): el editor con su plantilla de referencia y «Aplicar
 * plantilla». Cerrar con cambios sin guardar pide confirmación. El superadministrador no se edita: siempre tiene todo.
 */
interface Props {
  u: { id: number; nombre: string } | null;
  onCerrar: () => void;
}

export function ModalPermisos({ u, onCerrar }: Props) {
  const id = u?.id ?? 0;
  const p = useConsulta<PermisosResumen>(api.clavePermisos(id), () => api.leerPermisos(id), { activa: !!u, frescoMs: 0 });
  const pl = useConsulta<PlantillasRoles>(api.CLAVE_PLANTILLAS, api.leerPlantillas, { activa: !!u });
  const [v, setV] = useState<Valores>({});
  const [ini, setIni] = useState<Valores>({});
  const [ocupado, setOcupado] = useState(false);
  const d = p.datos;
  useEffect(() => {
    if (d && u) setV(d.valores), setIni(d.valores);
  }, [d, u]);
  useEffect(() => {
    if (u && d?.superadmin) {
      toast('info', 'El superadministrador siempre tiene todos los permisos.');
      onCerrar();
    }
  }, [u, d?.superadmin, onCerrar]);
  const cambios = diferencias(v, ini);

  const antesDeCerrar = async () =>
    !cambios || (await confirmar({ title: '¿Descartar los cambios?', text: 'Hay permisos modificados sin guardar.', icon: 'warning', confirmButtonText: 'Descartar', cancelButtonText: 'Seguir editando' })).isConfirmed;
  const guardar = async () => {
    setOcupado(true);
    try {
      const r = await api.guardarPermisos(id, v);
      if (!r.success) return toast('error', r.error);
      toast('ok', r.mensaje);
      setIni(v);
      invalidar('/api/usuarios');
      onCerrar();
    } catch {
      toast('error', 'No se pudo conectar con el servidor.');
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Modal
      abierto={!!u && !d?.superadmin}
      onCerrar={onCerrar}
      antesDeCerrar={antesDeCerrar}
      titulo={`Permisos de ${u?.nombre || `usuario #${id}`}`}
      subtitulo={d ? `Rol: ${rolInfo(d.rol)[0]}. Si está conectado, los cambios se aplican en minutos.` : undefined}
      icono="key-round"
      tamano="lg"
      acento="#0d9488"
      pie={
        <>
          <span className="ck-mini-note">{cambios ? `${cambios} cambio(s) sin guardar` : ''}</span>
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primary" icono="save" ocupado={ocupado} disabled={!d || !cambios} onClick={() => void guardar()}>Guardar permisos</Boton>
        </>
      }
    >
      {p.error ? <Vacio icono="shield-alert" titulo="No se pudieron cargar sus permisos" detalle={p.error} error />
        : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
          : <EditorPermisos v={v} ini={ini} onCambiar={setV} referencia={d.plantilla} plantillas={pl.datos?.plantillas ?? null} rolInicial={d.rol} />}
    </Modal>
  );
}
