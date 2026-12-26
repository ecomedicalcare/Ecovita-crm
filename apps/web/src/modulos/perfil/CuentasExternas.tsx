import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { DatosPerfil } from '@ecovita/shared';
import { Insignia } from '@/components/ecognia/Insignias';
import { Boton, toast } from '@/kit';
import { desvincularExterno, vincularExterno, type ProveedorExterno } from './api';
import { PedirPassword } from './PedirPassword';
import { AYUDA, Caja, PIE } from './piezas';
import type { useAccion } from './useAccion';

/**
 * acc-2/acc-3 · Mis datos › Google y Microsoft: estado, vincular (contraseña → página del proveedor → vuelve aquí) y
 * desvincular (contraseña). Solo aparecen los proveedores con sus claves puestas en el servidor.
 */
const NOMBRE: Record<ProveedorExterno, string> = { google: 'Google', microsoft: 'Microsoft' };
const AVISOS: Record<string, ['ok' | 'error', string]> = {
  google: ['ok', 'Cuenta de Google vinculada.'],
  microsoft: ['ok', 'Cuenta de Microsoft vinculada.'],
  en_uso: ['error', 'Esa cuenta ya está vinculada a otro usuario de Ecognia.'],
  vencido: ['error', 'La solicitud venció. Vuelve a intentarlo.'],
  fallo: ['error', 'No se pudo vincular la cuenta. Vuelve a intentarlo.'],
  cancelado: ['error', 'Se canceló la vinculación.'],
};

export function CuentasExternas({ d, accion }: { d: DatosPerfil; accion: ReturnType<typeof useAccion> }) {
  const u = d.usuario;
  const [params, setParams] = useSearchParams();
  const [pedir, setPedir] = useState<null | { p: ProveedorExterno; vincular: boolean }>(null);

  // Aviso al volver del proveedor (?externo=…): lista blanca, nunca se muestra texto de la URL
  useEffect(() => {
    const a = AVISOS[params.get('externo') ?? ''];
    if (!a) return;
    toast(a[0], a[1]);
    params.delete('externo');
    setParams(params, { replace: true });
  }, [params, setParams]);

  const lista = (['google', 'microsoft'] as const).filter((p) => u.externos[p] || u[p]);
  if (!lista.length) return null;

  const confirmar = async (pwd: string) => {
    if (!pedir) return;
    if (!pedir.vincular) {
      if (await accion(() => desvincularExterno(pedir.p, pwd))) setPedir(null);
      return;
    }
    const r = await accion(() => vincularExterno(pedir.p, pwd), true);
    const url = (r as { url?: string } | null)?.url;
    if (url) window.location.assign(url);
  };

  return (
    <>
      {lista.map((p) => (
        <Caja key={p} datos={{ 'data-externo': p }} icono="link" titulo={`Cuenta de ${NOMBRE[p]}`}
          extra={<Insignia tono={u[p] ? 'ok' : 'neutro'}>{u[p] ? 'Vinculada' : 'No vinculada'}</Insignia>}>
          <p className={AYUDA}>
            {u[p]
              ? `Puedes entrar con «Continuar con ${NOMBRE[p]}». Si la desvinculas, entrarás con tu contraseña o tu llave de acceso.`
              : `Vincúlala para entrar con «Continuar con ${NOMBRE[p]}» sin escribir tu contraseña.`}
          </p>
          <div className={PIE}>
            {u[p] ? (
              <Boton variante="danger-ghost" icono="unlink" onClick={() => setPedir({ p, vincular: false })}>
                Desvincular {NOMBRE[p]}
              </Boton>
            ) : (
              <Boton icono="link" onClick={() => setPedir({ p, vincular: true })}>
                Vincular {NOMBRE[p]}
              </Boton>
            )}
          </div>
        </Caja>
      ))}
      <PedirPassword
        abierto={!!pedir}
        titulo={pedir ? `${pedir.vincular ? 'Vincular' : 'Desvincular'} ${NOMBRE[pedir.p]}` : ''}
        detalle={
          pedir?.vincular
            ? `Confirma tu contraseña. Después elegirás tu cuenta en la página de ${NOMBRE[pedir.p]} y volverás aquí.`
            : `Confirma tu contraseña. Ya no podrás entrar con «Continuar con ${pedir ? NOMBRE[pedir.p] : ''}» hasta volver a vincularla.`
        }
        boton={pedir?.vincular ? 'Continuar' : 'Desvincular'}
        peligro={!pedir?.vincular}
        onCerrar={() => setPedir(null)}
        onConfirmar={confirmar}
      />
    </>
  );
}
