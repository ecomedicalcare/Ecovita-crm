import { useCallback, useState, type ReactNode } from 'react';
import { ESTADOS_CIVILES, TIPOS_SANGRE, nacionalidadSegunSexo, type CampoLeido, type LecturaDoc, type TipoDocLector } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import { LectorDocumento } from '../../lector/LectorDocumento';
import type { Form } from '../util';
import { PasoDatos } from './PasoDatos';
import '@/kit/estilos/modulos/pacientes-lector.css';

/**
 * Nuevo paciente en 3 pasos (pacientes-5): Empresa (opcional) → Documento (leer cédula o pasaporte, o a mano) → Datos
 * (verificar y registrar). Devuelve el cuerpo y el pie para el modal «Nuevo paciente». Sin empresas registradas, empieza
 * en Documento.
 */
export type PasoAlta = 'empresa' | 'documento' | 'datos';
interface Opciones {
  f: Form;
  setF: (f: Form | ((a: Form) => Form)) => void;
  empresas: { id: number; nombre: string }[];
  aviso: ReactNode;
  ocupado: boolean;
  onCancelar: () => void;
  onGuardar: () => void;
}

/**
 * Pasa lo leído al formulario (solo los campos que trae): también tipo de sangre, estado civil, ocupación y dirección, y
 * la nacionalidad según el sexo («Dominicano» / «Dominicana»).
 */
export function aplicarLectura(f: Form, l: LecturaDoc, tipo: TipoDocLector): Form {
  const d = l.datos;
  const sexo = (d.sexo as Form['sexo']) ?? f.sexo;
  const sangre = TIPOS_SANGRE.find((t) => t === d.tipoSangre);
  return {
    ...f, docTipo: tipo,
    cedula: d.cedula ?? (tipo === 'cedula' ? f.cedula : ''), pasaporte: d.pasaporte ?? (tipo === 'pasaporte' ? f.pasaporte : ''),
    nombre: d.nombre ?? f.nombre, apellido: d.apellido ?? f.apellido, sexo,
    fechaNacimiento: d.fechaNacimiento ?? f.fechaNacimiento, nacionalidad: nacionalidadSegunSexo(d.nacionalidad ?? f.nacionalidad, sexo),
    tipoSangre: sangre ?? f.tipoSangre, estadoCivil: d.estadoCivil && ESTADOS_CIVILES[d.estadoCivil] ? d.estadoCivil : f.estadoCivil,
    ocupacion: d.ocupacion ?? f.ocupacion, direccion: d.direccion ?? f.direccion,
  };
}

export function useAsistenteAlta({ f, setF, empresas, aviso, ocupado, onCancelar, onGuardar }: Opciones) {
  const conEmpresas = empresas.length > 0;
  const [pasoGuardado, setPaso] = useState<PasoAlta>('empresa');
  // Las empresas llegan después de abrir: sin ninguna, el primer paso es Documento
  const paso: PasoAlta = pasoGuardado === 'empresa' && !conEmpresas ? 'documento' : pasoGuardado;
  const [tipo, setTipo] = useState<TipoDocLector>('cedula');
  const [lectura, setLectura] = useState<LecturaDoc | null>(null);
  const [dudosos, setDudosos] = useState<CampoLeido[]>([]);
  const [subvista, setSubvista] = useState(false);
  const alSubvista = useCallback((v: boolean) => setSubvista(v), []);

  const poner = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((a) => ({ ...a, [k]: v }));
    setDudosos((d) => d.filter((x) => x !== k)); // al tocarlo, la persona ya lo verificó
  };
  const reiniciar = () => {
    setPaso('empresa');
    setTipo('cedula');
    setLectura(null);
    setDudosos([]);
  };
  const aDatos = (l: LecturaDoc | null) => {
    setLectura(l);
    setDudosos(l?.dudosos ?? []);
    setF((a) => (l ? aplicarLectura(a, l, tipo) : { ...a, docTipo: tipo }));
    setPaso('datos');
  };

  const pasos: [PasoAlta, string][] = [...(conEmpresas ? [['empresa', 'Empresa']] as [PasoAlta, string][] : []), ['documento', 'Documento'], ['datos', 'Datos']];
  const iActual = pasos.findIndex(([k]) => k === paso);
  const empresa = empresas.find((e) => e.id === f.empresaId);

  const cuerpo = (
    <div className="alta ck-apilado">
      <ol className="eco-pf-pasos alta-pasos" aria-label="Pasos del registro">
        {pasos.map(([k, t], i) => (
          <li key={k} className={i === iActual ? 'is-actual' : i < iActual ? 'is-hecho' : ''} aria-current={i === iActual ? 'step' : undefined}>
            <span>{i < iActual ? <Icono n="check" /> : i + 1}</span>{t}
          </li>
        ))}
      </ol>
      {paso === 'empresa' && (
        <div className="alta-empresa ck-apilado">
          <label className="ck-field">
            <span className="ck-label">Empresa (salud ocupacional)</span>
            <select className="ck-select" value={String(f.empresaId ?? '')} onChange={(e) => poner('empresaId', e.target.value ? Number(e.target.value) : null)} autoFocus>
              <option value="">— Particular (sin empresa) —</option>
              {empresas.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
            </select>
          </label>
          <p className="alta-nota"><Icono n="building-2" /> Elígela si el paciente viene por su trabajo: en Datos se piden su cargo y su área, y la evaluación médica los toma.</p>
        </div>
      )}
      {paso === 'documento' && (
        <>
          {empresa && <p className="alta-nota"><Icono n="building-2" /> Empresa: <b>{empresa.nombre}</b></p>}
          <LectorDocumento tipo={tipo} onTipo={setTipo} onLeido={aDatos} onManual={() => aDatos(null)} onSubvista={alSubvista} />
        </>
      )}
      {paso === 'datos' && <PasoDatos f={f} poner={poner} lectura={lectura} dudosos={dudosos} conEmpresa={!!f.empresaId} aviso={aviso} />}
    </div>
  );

  const atras = () => setPaso(paso === 'datos' ? 'documento' : 'empresa');
  // Recorte, cámara y lectura traen sus propios botones: el pie del modal se oculta mientras tanto
  const pie = paso === 'documento' && subvista ? null : (
    <>
      {paso === 'empresa' ? <Boton onClick={onCancelar}>Cancelar</Boton> : (paso !== 'documento' || conEmpresas) && <Boton icono="arrow-left" onClick={atras}>Atrás</Boton>}
      {paso === 'documento' && !conEmpresas && <Boton onClick={onCancelar}>Cancelar</Boton>}
      {paso === 'empresa' && <Boton variante="primary" icono="arrow-right" onClick={() => setPaso('documento')}>{f.empresaId ? 'Continuar' : 'Continuar sin empresa'}</Boton>}
      {paso === 'datos' && <Boton variante="primary" icono="user-round-plus" ocupado={ocupado} onClick={onGuardar}>Registrar paciente</Boton>}
    </>
  );
  return { cuerpo, pie, paso, reiniciar };
}
