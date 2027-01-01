import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { EstadoNube } from '@ecovita/shared';
import { Boton, Campo, Modal, confirmar, fechaHora, nf, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Copia de los respaldos y de los archivos subidos en el OneDrive de la clínica (res-2, docs/plan-respaldos.md). */
const VUELTA: Record<string, ['ok' | 'error', string]> = {
  listo: ['ok', 'OneDrive conectado. La primera copia ya empezó.'],
  cancelado: ['error', 'Se canceló la conexión con OneDrive.'],
  vencido: ['error', 'La solicitud venció. Vuelve a intentarlo.'],
  permiso: ['error', 'Microsoft no dio el permiso. Conecta con una cuenta de administrador de Microsoft 365.'],
  sin_onedrive: ['error', 'Esa cuenta todavía no tiene OneDrive. Ábrelo una vez en onedrive.com y vuelve a intentarlo.'],
  fallo: ['error', 'No se pudo conectar OneDrive. Vuelve a intentarlo.'],
};

function ModalConectar({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [pwd, setPwd] = useState(''), [ocupado, setOcupado] = useState(false);
  const cerrar = () => { setPwd(''); onCerrar(); };
  const ir = async () => {
    setOcupado(true);
    try {
      const { url } = await api<{ url: string }>('/api/respaldos/nube-conectar', { method: 'POST', body: JSON.stringify({ password: pwd }) });
      window.location.assign(url);
    } catch (e) {
      toast('error', (e as Error).message);
      setOcupado(false);
    }
  };
  return (
    <Modal abierto={abierto} onCerrar={cerrar} icono="cloud-upload" titulo="Conectar OneDrive" tamano="sm"
      pie={<Boton variante="primary" icono="link" ocupado={ocupado} disabled={!pwd || ocupado} onClick={() => void ir()}>Seguir en Microsoft</Boton>}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (pwd && !ocupado) void ir(); }}>
        <p className="m-0">Entra con la cuenta de Microsoft 365 de la clínica. Ecognia solo podrá usar su propia carpeta: no ve el resto de tu OneDrive.</p>
        <Campo etiqueta="Tu contraseña de Ecognia" type="password" obligatorio value={pwd} maxLength={200} autoComplete="current-password" onChange={(e) => setPwd(e.target.value)} />
      </form>
    </Modal>
  );
}

function resumen(n: EstadoNube) {
  const { copiados, total } = n.archivos;
  const cuantos = total == null ? `${nf(copiados)} archivos copiados` : `${nf(Math.min(copiados, total))} de ${nf(total)} archivos copiados`;
  if (n.copiando) return `Copiando ahora: ${cuantos}.`;
  return n.completa ? `Última copia completa: ${fechaHora(n.completa)} (${cuantos}).` : `La primera copia no ha terminado: ${cuantos}.`;
}

export function OneDrive({ nube }: { nube: EstadoNube }) {
  const [modal, setModal] = useState(false), [ocupado, setOcupado] = useState(false);
  const [params, setParams] = useSearchParams();

  // Aviso al volver de Microsoft (?onedrive=…): lista blanca, nunca se muestra texto de la URL
  useEffect(() => {
    const a = VUELTA[params.get('onedrive') ?? ''];
    if (!a) return;
    toast(a[0], a[1]);
    params.delete('onedrive');
    setParams(params, { replace: true });
  }, [params, setParams]);

  const hacer = async (accion: string, dicho: string) => {
    setOcupado(true);
    try {
      const r = await api<{ ok: boolean; msg?: string }>(`/api/respaldos/${accion}`, { method: 'POST' });
      toast(r.ok ? 'ok' : 'error', r.ok ? dicho : (r.msg ?? 'No se pudo.'));
      invalidar('/api/respaldos/');
    } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const quitar = async () => {
    const r = await confirmar({ title: '¿Desconectar OneDrive?', text: 'Los respaldos dejan de copiarse fuera del servidor. Lo que ya está en OneDrive se queda allá.', confirmButtonText: 'Desconectar' });
    if (r.isConfirmed) await hacer('nube-desconectar', 'OneDrive desconectado.');
  };

  if (!nube.disponible && !nube.conexion) {
    return <Aviso tono="info" titulo="Los respaldos solo están en el servidor">Para copiarlos también en OneDrive falta poner la app de Microsoft en el servidor.</Aviso>;
  }
  const aceptar = async () => {
    const r = await confirmar({ title: `¿Se borraron a propósito ${nf(nube.perdidos)} archivos?`, text: 'Si dices que sí, sus copias en OneDrive se borran a los 90 días. Si no los borraste tú, cancela: las copias se quedan y se pueden recuperar.', confirmButtonText: 'Sí, a propósito', confirmButtonColor: 'danger' });
    if (r.isConfirmed) await hacer('nube-aceptar-borrados', 'Anotado. Toca «Copiar ahora» para seguir.');
  };
  const mal = nube.reconectar || nube.atrasada || nube.perdidos > 0;
  return (
    <div data-onedrive={nube.conexion ? 'conectado' : 'sin-conectar'}>
      {nube.conexion ? (
        <Aviso tono={mal ? 'peligro' : nube.error ? 'aviso' : 'ok'} titulo={mal ? 'La copia en OneDrive no está al día' : 'Copia en OneDrive'} accion={
          <div className="flex flex-wrap gap-2">
            {nube.reconectar
              ? <Boton variante="primary" icono="link" onClick={() => setModal(true)}>Volver a conectar</Boton>
              : <Boton icono="cloud-upload" ocupado={nube.copiando || ocupado} disabled={nube.copiando || ocupado} onClick={() => void hacer('nube-copiar', 'Copia en curso. Puedes seguir trabajando.')}>{nube.copiando ? 'Copiando…' : 'Copiar ahora'}</Boton>}
            {nube.perdidos > 0 && <Boton icono="check" disabled={ocupado} onClick={() => void aceptar()}>Se borraron a propósito</Boton>}
            <Boton icono="link-2-off" disabled={ocupado} onClick={() => void quitar()}>Desconectar</Boton>
          </div>}>
          <span className="grid grid-cols-1 gap-2">
            <span className="min-w-0 wrap-anywhere">{nube.conexion.cuenta}</span>
            <span>{resumen(nube)}</span>
            {nube.error && <span>{nube.error}</span>}
          </span>
        </Aviso>
      ) : (
        <Aviso tono="aviso" titulo="Los respaldos solo están en el servidor" accion={<Boton variante="primary" icono="link" onClick={() => setModal(true)}>Conectar OneDrive</Boton>}>
          Si el servidor se daña, se pierden con él. Conecta el OneDrive de la clínica y cada día se copian ahí, cifrados, junto con las imágenes, los PDF y los demás archivos subidos.
        </Aviso>
      )}
      <ModalConectar abierto={modal} onCerrar={() => setModal(false)} />
    </div>
  );
}
