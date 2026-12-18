import { useEffect, useRef, useState } from 'react';
import { NOMBRE_MARCA, type KioscoEstado, type TipoMarca } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Boton, Icono, Vacio, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { APOYO, BLOQUE, TITULO } from '../../nomina/clases';
import { fotoReducida } from '../sensores';
import { CLAVE_KIOSCO, datosKiosco, estadoKiosco, guardarSede, marcarKiosco, sedeGuardada } from './api';
import { TecladoPin } from './TecladoPin';

// hon-4c2b (ESP-hon4c2-004): el kiosco es una tableta en la pared; 48 px de alto también con mouse (regla E5).
const ALTO = 'h-12';

/**
 * Kiosco de ponche (pon-2b, D5): la tableta de recepción con el permiso «Kiosco de ponche». La persona toca su nombre, pone
 * su PIN, se toma la foto y marca. Sin actividad por un minuto vuelve sola a la lista, y el PIN nunca queda a la vista.
 */
const ICONO: Record<TipoMarca, string> = { entrada: 'log-in', almuerzo: 'coffee', regreso: 'undo-2', salida: 'log-out' };
type Persona = { id: number; nombre: string };

export function PaginaKiosco() {
  const { datos: d, error } = useConsulta(CLAVE_KIOSCO, datosKiosco);
  const [sede, setSede] = useState(sedeGuardada);
  const [q, setQ] = useState('');
  const [quien, setQuien] = useState<Persona | null>(null);
  const [pin, setPin] = useState('');
  const [estado, setEstado] = useState<KioscoEstado | null>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const camara = useRef<HTMLInputElement>(null);
  const volver = () => { setQuien(null); setPin(''); setEstado(null); setFoto(null); setQ(''); };

  // Sin actividad, vuelve a la lista para que el siguiente no marque por el anterior
  useEffect(() => {
    if (!quien) return;
    const t = window.setTimeout(volver, 60_000);
    return () => window.clearTimeout(t);
  }, [quien, pin, estado, foto]);

  const verificar = async (p: string) => {
    setOcupado(true);
    try { setEstado(await estadoKiosco(quien!.id, p)); } catch (e) { toast('error', (e as Error).message); setPin(''); } finally { setOcupado(false); }
  };
  const marcar = async (tipo: TipoMarca) => {
    if (!foto) { toast('warn', 'Primero tómate la foto.'); return; }
    setOcupado(true);
    try { const r = await marcarKiosco({ empleado_id: quien!.id, pin, tipo, sucursal_id: sede!, foto }); toast(r.repetida ? 'info' : 'ok', r.mensaje); volver(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const tomarFoto = async (f: File | undefined) => {
    if (!f) return;
    try { setFoto(await fotoReducida(f)); } catch { toast('error', 'No se pudo leer la foto.'); }
  };
  const nombreSede = d?.sedes.find((s) => s.id === sede)?.nombre;
  const lista = d?.personas.filter((p) => p.nombre.toLowerCase().includes(q.trim().toLowerCase())) ?? [];

  return (
    <div className="ck-page ck-apilado">
      <header className="ck-header">
        <div>
          <h1 className="ck-title"><span className="ck-title__ico"><Icono n="tablet" /></span> Kiosco de ponche</h1>
          <p className="ck-sub">{nombreSede ? `${nombreSede} · toca tu nombre, pon tu PIN y tómate la foto.` : 'Elige la sede de esta tableta para empezar.'}</p>
        </div>
        {nombreSede && !quien && <Boton variante="ghost" icono="map-pin" onClick={() => { guardarSede(null); setSede(null); }}>Cambiar sede</Boton>}
      </header>
      {error && !d && <Aviso tono="peligro">{error}</Aviso>}
      {d && !nombreSede && <section className={cn(BLOQUE, 'gap-6')} aria-label="Sede del kiosco">
        <h2 className={TITULO}><Icono n="map-pin" /> ¿En qué sede está esta tableta?</h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {d.sedes.map((s) => <Boton key={s.id} tamano="lg" variante="soft" className={ALTO} onClick={() => { guardarSede(s.id); setSede(s.id); }}>{s.nombre}</Boton>)}
        </div>
      </section>}
      {d && nombreSede && !quien && <section className={cn(BLOQUE, 'gap-6')} aria-label="¿Quién marca?">
        <input className="ck-input" type="search" placeholder="Busca tu nombre" aria-label="Busca tu nombre" value={q} onChange={(e) => setQ(e.target.value)} />
        {lista.length ? <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {lista.map((p) => <Boton key={p.id} tamano="lg" variante="soft" icono="user-round" className={cn(ALTO, 'justify-start')} onClick={() => setQuien(p)}>{p.nombre}</Boton>)}
        </div> : <Vacio icono="users-round" titulo={d.personas.length ? 'Nadie con ese nombre' : 'Nadie tiene PIN todavía'}
          detalle={d.personas.length ? undefined : 'Cada persona pone su PIN en «Ponchar» desde su teléfono.'} />}
      </section>}
      {quien && <section className={cn(BLOQUE, 'items-center gap-6 text-center')} aria-label={`Marcar de ${quien.nombre}`}>
        <div className="flex flex-col gap-2">
          <h2 className="text-xl font-semibold">{estado ? `Hola, ${estado.nombre}` : quien.nombre}</h2>
          <p className={APOYO}>{estado ? 'Tómate la foto y toca lo que vas a marcar.' : 'Pon tu PIN de 6 números.'}</p>
        </div>
        {!estado ? <TecladoPin pin={pin} onCambiar={setPin} onListo={(p) => void verificar(p)} ocupado={ocupado} /> : <>
          <input ref={camara} type="file" accept="image/*" capture="user" className="sr-only" tabIndex={-1} aria-hidden="true"
            onChange={(e) => { void tomarFoto(e.target.files?.[0]); e.target.value = ''; }} />
          <Boton tamano="lg" className={ALTO} variante={foto ? 'ghost' : 'primary'} icono={foto ? 'circle-check' : 'camera'} onClick={() => camara.current?.click()}>
            {foto ? 'Foto lista (tocar para repetir)' : 'Tomarme la foto'}</Boton>
          <div className="grid w-full max-w-md grid-cols-1 gap-2">
            {estado.permitidas.map((t) => <Boton key={t} tamano="lg" className={ALTO} variante={foto && t === estado.permitidas[0] ? 'primary' : 'soft'} icono={ICONO[t]} disabled={!foto || ocupado}
              ocupado={ocupado} onClick={() => void marcar(t)}>Marcar {NOMBRE_MARCA[t].toLowerCase()}</Boton>)}
          </div>
        </>}
        <Boton variante="ghost" icono="arrow-left" onClick={volver}>No soy yo</Boton>
      </section>}
    </div>
  );
}
