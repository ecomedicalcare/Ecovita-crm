import { useState } from 'react';
import { NOMBRE_CHAT, guardarCanalSchema, type CanalChat, type PanelCanales } from '@ecovita/shared';
import { Boton, BotonIcono, Campo, CampoNumero, Interruptor, Modal, toast } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { copiarTexto } from '@/lib/portapapeles';
import * as api from './api';

const PASOS: Record<CanalChat, readonly string[]> = {
  whatsapp: [
    'Consigue un número solo para la recepcionista. Ese número deja de usarse en la app de WhatsApp del celular.',
    'En Meta for Developers crea una app de tipo negocio y agrégale WhatsApp con ese número.',
    'En Configuración de la API copia el identificador del número. En la configuración del negocio crea un usuario del sistema con un token que no venza.',
    'En WhatsApp › Configuración pega la dirección y la clave de verificación de abajo, y suscribe «messages».',
  ],
  instagram: [
    'Tu Instagram tiene que ser una cuenta profesional. En su app activa el permiso para que otras herramientas lean los mensajes.',
    'En Meta for Developers agrega Instagram a tu app y genera el token de tu cuenta.',
    'En el webhook de Instagram pega la dirección y la clave de verificación de abajo, y suscribe «messages».',
    'Pon la app en modo activo: en modo de desarrollo solo contesta a quienes tienen un rol en ella.',
  ],
  messenger: [
    'Necesitas ser administrador de la página de Facebook de la clínica. Apaga sus respuestas automáticas en Meta Business Suite: si contestan ellas, la recepcionista se calla.',
    'En Meta for Developers agrega Messenger a tu app.',
    'En el webhook de Messenger pega la dirección y la clave de verificación de abajo.',
    'En la configuración de la API de Messenger conecta tu página y genera su token con los permisos pages_messaging y pages_manage_metadata.',
    'Pon la app en modo activo: en modo de desarrollo solo contesta a quienes tienen un rol en ella.',
  ],
};
const GUIA: Record<CanalChat, string> = { messenger: 'https://developers.facebook.com/documentation/business-messaging/messenger-platform/get-started',
  whatsapp: 'https://developers.facebook.com/docs/whatsapp/cloud-api/get-started', instagram: 'https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login' };

function Copiable({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  const copiar = async () => { try { await copiarTexto(valor); toast('ok', 'Copiado.'); } catch { toast('info', 'Selecciónalo y cópialo a mano.'); } };
  return (
    <div className="flex min-w-0 items-end gap-2">
      <Campo etiqueta={etiqueta} className="flex-1" readOnly value={valor} onFocus={(e) => e.target.select()} />
      <BotonIcono icono="copy" etiqueta={`Copiar ${etiqueta.toLowerCase()}`} className="pointer-coarse:size-12" onClick={() => void copiar()} />
    </div>
  );
}

/** eco-8b · Conecta un canal con Meta. Al encenderlo, el servidor comprueba el token antes de guardarlo. */
export function ModalCanal({ canal, d, onCerrar }: { canal: CanalChat; d: PanelCanales; onCerrar: () => void }) {
  const x = d.canales[canal], wa = canal === 'whatsapp', nombre = NOMBRE_CHAT[canal];
  const [activo, setActivo] = useState(x.activo), [numero, setNumero] = useState(x.numero), [negocio, setNegocio] = useState(x.negocio), [token, setToken] = useState(''), [secreto, setSecreto] = useState(''), [tope, setTope] = useState(String(d.tope));
  const [e, setE] = useState<Record<string, string>>({}), [ocupado, setOcupado] = useState(false);
  const guardar = async () => {
    const v = guardarCanalSchema.safeParse({ canal, activo, numero, negocio, token, secreto, tope: tope === '' ? Number.NaN : Number(tope) });
    if (!v.success) return setE(Object.fromEntries(v.error.issues.map((i) => [String(i.path[0]), i.path[0] === 'tope' && tope === '' ? 'Escribe un número.' : i.message])));
    setOcupado(true); setE({});
    try { toast('ok', await api.guardarCanal(v.data)); onCerrar(); }
    catch (err) { const campo = err instanceof ErrorApi ? err.codigo : ''; setE({ [campo && ['numero', 'negocio', 'token', 'secreto', 'tope'].includes(campo) ? campo : 'general']: (err as Error).message }); }
    finally { setOcupado(false); }
  };
  const guardada = (si: boolean, o: 'o' | 'a') => (si ? `Guardad${o}. Escribe otr${o} para cambiarl${o}.` : undefined);
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Conectar ${nombre}`} icono="message-circle" onSubmit={(ev) => { ev.preventDefault(); void guardar(); }}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <div className="flex flex-col gap-6">
        <div className="pointer-coarse:*:min-h-12"><Interruptor checked={activo} onChange={(ev) => setActivo(ev.target.checked)} etiqueta={`La recepcionista contesta por ${nombre}`} /></div>
        <div className="flex flex-col gap-2">
          <ol className="m-0 flex list-decimal flex-col gap-2 pl-6 text-sm">{PASOS[canal].map((p) => <li key={p}>{p}</li>)}</ol>
          <a className="inline-flex items-center self-start text-sm pointer-coarse:min-h-12 text-primary underline dark:text-primary-claro underline-offset-4" href={GUIA[canal]} target="_blank" rel="noopener noreferrer">Abrir la guía de Meta</a>
        </div>
        <Copiable etiqueta="Dirección del webhook" valor={d.webhook} />
        <Copiable etiqueta="Clave de verificación" valor={d.verificar} />
        {wa && <Campo etiqueta="Identificador del número" inputMode="numeric" maxLength={20} autoComplete="off" value={numero} error={e.numero} ayuda="Lo da Meta. No es el número de teléfono." onChange={(ev) => setNumero(ev.target.value.trim())} />}
        {wa && <Campo etiqueta="Identificador de la cuenta de WhatsApp Business" inputMode="numeric" maxLength={25} autoComplete="off" value={negocio} error={e.negocio} ayuda="Opcional. Con él se usan los mensajes aprobados por Meta para escribir después de 24 horas. El token necesita el permiso whatsapp_business_management." onChange={(ev) => setNegocio(ev.target.value.trim())} />}
        <Campo etiqueta="Token de acceso" type="password" autoComplete="new-password" spellCheck={false} maxLength={1000} value={token} error={e.token} placeholder={guardada(x.con_token, 'o')} ayuda={canal === 'instagram' ? 'Se guarda cifrado y se renueva solo cada mes.' : 'Se guarda cifrado y no vuelve a verse.'} onChange={(ev) => setToken(ev.target.value)} />
        <Campo etiqueta="Clave secreta de la app" type="password" autoComplete="new-password" spellCheck={false} maxLength={1000} value={secreto} error={e.secreto} placeholder={guardada(x.con_secreto, 'a')} ayuda="Con ella se comprueba que cada mensaje viene de Meta." onChange={(ev) => setSecreto(ev.target.value)} />
        {wa && <CampoNumero etiqueta="Mensajes al mes" valor={tope} onCambiar={setTope} min={0} max={100_000} error={e.tope} ayuda="Al llegar, la recepcionista se calla y los mensajes esperan en Conversaciones. Meta regala los primeros 1,000." />}
        {e.general && <p role="alert" className="m-0 text-sm text-destructive-texto">{e.general}</p>}
      </div>
    </Modal>
  );
}
