import { useRef, useState } from 'react';
import type { EstadoEcf } from '@ecovita/shared';
import { Alternar, Boton, Campo, Icono, Rotulo, confirmar, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import type { Seccion } from '../../secciones/useSeccion';
import * as api from './api';
import { AYUDA, CAMPOS, SUBTITULO } from '../../clases';
import { AVISO, caja } from './clases';

/**
 * Paso 3 del asistente: directo → el certificado .p12 / .pfx con su clave (se abre en el servidor para comprobarlo y
 * queda cifrado); proveedor → sus datos (URL, rutas, cómo autentica) y la clave de la API (cifrada, nunca se muestra).
 */
export function Certificado({ e, recargar }: { e: EstadoEcf; recargar: () => void }) {
  const [archivo, setArchivo] = useState<File | null>(null), [clave, setClave] = useState(''), [oc, setOc] = useState(false), ref = useRef<HTMLInputElement>(null);
  const subir = async () => {
    if (!archivo) return;
    setOc(true);
    try { toast('ok', (await api.subirCertificado(archivo, clave)).mensaje); setArchivo(null); setClave(''); recargar(); } catch (x) { toast('error', (x as Error).message); } finally { setOc(false); }
  };
  const quitar = async () => { if ((await confirmar({ title: '¿Quitar el certificado?', text: 'Hasta subir otro no se podrá firmar ni verificar.', confirmButtonText: 'Quitar' })).isConfirmed) { toast('ok', (await api.quitar('certificado')).mensaje); recargar(); } };
  const c = e.certificado;
  return <>
    {c ? <div className={caja(c.dias <= 30 ? 'ojo' : 'ok')}>
      <Icono n="file-badge" /><span><b>{c.titular}</b><small>{[c.emisor, c.rnc && `Cédula/RNC ${c.rnc}`, `vence ${c.hasta.slice(0, 10)} (${c.dias} días)`].filter(Boolean).join(' · ')}</small></span>
      <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void quitar()}>Quitar</Boton></div>
      : e.certificado_error ? <p className={cn(AVISO, 'text-destructive-texto')}><Icono n="triangle-alert" /> {e.certificado_error}</p> : <p className={AYUDA}>Todavía no has subido el certificado.</p>}
    <div className={cn(CAMPOS, 'w-full')}>
      <div className="flex min-w-0 flex-col items-start gap-2"><Rotulo>{c ? 'Reemplazar certificado' : 'Certificado (.p12 o .pfx)'}</Rotulo>
        <Boton variante="ghost" icono="upload" onClick={() => ref.current?.click()}>{archivo ? archivo.name : 'Elegir archivo'}</Boton>
        <input ref={ref} type="file" accept=".p12,.pfx" hidden onChange={(x) => setArchivo(x.target.files?.[0] ?? null)} /></div>
      <Campo etiqueta="Clave del certificado" type="password" autoComplete="new-password" value={clave} onChange={(x) => setClave(x.target.value)} placeholder="La que te dio la entidad certificadora" />
    </div>
    <Boton variante="primary" icono="shield-check" ocupado={oc} disabled={!archivo || oc} onClick={() => void subir()}>Comprobar y guardar el certificado</Boton>
    <p className={AYUDA}>Se abre en el servidor para comprobar la clave y la vigencia; se guarda cifrado y nunca se descarga ni se muestra.</p>
  </>;
}

export function Proveedor({ s, e, recargar }: { s: Seccion; e: EstadoEcf; recargar: () => void }) {
  const [clave, setClave] = useState(''), [oc, setOc] = useState(false);
  const campo = (k: string, l: string, ph = '') => <Campo etiqueta={<>{l}</>} value={s.b<string>(k)} placeholder={ph} onChange={(x) => s.poner(k, x.target.value.trim())} />;
  const guardar = async () => { setOc(true); try { toast('ok', (await api.claveApi(clave)).mensaje); setClave(''); recargar(); } catch (x) { toast('error', (x as Error).message); } finally { setOc(false); } };
  return <>
    <div className={cn(CAMPOS, 'w-full')}>
      {campo('ecf_prov_nombre', 'Proveedor', 'Alanube, Digifact, DigiFirma…')}
      {campo('ecf_prov_url', 'URL base de su API', 'https://api.proveedor.com/v1')}
      <div className="flex min-w-0 flex-col gap-2"><Rotulo>Cómo se envía la clave</Rotulo><Alternar etiqueta="Autenticación" valor={s.b<string>('ecf_prov_auth')} onCambiar={(v) => s.poner('ecf_prov_auth', v)}
        opciones={[{ valor: 'bearer', etiqueta: 'Authorization: Bearer' }, { valor: 'header', etiqueta: 'Cabecera propia' }]} /></div>
      {s.b<string>('ecf_prov_auth') === 'header' ? campo('ecf_prov_auth_header', 'Nombre de la cabecera', 'X-Api-Key') : <span />}
      {campo('ecf_prov_ruta_prueba', 'Ruta para probar la conexión', '/status')}
      {campo('ecf_prov_ruta_emitir', 'Ruta para emitir', '/documents')}
      {campo('ecf_prov_ruta_estado', 'Ruta para consultar el estado', '/documents/{id}')}
    </div>
    <h4 className={cn(SUBTITULO, 'flex items-center gap-2 [&_svg]:size-4')}><Icono n="key-round" /> Clave de la API {e.clave_api && <Insignia tono="ok">Guardada</Insignia>}</h4>
    <div className="flex w-full min-w-0 flex-wrap items-end gap-2"><Campo className="min-w-0 flex-1 basis-64" type="password" autoComplete="new-password" value={clave} onChange={(x) => setClave(x.target.value)} placeholder={e.clave_api ? 'Escribe una nueva para reemplazarla' : 'Pega la clave que te dio el proveedor'} aria-label="Clave de la API" />
      <Boton variante="primary" icono="save" ocupado={oc} disabled={clave.trim().length < 8 || oc} onClick={() => void guardar()}>Guardar clave</Boton></div>
    <p className={AYUDA}>Las rutas y la forma de autenticar las da la documentación de tu proveedor. La clave se guarda cifrada y no se vuelve a mostrar.</p>
  </>;
}
