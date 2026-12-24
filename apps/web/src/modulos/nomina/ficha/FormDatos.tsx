import { useRef, useState, type MutableRefObject } from 'react';
import { empleadoSchema, type EmpleadoEntrada, type FichaEmpleado } from '@ecovita/shared';
import { toast, useCambios, useErrores } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Pasos } from '@/components/ecognia/Pasos';
import { guardarEmpleado } from '../api';
import { ResumenEmpleado } from './ResumenEmpleado';
import {
  CLAVES_PERSONA, CLAVES_PUESTO, SecEmergencia, SecEnlaces, SecNotas, SecPago, SecPersona, SecPuesto, type PropsSeccion,
} from './SeccionesDatos';

/**
 * Datos del empleado (nom-1): persona, puesto, enlaces con Usuarios y Médicos, pago y contacto de emergencia, con la
 * misma validación que la API (empleadoSchema de shared): cada error sale bajo su campo y se revisa al salir de él (M3).
 * «Nuevo empleado» es un asistente en 3 pasos (M3, 24-dic-2026): Persona → Puesto y pago → Revisar y crear, con la vista
 * previa antes de guardar. Editar sigue en un solo formulario. Al crear se pide el salario de ingreso; después el
 * salario se cambia en su pestaña, con historial. La cuenta del banco nunca vuelve a la pantalla.
 * `preguntar` (si se pasa) recibe la pregunta «¿Descartar los cambios?» para cerrar el modal o cambiar de pestaña.
 */
export const FORM_DATOS = 'form-datos-empleado';
export const PASOS_NUEVO = ['Persona', 'Puesto y pago', 'Revisar y crear'] as const;
const VACIO: EmpleadoEntrada = { nombres: '', apellidos: '', documento: '', ingreso: new Date().toLocaleDateString('en-CA'), tipo: 'fijo', forma_pago: 'transferencia' };
const CLAVES_PASO: readonly (readonly string[])[] = [CLAVES_PERSONA, CLAVES_PUESTO];

function desdeFicha(f: FichaEmpleado): EmpleadoEntrada {
  const { estado: _e, salida: _s, motivo_salida: _m, ...d } = f.datos;
  return { ...d, cuenta: '' };
}

interface Props {
  ficha: FichaEmpleado | null;
  alGuardar: (id: number) => void;
  setOcupado: (v: boolean) => void;
  editar?: boolean;
  /** Asistente de «Nuevo empleado»: el paso abierto lo lleva el modal, que pone los botones del pie. */
  paso?: number;
  setPaso?: (n: number) => void;
  preguntar?: MutableRefObject<(() => Promise<boolean>) | null>;
}

export function FormDatos({ ficha, alGuardar, setOcupado, editar = true, paso = 0, setPaso, preguntar }: Props) {
  const [f, setF] = useState<EmpleadoEntrada>(() => (ficha ? desdeFicha(ficha) : VACIO));
  const enviando = useRef(false);
  const e = useErrores<unknown>(() => empleadoSchema.safeParse(f));
  const [guardado, setGuardado] = useState(0);
  const cambios = useCambios(f, true, guardado); // tras guardar, lo guardado es la foto nueva
  if (preguntar) preguntar.current = cambios.preguntar;
  const pon = (x: Partial<EmpleadoEntrada>) => setF((a) => ({ ...a, ...x }));
  const asistente = !ficha && !!setPaso;

  const guardar = async () => {
    if (enviando.current) return;
    const r = empleadoSchema.safeParse(f);
    if (!r.success) {
      // En el asistente, vuelve al paso del primer campo con error
      const malo = String(r.error.issues[0]?.path[0] ?? '');
      if (asistente) setPaso!(CLAVES_PUESTO.includes(malo as never) ? 1 : 0);
      e.validar(r);
      return;
    }
    enviando.current = true;
    setOcupado(true);
    try {
      const x = await guardarEmpleado(f);
      toast('ok', x.mensaje);
      setGuardado((n) => n + 1);
      alGuardar(x.id ?? ficha?.datos.id ?? 0);
    } catch (err) { toast('error', (err as Error).message); } finally { enviando.current = false; setOcupado(false); }
  };
  const enviar = () => {
    if (!editar) return;
    if (asistente && paso < 2) { if (e.revisarCampos(CLAVES_PASO[paso]!)) setPaso!(paso + 1); return; }
    void guardar();
  };
  const p: PropsSeccion = { f, pon, e, ficha };
  const general = e.general([...CLAVES_PERSONA, ...CLAVES_PUESTO]);

  return (
    // Sin permiso de editar, la ficha se lee pero no se cambia (y Enter no envía nada).
    <form id={FORM_DATOS} noValidate onSubmit={(x) => { x.preventDefault(); enviar(); }}>
      <fieldset disabled={!editar} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0 *:my-0">
        {asistente && <Pasos pasos={PASOS_NUEVO} actual={paso} abrir={(n) => n < paso && setPaso!(n)} etiqueta="Pasos para crear el empleado" />}
        {general && <Aviso tono="peligro" icono="circle-alert">{general}</Aviso>}
        {asistente ? <>
          {paso === 0 && <><SecPersona {...p} /><SecEmergencia {...p} /></>}
          {paso === 1 && <><SecPuesto {...p} /><SecEnlaces {...p} /><SecPago {...p} /><SecNotas {...p} /></>}
          {paso === 2 && <ResumenEmpleado f={f} irA={setPaso!} />}
        </> : <>
          <SecPersona {...p} /><SecPuesto {...p} /><SecEnlaces {...p} /><SecPago {...p} /><SecEmergencia {...p} /><SecNotas {...p} />
        </>}
      </fieldset>
    </form>
  );
}
