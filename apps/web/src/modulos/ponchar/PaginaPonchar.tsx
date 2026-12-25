import { useEffect, useRef, useState } from 'react';
import { NOMBRE_MARCA, type MarcarEntrada, type TipoMarca } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { cn } from '@/lib/utils';
import { Boton, Icono, Vacio, toast } from '@/kit';
import { esSinInternet } from './sinInternet';
import { invalidar, useConsulta } from '@/lib/consulta';
import { APOYO, BLOQUE, TITULO } from '../nomina/clases';
import { CLAVE_MIO, enviarMarca, llaveDispositivo, mio, nombreDispositivo } from './api';
import { enCola, enviarCola, ponerEnCola } from './cola';
import { MisMarcas } from './MisMarcas';
import { ModalCorreccion } from './ModalCorreccion';
import { ModalPin } from './ModalPin';
import { fotoReducida, ubicacion } from './sensores';

/**
 * Ponchar (pon-2a, docs/propuesta-ponche.md): la persona marca su entrada, almuerzo, regreso y salida desde su teléfono,
 * dentro de la geocerca de su sede. Solo muestra los botones que tocan ahora. Sin internet, la marca espera en el teléfono.
 */
const ICONO: Record<TipoMarca, string> = { entrada: 'log-in', almuerzo: 'coffee', regreso: 'undo-2', salida: 'log-out' };
// BTN-007: las marcas de ayer llevan el día, para no confundirlas con las de hoy
const hora = (h: string) => {
  const d = new Date(`${h}:00`);
  const t = d.toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? t : `${d.toLocaleDateString('es-DO', { weekday: 'short', day: 'numeric' })}, ${t}`;
};

