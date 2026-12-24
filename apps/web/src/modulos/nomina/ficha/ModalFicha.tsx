import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { Apilado, Boton, Modal, PestanasGoo, Vacio, Codigo } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveFicha, ficha } from '../api';
import { dia } from '../textos';
import { Documentos } from './Documentos';
import { Familia } from './Familia';
import { FORM_DATOS, FormDatos, PASOS_NUEVO } from './FormDatos';
import { PrestamosNovedades } from './PrestamosNovedades';
import { Salarios } from './Salarios';
import { Vacaciones } from './Vacaciones';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * Ficha del empleado (nom-1) en pestañas, como la ficha de Empresas: Datos, Salario, Familia y formación, Documentos y,
 * desde nom-2, Préstamos y novedades.
 * `id = 0` abre «Nuevo empleado» (solo Datos); al crearlo, la ficha sigue abierta con el resto de las pestañas.
 */
type Seccion = 'datos' | 'salario' | 'familia' | 'documentos' | 'prestamos' | 'vacaciones';
const SECCIONES: { valor: Seccion; etiqueta: string; icono: string }[] = [
  { valor: 'datos', etiqueta: 'Datos', icono: 'user-round' }, { valor: 'salario', etiqueta: 'Salario', icono: 'banknote' },
  { valor: 'familia', etiqueta: 'Familia y formación', icono: 'graduation-cap' }, { valor: 'documentos', etiqueta: 'Documentos', icono: 'lock' },
  { valor: 'prestamos', etiqueta: 'Préstamos y novedades', icono: 'hand-coins' }, { valor: 'vacaciones', etiqueta: 'Vacaciones', icono: 'plane' },
];

export function ModalFicha({ id, editar, detalle, onCerrar }: { id: number | null; editar: boolean; detalle: boolean; onCerrar: () => void }) {
  const [actual, setActual] = useState(id);
  const [sec, setSec] = useState<Seccion>('datos');
  const [ocupado, setOcupado] = useState(false);
  const [paso, setPaso] = useState(0);
  // «¿Descartar los cambios?» de los datos (M3, FRM-005): al cerrar y al cambiar de pestaña
  const preguntar = useRef<(() => Promise<boolean>) | null>(null);
  useEffect(() => { setActual(id); setSec('datos'); setPaso(0); preguntar.current = null; }, [id]);
  const abierto = id !== null;
  const nuevo = actual === 0;
  const antesDeCerrar = () => preguntar.current?.() ?? true;
  const cerrar = () => { void Promise.resolve(antesDeCerrar()).then((ok) => ok && onCerrar()); };
  const ultimo = paso === PASOS_NUEVO.length - 1;
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} antesDeCerrar={antesDeCerrar} tamano="xl" altoFijo icono={nuevo ? 'user-round-plus' : 'id-card'}
      titulo={nuevo ? 'Nuevo empleado' : 'Ficha del empleado'}
      pie={<>
        <Boton onClick={cerrar}>Cerrar</Boton>
        {nuevo && paso > 0 && <Boton icono="arrow-left" onClick={() => setPaso(paso - 1)}>Atrás</Boton>}
        {editar && sec === 'datos' && <Boton type="submit" form={FORM_DATOS} variante="primary" icono={nuevo && !ultimo ? 'arrow-right' : 'save'} ocupado={ocupado}>
          {nuevo ? (ultimo ? 'Crear empleado' : 'Siguiente') : 'Guardar'}</Boton>}
      </>}>
      {abierto && (nuevo
        ? <FormDatos ficha={null} setOcupado={setOcupado} alGuardar={(n) => setActual(n)} paso={paso} setPaso={setPaso} preguntar={preguntar} />
        : <Contenido id={actual!} sec={sec} setSec={setSec} editar={editar} detalle={detalle} setOcupado={setOcupado} preguntar={preguntar} />)}
    </Modal>
  );
}

function Contenido({ id, sec, setSec, editar, detalle, setOcupado, preguntar }: { id: number; sec: Seccion; setSec: (s: Seccion) => void; editar: boolean; detalle: boolean;
  setOcupado: (v: boolean) => void; preguntar: MutableRefObject<(() => Promise<boolean>) | null> }) {
  const { datos: f, error } = useConsulta(claveFicha(id), () => ficha(id));
  if (error && !f) return <Vacio error icono="circle-x" titulo="No se pudo abrir la ficha" detalle={String(error)} />;
  if (!f) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  const d = f.datos;
  return (
    <Apilado>
      <div className="flex min-w-0 flex-wrap items-baseline gap-2">
        <b className="text-lg">{d.nombres} {d.apellidos}</b>
        <Codigo>{d.codigo}</Codigo>
        {d.estado === 'baja' && <Insignia tono="peligro">Salió el {dia(d.salida!)}{d.motivo_salida && `: ${d.motivo_salida}`}</Insignia>}
        {f.liquidacion && f.liquidacion.estado !== 'pagada' && <Insignia tono="aviso">Liquidación {f.liquidacion.estado === 'aprobada' ? 'aprobada, por pagar' : 'calculada, por aprobar'}</Insignia>}
        {f.usuario && <Insignia>Usuario: {f.usuario}</Insignia>}
        {f.medico && <Insignia>Médico: {f.medico}</Insignia>}
      </div>
      <PestanasGoo etiqueta="Secciones de la ficha" activa={sec}
        onCambiar={(v) => { void Promise.resolve(preguntar.current?.() ?? true).then((ok) => { if (!ok) return; preguntar.current = null; setSec(v as Seccion); }); }}
        pestanas={SECCIONES.filter((s) => detalle || s.valor !== 'salario').map((s) => ({ ...s, contador: s.valor === 'documentos' ? f.documentos.length || undefined
          : s.valor === 'familia' ? (f.dependientes.length + f.formacion.length) || undefined : undefined }))} />
      {sec === 'datos' && <FormDatos key={`${id}-${f.datos.codigo}`} ficha={f} editar={editar} setOcupado={setOcupado} alGuardar={() => undefined} preguntar={preguntar} />}
      {sec === 'salario' && detalle && <Salarios f={f} editar={editar} />}
      {sec === 'familia' && <Familia f={f} editar={editar} />}
      {sec === 'documentos' && <Documentos f={f} editar={editar} />}
      {sec === 'prestamos' && <PrestamosNovedades empleado={id} />}
      {sec === 'vacaciones' && <Vacaciones empleado={id} />}
    </Apilado>
  );
}
