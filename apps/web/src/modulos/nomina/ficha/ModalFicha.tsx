import { useEffect, useState } from 'react';
import { Boton, Modal, PestanasGoo, Vacio } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveFicha, ficha } from '../api';
import { dia } from '../textos';
import { Documentos } from './Documentos';
import { Familia } from './Familia';
import { FORM_DATOS, FormDatos } from './FormDatos';
import { PrestamosNovedades } from './PrestamosNovedades';
import { Salarios } from './Salarios';
import { Vacaciones } from './Vacaciones';

/**
 * Ficha del empleado (nom-1) en pestañas, como la ficha de Empresas: Datos, Salario, Familia y formación, Documentos y,
 * desde nom-2, Préstamos y novedades.
 * `id = 0` abre «Nuevo empleado» (solo Datos); al crearlo, la ficha sigue abierta con el resto de las pestañas.
 */
type Seccion = 'datos' | 'salario' | 'familia' | 'documentos' | 'prestamos' | 'vacaciones';
const SECCIONES: { valor: Seccion; etiqueta: string; icono: string }[] = [
  { valor: 'datos', etiqueta: 'Datos', icono: 'user-round' }, { valor: 'salario', etiqueta: 'Salario', icono: 'banknote' },
  { valor: 'familia', etiqueta: 'Familia y formación', icono: 'graduation-cap' }, { valor: 'documentos', etiqueta: 'Documentos', icono: 'folder-lock' },
  { valor: 'prestamos', etiqueta: 'Préstamos y novedades', icono: 'hand-coins' }, { valor: 'vacaciones', etiqueta: 'Vacaciones', icono: 'plane' },
];

export function ModalFicha({ id, editar, detalle, onCerrar }: { id: number | null; editar: boolean; detalle: boolean; onCerrar: () => void }) {
  const [actual, setActual] = useState(id);
  const [sec, setSec] = useState<Seccion>('datos');
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { setActual(id); setSec('datos'); }, [id]);
  const abierto = id !== null;
  const nuevo = actual === 0;
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} tamano="xl" altoFijo icono={nuevo ? 'user-round-plus' : 'id-card'}
      titulo={nuevo ? 'Nuevo empleado' : 'Ficha del empleado'}
      pie={<>
        <Boton onClick={onCerrar}>Cerrar</Boton>
        {editar && sec === 'datos' && <Boton type="submit" form={FORM_DATOS} variante="primary" icono="save" ocupado={ocupado}>{nuevo ? 'Crear empleado' : 'Guardar'}</Boton>}
      </>}>
      {abierto && (nuevo
        ? <FormDatos ficha={null} setOcupado={setOcupado} alGuardar={(n) => setActual(n)} />
        : <Contenido id={actual!} sec={sec} setSec={setSec} editar={editar} detalle={detalle} setOcupado={setOcupado} />)}
    </Modal>
  );
}

function Contenido({ id, sec, setSec, editar, detalle, setOcupado }: { id: number; sec: Seccion; setSec: (s: Seccion) => void; editar: boolean; detalle: boolean; setOcupado: (v: boolean) => void }) {
  const { datos: f, error } = useConsulta(claveFicha(id), () => ficha(id));
  if (error && !f) return <Vacio error icono="circle-x" titulo="No se pudo abrir la ficha" detalle={String(error)} />;
  if (!f) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  const d = f.datos;
  return (
    <div className="ck-apilado">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
        <b className="text-lg">{d.nombres} {d.apellidos}</b>
        <span className="ck-code">{d.codigo}</span>
        {d.estado === 'baja' && <span className="ck-tag ck-tag--danger">Salió el {dia(d.salida!)}{d.motivo_salida && `: ${d.motivo_salida}`}</span>}
        {f.liquidacion && f.liquidacion.estado !== 'pagada' && <span className="ck-tag ck-tag--warn">Liquidación {f.liquidacion.estado === 'aprobada' ? 'aprobada, por pagar' : 'calculada, por aprobar'}</span>}
        {f.usuario && <span className="ck-tag">Usuario: {f.usuario}</span>}
        {f.medico && <span className="ck-tag">Médico: {f.medico}</span>}
      </div>
      <PestanasGoo etiqueta="Secciones de la ficha" activa={sec} onCambiar={(v) => setSec(v as Seccion)}
        pestanas={SECCIONES.filter((s) => detalle || s.valor !== 'salario').map((s) => ({ ...s, contador: s.valor === 'documentos' ? f.documentos.length || undefined
          : s.valor === 'familia' ? (f.dependientes.length + f.formacion.length) || undefined : undefined }))} />
      {sec === 'datos' && <FormDatos key={`${id}-${f.datos.codigo}`} ficha={f} editar={editar} setOcupado={setOcupado} alGuardar={() => undefined} />}
      {sec === 'salario' && detalle && <Salarios f={f} editar={editar} />}
      {sec === 'familia' && <Familia f={f} editar={editar} />}
      {sec === 'documentos' && <Documentos f={f} editar={editar} />}
      {sec === 'prestamos' && <PrestamosNovedades empleado={id} />}
      {sec === 'vacaciones' && <Vacaciones empleado={id} />}
    </div>
  );
}
