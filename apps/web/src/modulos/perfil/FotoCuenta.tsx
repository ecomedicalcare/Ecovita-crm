import { SubirImagen } from '@/components/ecognia/SubirImagen';
import { Tarjeta } from '@/kit';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/**
 * Foto de la cuenta (lim-5): en Mi perfil la tuya (`/api/perfil/foto`) y, para el superadmin, la de otra persona
 * (`/api/usuarios/:id/foto`). Al guardar se refrescan el perfil, la lista de usuarios y el menú de la cuenta.
 */
export function FotoCuenta({ ruta, usuarioId }: { ruta: string; usuarioId?: number }) {
  const url = usuarioId ? `/api/usuarios/${usuarioId}/foto` : '/api/perfil/foto';
  const guardar = async (b64: string) => {
    const r = await api<{ success: true; mensaje: string }>(url, { method: 'PUT', body: JSON.stringify({ b64 }) });
    for (const k of ['/api/perfil', '/api/usuarios', '/api/marco']) invalidar(k);
    return r;
  };
  return (
    <Tarjeta>
      <SubirImagen forma="foto" ruta={ruta || null} titulo="Foto de perfil" guardar={guardar}
        ayuda="Se recorta cuadrada al centro. Sale en el menú, la lista de usuarios y la Agenda." />
    </Tarjeta>
  );
}
