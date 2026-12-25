import { useState } from 'react';
import type { ClaveNueva } from '@ecovita/shared';
import { Boton, Campo, Modal, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/**
 * Clave de recuperación de los respaldos (res-1): se ve una sola vez y no se guarda en el servidor. Se activa después de
 * escribir su último grupo, para no empezar a cifrar con una clave que nadie anotó.
 */
function bajarTexto(k: ClaveNueva) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`Clave de recuperación de los respaldos de Ecognia\nClave ${k.huella}, creada el ${new Date().toLocaleDateString('es-DO')}\n\n${k.recuperacion}\n\nSin esta clave los respaldos no se pueden abrir. Guárdala fuera de Ecognia y no la compartas.\n`], { type: 'text/plain' }));
  a.download = `ecognia-clave-${k.huella}.txt`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function ModalClave({ abierto, hayClave, onCerrar }: { abierto: boolean; hayClave: boolean; onCerrar: () => void }) {
  const [k, setK] = useState<ClaveNueva | null>(null), [final, setFinal] = useState(''), [pwd, setPwd] = useState(''), [ocupado, setOcupado] = useState(false);
  const cerrar = () => { setK(null); setFinal(''); setPwd(''); onCerrar(); };
  const hacer = async (fn: () => Promise<void>) => {
    setOcupado(true);
    try { await fn(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const generar = () => hacer(async () => setK(await api<ClaveNueva>('/api/respaldos/clave-nueva', { method: 'POST' })));
  const activar = () => hacer(async () => {
    await api('/api/respaldos/activar-clave', { method: 'POST', body: JSON.stringify({ publica: k!.publica, password: pwd }) });
    toast('ok', 'Clave activada. Desde ahora la base se respalda cada madrugada.');
    invalidar('/api/respaldos/');
    cerrar();
  });
  const copiar = async () => {
    try { await navigator.clipboard.writeText(k!.recuperacion); toast('ok', 'Clave copiada.'); } catch { toast('warn', 'No se pudo copiar: selecciónala y cópiala a mano.'); }
  };
  const coincide = !!k && final.trim().toUpperCase() === k.recuperacion.slice(-5);

  return (
    <Modal abierto={abierto} onCerrar={cerrar} icono="key-round" titulo={k ? 'Guarda la clave de recuperación' : hayClave ? 'Cambiar la clave' : 'Crear la clave de recuperación'} tamano="sm"
      pie={k ? <Boton variante="primary" icono="check" ocupado={ocupado} disabled={!coincide || !pwd || ocupado} onClick={() => void activar()}>Ya la guardé, activar</Boton>
        : <Boton variante="primary" icono="key-round" ocupado={ocupado} disabled={ocupado} onClick={() => void generar()}>Mostrar la clave</Boton>}>
      {k ? (
        <div className="grid gap-6">
          <div className="grid gap-4">
            <p className="m-0">Esta es la única vez que se muestra. Guárdala en tu gestor de contraseñas o en un papel bajo llave.</p>
            <code className="block rounded-md border border-border bg-muted p-4 text-center font-mono text-sm break-words select-all" data-clave-recuperacion>{k.recuperacion}</code>
            <div className="flex flex-wrap gap-2">
              <Boton icono="copy" onClick={() => void copiar()}>Copiar</Boton>
              <Boton icono="download" onClick={() => bajarTexto(k)}>Descargar</Boton>
            </div>
          </div>
          <div className="grid gap-4">
          <Campo etiqueta="Escribe el último grupo de 5 letras" obligatorio value={final} maxLength={5} autoComplete="off" autoCapitalize="characters" spellCheck={false}
            onChange={(e) => setFinal(e.target.value)} ayuda="Así confirmas que la guardaste." />
          <Campo etiqueta="Tu contraseña de Ecognia" type="password" obligatorio value={pwd} maxLength={200} autoComplete="current-password" onChange={(e) => setPwd(e.target.value)} />
          <p className="m-0 text-sm text-muted-foreground">Si sale un error al activar, no botes esta clave: vuelve a intentarlo aquí mismo.</p>
          </div>
        </div>
      ) : (
        <div className="grid gap-4">
          <p className="m-0">Los respaldos llevan datos de pacientes, por eso van cifrados. Solo se abren con esta clave.</p>
          <Aviso tono="aviso">Si se pierde, nadie puede abrir los respaldos, tampoco Ecognia.</Aviso>
          {!window.isSecureContext && <Aviso tono="peligro" titulo="Esta conexión no es segura">Ecognia todavía se abre sin HTTPS y la clave viaja sin cifrar. Hazlo desde una red de confianza, nunca en un Wi-Fi público, y cambia la clave cuando haya HTTPS.</Aviso>}
          {hayClave && <p className="m-0 text-sm text-muted-foreground">Los respaldos ya hechos se siguen abriendo con la clave anterior: no la botes.</p>}
        </div>
      )}
    </Modal>
  );
}
