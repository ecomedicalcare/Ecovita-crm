import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Boton, Icono } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { refrescoFalloPorRed } from '@/lib/api';
import { telonAbrir } from '@/lib/telon';
import PaginaPos from '../PaginaPos';
import { equipoLocal } from './equipo';
import { cajeros, verificarPin, type CajeroLocal } from './pin';
import '../pos.css';
import './offline.css';

/**
 * Entrada al POS (pos-3). Con sesión y «Facturar», el POS de siempre. Sin sesión porque no hay internet, y con el equipo
 * activado, el cajero entra con su PIN de este equipo; si hay internet, va al inicio de sesión de siempre.
 */
function PinPos({ lista, onEntrar }: { lista: CajeroLocal[]; onEntrar: (c: { id: number; nombre: string }) => void }) {
  const [sel, setSel] = useState(lista.length === 1 ? lista[0]!.id : 0), [pin, setPin] = useState(''), [msg, setMsg] = useState(''), [oc, setOc] = useState(false);
  useEffect(() => void telonAbrir('.pos-pin h1'), []);
  const entrar = async (e?: React.FormEvent) => {
    e?.preventDefault(); if (!sel || pin.length < 4) return;
    setOc(true); const r = await verificarPin(sel, pin); setOc(false); setPin('');
    if (r.ok) onEntrar({ id: r.cajero.id, nombre: r.cajero.nombre }); else setMsg(r.motivo);
  };
  return (
    <main className="pos pos-pin">
      <form className="ck-card pos-pin__c" onSubmit={entrar}>
        <h1><Icono n="cloud-off" /> Punto de venta sin conexión</h1>
        <p className="ck-hint">No hay internet. Entra con tu PIN de este equipo: lo que cobres se sube solo cuando vuelva la conexión.</p>
        <div className="pos-pasos" role="radiogroup" aria-label="Cajero">
          {lista.map((c) => <button key={c.id} type="button" role="radio" aria-checked={sel === c.id} className={`pos-paso${sel === c.id ? ' is-on' : ''}`} onClick={() => { setSel(c.id); setMsg(''); }}>{c.nombre}</button>)}
        </div>
        <input className="ck-input pos-pin__n" type="password" inputMode="numeric" autoComplete="off" maxLength={8} autoFocus placeholder="PIN" aria-label="PIN"
          value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setMsg(''); }} />
        {msg && <p className="ck-hint pos-aviso" role="alert">{msg}</p>}
        <Boton variante="primary" icono="log-in" ocupado={oc} disabled={!sel || pin.length < 4 || oc} onClick={() => void entrar()}>Entrar</Boton>
        <Link to="/login" state={{ desde: '/pos' }} className="ck-hint">Volvió el internet: entrar con mi usuario</Link>
      </form>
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
