import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Boton, Icono, Tarjeta } from '@/kit';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/auth/AuthContext';
import { refrescoFalloPorRed } from '@/lib/api';
import { telonAbrir } from '@/lib/telon';
import PaginaPos from '../PaginaPos';
import { equipoLocal } from './equipo';
import { cajeros, verificarPin, type CajeroLocal } from './pin';
import { AVISO, PASOS, Paso } from '../piezas';
import '@/estilos/modulos-propios.css';

/**
 * Entrada al POS (pos-3). Con sesión y «Facturar», el POS de siempre. Sin sesión porque no hay internet, y con el equipo
 * activado, el cajero entra con su PIN de este equipo; si hay internet, va al inicio de sesión de siempre.
 */
function PinPos({ lista, onEntrar }: { lista: CajeroLocal[]; onEntrar: (c: { id: number; nombre: string }) => void }) {
  const [sel, setSel] = useState(lista.length === 1 ? lista[0]!.id : 0), [pin, setPin] = useState(''), [msg, setMsg] = useState(''), [oc, setOc] = useState(false);
  useEffect(() => void telonAbrir('[data-telon-pos]'), []);
  const entrar = async (e?: React.FormEvent) => {
    e?.preventDefault(); if (!sel || pin.length < 4) return;
    setOc(true); const r = await verificarPin(sel, pin); setOc(false); setPin('');
    if (r.ok) onEntrar({ id: r.cajero.id, nombre: r.cajero.nombre }); else setMsg(r.motivo);
  };
  return (
    <main className="grid min-h-dvh place-items-center bg-background p-4 text-foreground">
      <form onSubmit={entrar} className="w-full max-w-md"><Tarjeta clase="gap-4">
        <h1 data-telon-pos className="m-0 flex items-center gap-2 text-xl font-bold [&>svg]:text-primary"><Icono n="cloud-off" /> Punto de venta sin conexión</h1>
        <p className="m-0 text-sm text-muted-foreground">No hay internet. Entra con tu PIN de este equipo: lo que cobres se sube solo cuando vuelva la conexión.</p>
        <div className={PASOS} role="radiogroup" aria-label="Cajero">
          {lista.map((c) => <Paso key={c.id} role="radio" aria-checked={sel === c.id} on={sel === c.id} onClick={() => { setSel(c.id); setMsg(''); }}>{c.nombre}</Paso>)}
        </div>
        <Input className="pos-pin min-h-14 text-center text-2xl" type="password" inputMode="numeric" autoComplete="off" maxLength={8} autoFocus placeholder="PIN" aria-label="PIN"
          value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setMsg(''); }} />
        {msg && <p className={AVISO} role="alert">{msg}</p>}
        <Boton variante="primary" icono="log-in" ocupado={oc} disabled={!sel || pin.length < 4 || oc} onClick={() => void entrar()}>Entrar</Boton>
        <Link to="/login" state={{ desde: '/pos' }} className="text-center text-sm font-semibold text-primary hover:underline dark:text-primary-claro">Volvió el internet: entrar con mi usuario</Link>
      </Tarjeta></form>
    </main>
  );
}

export default function EntradaPos() {
  const { estado, puede } = useAuth();
  const [lista, setLista] = useState<CajeroLocal[] | null>(null), [cajero, setCajero] = useState<{ id: number; nombre: string } | null>(null);
  useEffect(() => {
    if (estado !== 'anonimo') return;
    const sinRed = !navigator.onLine || refrescoFalloPorRed();
    void Promise.all([equipoLocal(), cajeros()]).then(([e, cs]) => setLista(e && sinRed ? cs : [])).catch(() => setLista([]));
  }, [estado]);
  if (estado === 'autenticado') return puede('puede_crear_facturas') ? <PaginaPos /> : <Navigate to="/" replace />;
  if (estado === 'cargando' || lista === null) return null;
  if (cajero) return <PaginaPos sinSesion={cajero} />;
  if (lista.length) return <PinPos lista={lista} onEntrar={setCajero} />;
  return <Navigate to="/login" replace state={{ desde: '/pos' }} />;
}
