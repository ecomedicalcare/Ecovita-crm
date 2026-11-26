import { useEffect, useRef, useState, type DragEvent } from 'react';
import { ASPECTO_DOC, type LecturaDoc, type TipoDocLector } from '@ecovita/shared';
import { Alternar, Boton, Icono, toast } from '@/kit';
import { Camara, hayCamara } from './Camara';
import { cargarArchivo, girar, recortar } from './imagen';
import { TEXTO_FASE, leerDocumento, type Fase } from './leer';
import { Recorte } from './Recorte';
import { Escaneo, type EstadoEscaneo } from './Escaneo';
import '@/kit/estilos/modulos/pacientes-lector.css';

/**
 * Paso «Documento» del alta (pacientes-5): Cédula / Pasaporte; subir foto o PDF (o cámara en el celular) o «Ingresar
 * datos manualmente» → «Ajusta el recorte del documento» → lectura local → los datos pasan a verificar.
 */
interface Props {
  tipo: TipoDocLector;
  onTipo: (t: TipoDocLector) => void;
  /** null = no se pudo leer nada (se escriben a mano). */
  onLeido: (l: LecturaDoc | null) => void;
  onManual: () => void;
  /** Avisa cuando entra o sale del recorte, la cámara o la lectura (vistas con sus propios botones). */
  onSubvista?: (activa: boolean) => void;
}
type Vista = { v: 'elegir' } | { v: 'camara' } | { v: 'recorte'; img: HTMLCanvasElement } | { v: 'leyendo'; rec: HTMLCanvasElement; fase: Fase; pct: number; estado: EstadoEscaneo };
const ETIQ: Record<TipoDocLector, string> = { cedula: 'la cédula', pasaporte: 'la hoja de datos del pasaporte' };

export function LectorDocumento({ tipo, onTipo, onLeido, onManual, onSubvista }: Props) {
  const [vista, setVista] = useState<Vista>({ v: 'elegir' });
  const sub = vista.v !== 'elegir';
  useEffect(() => { onSubvista?.(sub); }, [sub, onSubvista]);
  useEffect(() => () => onSubvista?.(false), [onSubvista]);
  const [cargando, setCargando] = useState(false);
  const [sobre, setSobre] = useState(false);
  const turno = useRef(0); // si la persona se va a «escribir a mano» mientras lee, la lectura vieja se ignora
  const archivoRef = useRef<HTMLInputElement>(null);

  const abrir = async (a: File | undefined) => {
    if (!a) return;
    if (a.size > 25 * 1024 * 1024) return toast('error', 'El archivo pasa de 25 MB. Usa una foto más liviana.');
    setCargando(true);
    try {
      setVista({ v: 'recorte', img: await cargarArchivo(a) });
    } catch {
      toast('error', 'No se pudo abrir ese archivo. Usa una foto JPG o PNG, o un PDF.');
    } finally {
      setCargando(false);
      if (archivoRef.current) archivoRef.current.value = '';
    }
  };
  const soltar = (e: DragEvent) => {
    e.preventDefault();
    setSobre(false);
    void abrir(e.dataTransfer.files[0]);
  };
  const leer = async (img: HTMLCanvasElement, r: { x: number; y: number; w: number; h: number }) => {
    const mio = ++turno.current;
    const rec = recortar(img, r);
    const poner = (o: Partial<{ fase: Fase; pct: number; estado: EstadoEscaneo }>) =>
      mio === turno.current && setVista((v) => ({ v: 'leyendo', rec, fase: 'motor', pct: 0, estado: 'leyendo', ...(v.v === 'leyendo' ? v : {}), ...o }));
    setVista({ v: 'leyendo', rec, fase: 'motor', pct: 0, estado: 'leyendo' });
    const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now();
    try {
      const l = await leerDocumento(rec, tipo, (fase) => poner({ fase, pct: 100 }), (pct) => poner({ fase: 'motor', pct }), { original: img, marco: r });
      if (mio !== turno.current) return;
      // El barrido se ve al menos 1,2 s (una lectura muy rápida no se alcanza a percibir); luego «Listo» o el aviso
      if (!quieto) await new Promise((ok) => setTimeout(ok, Math.max(0, 1200 - (performance.now() - t0))));
      if (mio !== turno.current) return;
      poner({ estado: l ? 'listo' : 'mal' });
      try { navigator.vibrate?.(l ? 35 : [60, 40, 60]); } catch { /* sin vibración */ }
      await new Promise((ok) => setTimeout(ok, quieto ? 150 : l ? 900 : 1400));
      if (mio !== turno.current) return;
      onLeido(l);
    } catch {
      if (mio !== turno.current) return;
      toast('error', 'No se pudo cargar el lector. Revisa la conexión o escribe los datos a mano.');
      setVista({ v: 'elegir' });
    }
  };

  if (vista.v === 'camara') {
    return <Camara aspecto={ASPECTO_DOC[tipo]} etiqueta={ETIQ[tipo]} onCancelar={() => setVista({ v: 'elegir' })} onFoto={(img) => setVista({ v: 'recorte', img })} />;
  }
  if (vista.v === 'recorte') {
    return (
      <Recorte img={vista.img} aspecto={ASPECTO_DOC[tipo]} etiqueta={ETIQ[tipo]} onCancelar={() => setVista({ v: 'elegir' })}
        onGirar={() => setVista({ v: 'recorte', img: girar(vista.img) })} onListo={(r) => void leer(vista.img, r)} />
    );
  }
  if (vista.v === 'leyendo') {
    return <Escaneo img={vista.rec} estado={vista.estado} texto={TEXTO_FASE[vista.fase]} pct={vista.fase === 'motor' ? vista.pct : undefined}
      onManual={() => { turno.current++; onManual(); }} />;
  }
  return (
    <div className="lec-doc ck-apilado">
      <Alternar etiqueta="Tipo de documento" valor={tipo} onCambiar={(v) => onTipo(v as TipoDocLector)}
        opciones={[{ valor: 'cedula', etiqueta: 'Cédula', icono: 'id-card' }, { valor: 'pasaporte', etiqueta: 'Pasaporte', icono: 'book-open' }]} />
      <label className={`lec-subir${sobre ? ' is-sobre' : ''}${cargando ? ' is-busy' : ''}`} onDragOver={(e) => (e.preventDefault(), setSobre(true))}
        onDragLeave={() => setSobre(false)} onDrop={soltar}>
        <input ref={archivoRef} type="file" accept="image/*,application/pdf" className="lec-subir__input" onChange={(e) => void abrir(e.target.files?.[0])} />
        <span className="lec-subir__ico"><Icono n={cargando ? 'scan' : 'file-up'} /></span>
        <b>{cargando ? 'Cargando imagen…' : `Sube una foto o PDF de ${ETIQ[tipo]}`}</b>
        <small>{tipo === 'pasaporte' ? 'Que se vean completas las 2 líneas de abajo (las de «<<<»).' : 'El frente con el número; si la tiene, también sirve el reverso con el código de barras.'}</small>
      </label>
      <div className="lec-doc__acc">
        {hayCamara() && <Boton icono="camera" onClick={() => setVista({ v: 'camara' })}>Usar la cámara</Boton>}
        <Boton icono="keyboard" onClick={onManual}>Ingresar datos manualmente</Boton>
      </div>
      <p className="lec-privado"><Icono n="shield-check" /> La imagen se lee en este equipo: no se sube ni se guarda.</p>
    </div>
  );
}
