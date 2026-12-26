import { useState } from 'react';
import { Boton, Campo, Icono } from '@/kit';
import * as api from '../api';
import { AYUDA, RES_MAL, RES_OK } from '../clases';
import { PROBAR, PROBAR_FILA, PROBAR_TITULO } from './clases';

const NOMBRE = { email: 'correo', whatsapp: 'WhatsApp', sms: 'SMS' } as const;

/** «Probar el canal» (mejora de Carlos): envía una prueba real y explica en palabras por qué falló, si falla. */
export function Probar({ canal, para0 = '', pide, aviso }: { canal: 'email' | 'whatsapp' | 'sms'; para0?: string; pide: 'correo' | 'telefono' | 'nada'; aviso?: string }) {
  const [para, setPara] = useState(para0), [r, setR] = useState<{ ok: boolean; txt: string } | null>(null), [ocupado, setOcupado] = useState(false);
  const probar = async () => {
    setOcupado(true); setR(null);
    try { const x = await api.probarCanal(canal, para); setR({ ok: x.ok, txt: x.ok ? x.detalle ?? 'Enviado.' : x.error ?? 'No se pudo enviar.' }); }
    catch (e) { setR({ ok: false, txt: (e as Error).message }); } finally { setOcupado(false); }
  };
  return (
    <div className={PROBAR}>
      <span className={PROBAR_TITULO}><Icono n="flask-conical" /> Probar el canal <em>· {NOMBRE[canal]}</em></span>
      <div className={PROBAR_FILA}>
        {pide !== 'nada' && <Campo type={pide === 'correo' ? 'email' : 'tel'} value={para} placeholder={pide === 'correo' ? 'correo@ejemplo.com (vacío = el del administrador)' : '+1 809 000 0000'}
          aria-label={pide === 'correo' ? 'Correo para la prueba' : 'Número para la prueba'} onChange={(e) => setPara(e.target.value)} />}
        <Boton variante="soft" icono="send" ocupado={ocupado} onClick={() => void probar()}>Enviar prueba</Boton>
      </div>
      {aviso && <small className={AYUDA}>{aviso}</small>}
      {r && <p className={r.ok ? RES_OK : RES_MAL} role="status"><Icono n={r.ok ? 'circle-check' : 'circle-x'} /><span>{r.ok ? <><b>¡Funciona!</b> {r.txt}</> : r.txt}</span></p>}
    </div>
  );
}
