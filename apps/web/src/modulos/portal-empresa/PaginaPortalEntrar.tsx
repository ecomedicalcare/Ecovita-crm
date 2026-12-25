import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Aviso } from '@/components/ecognia/Bloques';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { canjear, entrar } from './api';
import { HojaPortal, VIDRIO_PORTAL } from './Hoja';

/**
 * Entrar al portal de la empresa (empresas-7): sin contraseña. Con ?t= (el enlace del correo) abre la sesión y pasa al
 * portal; sin él, se escribe el correo y llega un enlace nuevo. La respuesta no dice si el correo tiene cuenta.
 */
export default function PaginaPortalEntrar() {
  const [sp] = useSearchParams(), nav = useNavigate(), t = sp.get('t') ?? '';
  const [correo, setCorreo] = useState(''), [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<{ tono: 'ok' | 'peligro'; texto: string } | null>(null);
  const hecho = useRef(false);
  useEffect(() => {
    if (!t || hecho.current) return;
    hecho.current = true; // el enlace es de un solo uso: StrictMode no debe gastarlo dos veces
    canjear(t).then(() => nav('/portal-empresa', { replace: true })).catch((e) => { setMsg({ tono: 'peligro', texto: (e as Error).message }); nav('/portal-empresa/entrar', { replace: true }); });
  }, [t, nav]);
  const pedir = async () => {
    setMsg(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) return setMsg({ tono: 'peligro', texto: 'Escribe tu correo.' });
    setOcupado(true);
    try { setMsg({ tono: 'ok', texto: (await entrar(correo.trim())).mensaje }); } catch (e) { setMsg({ tono: 'peligro', texto: (e as Error).message }); } finally { setOcupado(false); }
  };
  return (
    <HojaPortal titulo="Portal de empresas">
      <section className={cn(VIDRIO_PORTAL, 'grid gap-4 p-5 sm:p-7 animable:animate-entra')} aria-labelledby="portal-titulo">
        <div className="grid justify-items-center gap-2 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-marca/12 text-marca"><Icono n="building-2" /></span>
          <h1 id="portal-titulo" className="m-0 text-xl font-bold tracking-tight">Portal de empresas</h1>
          <p className="m-0 text-sm text-muted-foreground">Nómina, certificados de aptitud, cotizaciones y facturas de tu empresa.</p>
        </div>
        {t && !msg ? <p className="m-0 flex items-center justify-center gap-2 text-sm text-muted-foreground" aria-busy="true"><Spinner /> Abriendo tu sesión…</p>
          : <form className="grid gap-3" noValidate onSubmit={(x) => { x.preventDefault(); void pedir(); }}>
              <label className="ck-field m-0"><span className="ck-label">Tu correo de trabajo</span>
                <input className="ck-input w-full" type="email" inputMode="email" autoComplete="email" maxLength={200} required autoFocus
                  value={correo} onChange={(x) => setCorreo(x.target.value)} placeholder="rrhh@empresa.com" /></label>
              <Button type="submit" size="lg" className="w-full" disabled={ocupado}>{ocupado ? <Spinner /> : <Icono n="send" />} Enviarme el enlace</Button>
              <p className="m-0 text-center text-xs text-muted-foreground">Sin contraseña: te llega un enlace de un solo uso que vence en 15 minutos.</p>
            </form>}
        {msg && <Aviso tono={msg.tono}>{msg.texto}</Aviso>}
      </section>
    </HojaPortal>
  );
}
