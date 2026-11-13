import { useNavigate } from 'react-router-dom';
import { useCallback, useState } from 'react';
import type { CoincidenciaDup, PacienteBusqueda } from '@ecovita/shared';
import { Boton, Modal, PestanasGoo, toast } from '@/kit';
import { invalidar, useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { BuscarExistente } from './BuscarExistente';
import { AvisoDup, useDuplicados } from './Duplicados';
import { VACIO, mascaraCedula, mascaraTel, type Form } from './util';
import type { Registrado } from './AccionesRapidas';

/**
 * «Nuevo paciente» rápido (includes/modal-nuevo-paciente.php · crear_paciente_ajax): Buscar existente o Crear nuevo con
 * los datos básicos, aviso de duplicados en vivo («Usar este paciente» / «No es la misma persona»), Limpiar y Guardar.
 */
interface Props {
  abierto: boolean;
  onCerrar: () => void;
  onCreado: (p: Registrado) => void;
  /** Al elegir uno existente (por defecto, abre su expediente). */
  onElegir?: (id: number) => void;
}

export function ModalNuevoPaciente({ abierto, onCerrar, onCreado, onElegir }: Props) {
  const [tab, setTab] = useState('crear');
  const navegar = useNavigate();
  const [f, setF] = useState<Form>(VACIO);
  const [ocupado, setOcupado] = useState(false);
  const { datos: op } = useConsulta(api.CLAVE_OPCIONES, api.opciones, { frescoMs: 120_000, activa: abierto });
  const poner = useCallback(<K extends keyof Form>(k: K, v: Form[K]) => setF((a) => ({ ...a, [k]: v })), []);
  const dup = useDuplicados(abierto ? f : VACIO);
  const elegir = (id: number) => {
    onCerrar();
    if (onElegir) onElegir(id);
    else navegar(`/pacientes/${id}`);
  };
  const cerrar = () => {
    setF(VACIO);
    onCerrar();
  };
  const guardar = async () => {
    if (!f.nombre.trim() || !f.apellido.trim()) return toast('error', 'Nombre y apellido son obligatorios.');
    if (dup.bloquea) return toast('error', 'Ese documento ya lo tiene otro paciente: usa ese expediente.');
    setOcupado(true);
    try {
      const r = await api.crear({ ...f, docTipo: f.cedula ? 'cedula' : f.pasaporte ? 'pasaporte' : 'cedula', confirmarDuplicado: dup.confirmado });
      if (!r.success) {
        if (r.duplicado) dup.poner(r.duplicado);
        toast(r.duplicado ? 'warn' : 'error', r.error);
        return;
      }
      invalidar('/api/pacientes');
      setF(VACIO);
      onCreado({ id: r.id, nombreCompleto: r.nombreCompleto, codigo: r.codigo });
    } catch {
      toast('error', 'No se pudo conectar con el servidor.');
    } finally {
      setOcupado(false);
    }
  };
  const campo = (k: keyof Form, label: string, o: { tipo?: string; max?: number; ph?: string; masc?: (v: string) => string; req?: boolean } = {}) => (
    <label className="ck-field">
      <span className="ck-label">{label}{o.req && <em className="eco-pac-req"> *</em>}</span>
      <input className="ck-input" type={o.tipo ?? 'text'} maxLength={o.max} placeholder={o.ph} value={String(f[k] ?? '')}
        onChange={(e) => poner(k, (o.masc ? o.masc(e.target.value) : e.target.value) as never)} />
    </label>
  );
  const pie = tab === 'crear' && (
    <>
      <Boton onClick={cerrar}>Cancelar</Boton>
      <Boton icono="eraser" onClick={() => setF(VACIO)}>Limpiar</Boton>
      <Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar paciente</Boton>
    </>
  );
  return (
    <Modal abierto={abierto} onCerrar={cerrar} titulo="Nuevo paciente" subtitulo="Busca si ya existe o regístralo con sus datos básicos." icono="user-plus" acento="#0d9488" tamano="lg" pie={pie || undefined}>
      <PestanasGoo activa={tab} onCambiar={setTab} etiqueta="Buscar o crear paciente"
        pestanas={[{ valor: 'buscar', etiqueta: 'Buscar existente', icono: 'search', color: '#2563eb' }, { valor: 'crear', etiqueta: 'Crear nuevo', icono: 'user-plus', color: '#0d9488' }]}
        paneles={{
          buscar: <BuscarExistente elegir={(p: PacienteBusqueda) => elegir(p.id)} />,
          crear: (
            <form className="eco-pac-rap-form" onSubmit={(e) => { e.preventDefault(); void guardar(); }} noValidate>
              <div className="eco-pac-rap-grid">
                {campo('nombre', 'Nombre', { max: 80, ph: 'Nombre', req: true })}
                {campo('apellido', 'Apellido', { max: 80, ph: 'Apellido', req: true })}
                <label className="ck-field"><span className="ck-label">Sexo</span>
                  <select className="ck-select" value={f.sexo} onChange={(e) => poner('sexo', e.target.value as Form['sexo'])}>
                    <option value="F">Femenino</option><option value="M">Masculino</option><option value="Otro">Otro</option>
                  </select></label>
                {campo('fechaNacimiento', 'Fecha de nacimiento', { tipo: 'date' })}
                {campo('cedula', 'Cédula', { max: 20, ph: 'Opcional', masc: mascaraCedula })}
                {campo('pasaporte', 'Pasaporte', { max: 20, ph: 'Opcional' })}
                {campo('telefono', 'Teléfono', { tipo: 'tel', max: 20, ph: 'Opcional', masc: mascaraTel })}
                {campo('nacionalidad', 'Nacionalidad', { max: 60, ph: 'Ej: Dominicana' })}
                {campo('email', 'Correo electrónico', { tipo: 'email', max: 120, ph: 'Opcional' })}
                {!!op?.empresas.length && (
                  <label className="ck-field"><span className="ck-label">Empresa (salud ocupacional)</span>
                    <select className="ck-select" value={String(f.empresaId ?? '')} onChange={(e) => poner('empresaId', e.target.value ? Number(e.target.value) : null)}>
                      <option value="">— Sin empresa —</option>{op.empresas.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                    </select></label>
                )}
              </div>
              <AvisoDup lista={dup.coincidencias} usar={(c: CoincidenciaDup) => elegir(c.id)} descartar={dup.descartar} />
            </form>
          ),
        }}
      />
    </Modal>
  );
}
