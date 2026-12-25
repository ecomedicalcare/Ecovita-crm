import { Tarjeta } from '@/kit';
import { SubirImagen } from '@/components/ecognia/SubirImagen';
import { useAuth } from '@/auth/AuthContext';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/**
 * Foto del paciente al editar su ficha (lim-5): se sube, se cambia o se quita (`puede_editar_pacientes`). Sale en la
 * ficha, la lista, el carnet y la Agenda. Se guarda en la carpeta privada de Ecognia, nunca con una URL pública.
 */
export function FotoPaciente({ id, ruta }: { id: number; ruta: string | null }) {
  const { puede } = useAuth();
  const guardar = async (b64: string) => {
    const r = await api<{ success: true; mensaje: string }>(`/api/pacientes/${id}/foto`, { method: 'PUT', body: JSON.stringify({ b64 }) });
    invalidar('/api/pacientes');
    return r;
  };
  return (
    <Tarjeta como="div" clase="p-4">
      <SubirImagen forma="foto" ruta={ruta} titulo="Foto del paciente" editable={puede('puede_editar_pacientes')} guardar={guardar}
        ayuda="Se recorta cuadrada al centro." />
    </Tarjeta>
  );
}