export function PaginaPonchar() {
  const { datos: d, error } = useConsulta(CLAVE_MIO, mio);
  const [ocupado, setOcupado] = useState<TipoMarca | null>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [corregir, setCorregir] = useState(false);
  const [pin, setPin] = useState(false);
  const [pendientes, setPendientes] = useState(enCola().length);
  const archivo = useRef<HTMLInputElement>(null);

  // Al volver la conexión (o al abrir la página) se mandan las marcas que esperaban en el teléfono
  useEffect(() => {
    const mandar = async () => {
      if (!enCola().length || !navigator.onLine) return;
      const r = await enviarCola();
      setPendientes(enCola().length);
      if (r.enviadas) toast('ok', `${r.enviadas === 1 ? 'Se envió 1 marca' : `Se enviaron ${r.enviadas} marcas`} hechas sin internet.`);
      for (const m of r.rechazos) toast('error', m);
    };
    void mandar();
    window.addEventListener('online', mandar);
    return () => window.removeEventListener('online', mandar);
  }, []);

  const marcar = async (tipo: TipoMarca) => {
    setOcupado(tipo);
    let m: MarcarEntrada | null = null;
    try {
      const u = await ubicacion();
      m = { tipo, ...u, dispositivo: llaveDispositivo(), nombre_dispositivo: nombreDispositivo(), foto, fuera_linea: false, hora_equipo: null };
      const r = await enviarMarca(m);
      toast(r.repetida ? 'info' : 'ok', r.mensaje); setFoto(null);
    } catch (e) {
      if (m && esSinInternet(e)) {
        ponerEnCola(m); setPendientes(enCola().length); invalidar(CLAVE_MIO);
        toast('warn', `Sin internet: ${NOMBRE_MARCA[tipo].toLowerCase()} quedó guardada en este teléfono y se enviará sola.`);
      } else toast('error', (e as Error).message);
    } finally { setOcupado(null); }
  };
  const elegirFoto = async (f: File | undefined) => {
    if (!f) return;
    try { setFoto(await fotoReducida(f)); } catch { toast('error', 'No se pudo leer la foto.'); }
  };

  return (
    <div className="ck-page ck-apilado">
      <header className="ck-header">
        <div>
          <h1 className="ck-title"><span className="ck-title__ico"><Icono n="fingerprint" /></span> Ponchar</h1>
          <p className="ck-sub">Marca tu entrada, almuerzo y salida desde este teléfono, en tu sede.</p>
        </div>
      </header>
      {error && !d && <Aviso tono="peligro">{error}</Aviso>}
      {d && !d.empleado && <Vacio icono="user-x" titulo="Tu usuario no está unido a un empleado" detalle="Pídele a RR. HH. que te una en tu ficha de Nómina para poder marcar." />}
      {d?.empleado && <>
        {d.dispositivo === 'pendiente' && <Aviso tono="aviso" titulo="Este teléfono espera aprobación">RR. HH. tiene que aprobarlo porque ya tienes otro registrado. Mientras, puedes pedir una corrección.</Aviso>}
        {d.dispositivo === 'rechazado' && <Aviso tono="peligro" titulo="Este teléfono no fue aprobado">Marca desde tu teléfono registrado o habla con RR. HH.</Aviso>}
        {d.sin_ubicacion && <Aviso tono="aviso" titulo="Tu sede todavía no tiene ubicación">Sin ella no se puede marcar desde el teléfono: avísale a RR. HH. para que la ponga en Ponche › Horarios › Sedes. Mientras, puedes pedir una corrección.</Aviso>}
        {pendientes > 0 && <Aviso tono="info" titulo="Marcas sin enviar">{pendientes === 1 ? 'Hay 1 marca' : `Hay ${pendientes} marcas`} guardadas en este teléfono; se enviarán al volver la conexión.</Aviso>}
        <section className={cn(BLOQUE, 'gap-6')} aria-label="Marcar ahora">
          <div className="flex flex-col gap-2">
            <h2 className={TITULO}><Icono n="clock" /> {d.empleado.nombre}</h2>
            <p className={APOYO}>
              {d.hoy?.trabaja ? `Hoy: ${d.turno} · de ${d.hoy.entrada} a ${d.hoy.salida}` : d.turno ? `Hoy descansas (${d.turno})` : 'Sin turno asignado'}
              {d.sede ? ` · ${d.sede.nombre}` : ''}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {d.permitidas.map((t) => <Boton key={t} tamano="lg" variante={t === d.permitidas[0] ? 'primary' : 'soft'} icono={ICONO[t]}
              ocupado={ocupado === t} disabled={!!ocupado || d.sin_ubicacion || d.dispositivo === 'pendiente' || d.dispositivo === 'rechazado'} onClick={() => void marcar(t)}>
              Marcar {NOMBRE_MARCA[t].toLowerCase()}</Boton>)}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input ref={archivo} type="file" accept="image/*" capture="user" className="sr-only" tabIndex={-1} aria-hidden="true"
              onChange={(e) => { void elegirFoto(e.target.files?.[0]); e.target.value = ''; }} />
            <Boton variante="ghost" icono="camera" onClick={() => archivo.current?.click()}>{foto ? 'Cambiar la foto' : 'Agregar una foto (opcional)'}</Boton>
            {foto && <span className="text-sm text-muted-foreground"><Icono n="circle-check" /> Foto lista para la próxima marca</span>}
          </div>
        </section>
        <MisMarcas marcas={d.marcas} ajustes={d.ajustes} hora={hora} onCorregir={() => setCorregir(true)} />
        <section className={cn(BLOQUE, 'gap-6')} aria-label="PIN del kiosco">
          <div className="flex flex-col gap-2">
            <h2 className={TITULO}><Icono n="key-round" /> PIN del kiosco</h2>
            <p className={APOYO}>{d.pin ? 'Ya tienes PIN: también puedes marcar en la tableta de recepción.' : 'Para marcar en la tableta de recepción, pon un PIN de 6 números.'}</p>
          </div>
          <Boton icono="key-round" className="self-start" onClick={() => setPin(true)}>{d.pin ? 'Cambiar mi PIN' : 'Poner mi PIN'}</Boton>
        </section>
        <ModalCorreccion abierto={corregir} onCerrar={() => setCorregir(false)} />
        <ModalPin abierto={pin} cambiar={d.pin} onCerrar={() => setPin(false)} />
      </>}
    </div>
  );
}
