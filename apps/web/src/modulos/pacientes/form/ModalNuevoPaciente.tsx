import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import type { CoincidenciaDup, PacienteBusqueda } from '@ecovita/shared';
import { Alternar, Modal, toast, useCambios } from '@/kit';
import { invalidar, useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { BuscarExistente } from './BuscarExistente';
import { AvisoDup, useDuplicados } from './Duplicados';
import { VACIO, type Form } from './util';
import type { Registrado } from './AccionesRapidas';
import { useAsistenteAlta } from './alta/useAsistenteAlta';
import '@/estilos/modulos-propios.css';

/**
 * «Nuevo paciente» (crear_paciente_ajax): Buscar existente o Crear nuevo. Crear
 * nuevo va en 3 pasos (pacientes-5): Empresa → Documento (lectura local de cédula o pasaporte, o a mano) → Datos, con el
 * aviso de duplicados en vivo («Usar este paciente» / «No es la misma persona»).
 */
interface Props {
  abierto: boolean;
  onCerrar: () => void;
  onCreado: (p: Registrado) => void;
  /** Al elegir uno existente (por defecto, abre su expediente). */
  onElegir?: (id: number) => void;
  /** Título y subtítulo propios (p. ej. «Registro rápido» desde Nueva evaluación). */
  titulo?: string;
  subtitulo?: string;
}

export function ModalNuevoPaciente({ abierto, onCerrar, onCreado, onElegir, titulo, subtitulo }: Props) {
  const [tab, setTab] = useState('crear');
  const navegar = useNavigate();
  const [f, setF] = useState<Form>(VACIO);
  const [ocupado, setOcupado] = useState(false);
  const { datos: op } = useConsulta(api.CLAVE_OPCIONES, api.opciones, { frescoMs: 120_000, activa: abierto });
  const dup = useDuplicados(abierto ? f : VACIO);
  // Esc, la X, el fondo y «Cancelar» preguntan si hay datos escritos (BTN-4, 25-dic-2026)
  const cambios = useCambios(f, abierto);
  const elegir = (id: number) => {
    onCerrar();
    if (onElegir) onElegir(id);
    else navegar(`/pacientes/${id}`);
  };
  const cerrar = () => {
    setF(VACIO);
    alta.reiniciar();
    onCerrar();
  };
  const guardar = async () => {
    if (!f.nombre.trim() || !f.apellido.trim()) return toast('error', 'Nombre y apellido son obligatorios.');
    if (dup.bloquea) return toast('error', 'Ese documento ya lo tiene otro paciente: usa ese expediente.');
    setOcupado(true);
    try {
      const r = await api.crear({ ...f, confirmarDuplicado: dup.confirmado });
      if (!r.success) {
        if (r.duplicado) dup.poner(r.duplicado);
        toast(r.duplicado ? 'warn' : 'error', r.error);
        return;
      }
      invalidar('/api/pacientes');
      setF(VACIO);
      alta.reiniciar();
      onCreado({ id: r.id, nombreCompleto: r.nombreCompleto, codigo: r.codigo });
    } catch {
      toast('error', 'No se pudo conectar con el servidor.');
    } finally {
      setOcupado(false);
    }
  };
  const alta = useAsistenteAlta({ f, setF, empresas: op?.empresas ?? [], ocupado, onCancelar: cambios.cerrarCon(cerrar), onGuardar: () => void guardar(),
    aviso: <AvisoDup lista={dup.coincidencias} usar={(c: CoincidenciaDup) => elegir(c.id)} descartar={dup.descartar} /> });
  return (
    <Modal abierto={abierto} onCerrar={cerrar} antesDeCerrar={cambios.preguntar} titulo={titulo ?? 'Nuevo paciente'} subtitulo={subtitulo ?? 'Busca si ya existe o regístralo leyendo su cédula o pasaporte.'} icono="user-plus" tamano="lg" pie={tab === 'crear' ? alta.pie ?? undefined : undefined}>
      <div className="mb-4 flex justify-center">
        <Alternar etiqueta="Buscar o crear paciente" valor={tab} onCambiar={setTab}
          opciones={[{ valor: 'buscar', etiqueta: 'Buscar existente', icono: 'search' }, { valor: 'crear', etiqueta: 'Crear nuevo', icono: 'user-plus' }]} />
      </div>
      {tab === 'buscar' ? <BuscarExistente elegir={(p: PacienteBusqueda) => elegir(p.id)} /> : alta.cuerpo}
    </Modal>
  );
}
