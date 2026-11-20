import { useEffect, useRef, useState, type DragEvent } from 'react';
import { ASPECTO_DOC, type LecturaDoc, type TipoDocLector } from '@ecovita/shared';
import { Alternar, Boton, Icono, toast } from '@/kit';
import { Camara, hayCamara } from './Camara';
import { cargarArchivo, girar, recortar } from './imagen';
import { TEXTO_FASE, leerDocumento, type Fase } from './leer';
import { Recorte } from './Recorte';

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
type Vista = { v: 'elegir' } | { v: 'camara' } | { v: 'recorte'; img: HTMLCanvasElement } | { v: 'leyendo'; fase: Fase; pct: number };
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
    setVista({ v: 'leyendo', fase: 'motor', pct: 0 });
    try {
      const l = await leerDocumento(rec, tipo, (fase) => mio === turno.current && setVista({ v: 'leyendo', fase, pct: 100 }),
        (pct) => mio === turno.current && setVista({ v: 'leyendo', fase: 'motor', pct }));
      if (mio !== turno.current) return;
      if (!l) toast('warn', 'No se pudieron leer los datos. Escríbelos a mano o prueba con una foto más nítida.');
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
    return (
      <div className="lec-leyendo" role="status" aria-live="polite">
        <span className="lec-leyendo__ico"><Icono n="scan-text" /></span>
        <p className="lec-leyendo__t">{TEXTO_FASE[vista.fase]}</p>
        {vista.fase === 'motor' && vista.pct > 0 && vista.pct < 100 && <progress className="lec-leyendo__barra" max={100} value={vista.pct}>{vista.pct} %</progress>}
        <Boton onClick={() => { turno.current++; onManual(); }}>Escribir los datos a mano</Boton>
      </div>
    );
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
      <div className="lec-doc__acc ck-apilado">
        {hayCamara() && <Boton icono="camera" onClick={() => setVista({ v: 'camara' })}>Usar la cámara</Boton>}
        <Boton icono="keyboard" onClick={onManual}>Ingresar datos manualmente</Boton>
      </div>
      <p className="lec-privado"><Icono n="shield-check" /> La imagen se lee en este equipo: no se sube ni se guarda.</p>
    </div>
  );
}
