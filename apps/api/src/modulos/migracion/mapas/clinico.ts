import type { Fila, Mapa } from '../tipos';

/**
 * Sistema (configuración y auditoría) y núcleo clínico: empresas, especialidades, médicos (+ su papelera y horario) y
 * pacientes (+ su papelera, con el respaldo de la historia clínica que guardaba el CRM).
 */
const U = 'seguridad.usuarios';
const AHORA = () => new Date().toISOString();
const sexoPac = (f: Fila) => (['M', 'F'].includes(String(f.sexo)) ? String(f.sexo) : 'Otro');
const sexoMed = (f: Fila) => (String(f.sexo) === 'F' ? 'F' : 'M');

export const SISTEMA: Mapa[] = [
  {
    clave: 'configuracion', titulo: 'Configuración de la clínica', origen: 'configuracion_clinica', destino: 'sistema.configuracion',
    columnas: {
      clave: 'clave', valor: 'valor', tipo: { fn: (f) => (['string', 'int', 'bool', 'json', 'text'].includes(String(f.tipo)) ? f.tipo : 'string') }, categoria: 'categoria',
      descripcion: 'descripcion', editable_ui: { de: 'editable_ui', tipo: 'bool', def: true }, actualizado_en: { de: 'updated_at', tipo: 'fechahora', def: AHORA() },
      actualizado_por: { de: 'updated_by', ref: U },
    },
  },
  {
    clave: 'auditoria', titulo: 'Bitácora de actividad', origen: 'activity_logs', destino: 'sistema.auditoria', legacyTabla: 'activity_logs',
    columnas: {
      usuario_id: { de: 'admin_user_id', ref: U }, modulo: { de: 'modulo', def: 'sistema' }, accion: { de: 'accion', def: 'accion' }, descripcion: 'descripcion',
      referencia_id: { de: 'referencia_id', tipo: 'int' }, antes: { de: 'datos_anteriores', tipo: 'json' }, despues: { de: 'datos_nuevos', tipo: 'json' }, ip: 'ip_address', agente: 'user_agent',
      creado_en: { de: 'fecha_registro', tipo: 'fechahora', def: AHORA() },
    },
  },
  {
    clave: 'auditoria_borrada', titulo: 'Bitácora borrada (logs eliminados)', origen: 'logs_eliminados', destino: 'sistema.auditoria', legacyTabla: 'logs_eliminados',
    columnas: {
      usuario_id: { de: 'admin_user_id', ref: U }, modulo: { de: 'modulo', def: 'sistema' }, accion: { de: 'accion', def: 'accion' }, descripcion: 'descripcion',
      referencia_id: { de: 'referencia_id', tipo: 'int' }, antes: { de: 'datos_anteriores', tipo: 'json' }, despues: { de: 'datos_nuevos', tipo: 'json' }, ip: 'ip_address', agente: 'user_agent',
      creado_en: { de: 'fecha_registro', tipo: 'fechahora', def: AHORA() }, deleted_at: { de: 'fecha_eliminacion', tipo: 'fechahora', def: AHORA() },
      deleted_by: { de: 'eliminado_por', ref: U }, motivo_borrado: 'motivo_eliminacion',
    },
  },
];

const MEDICO = {
  nombre: 'nombre', apellido: { de: 'apellido', def: '' }, sexo: { fn: sexoMed }, cedula: 'cedula', fecha_nacimiento: { de: 'fecha_nacimiento', tipo: 'fecha' as const },
  especialidad_id: { de: 'especialidad_id', ref: 'clinico.especialidades' }, subespecialidad: 'subespecialidad', consultorio: 'consultorio', exequatur: 'exequatur', cmd: 'cmd',
  telefono: 'telefono', telefono_alt: 'telefono_alt', email: 'email', direccion: 'direccion', notas: 'notas', usuario_id: { de: 'admin_user_id', ref: U },
  foto: 'foto', firma: 'firma_path', sello: 'sello_path',
};
const PACIENTE = {
  codigo: 'codigo', nombre: 'nombre', apellido: { de: 'apellido', def: '' }, sexo: { fn: sexoPac }, fecha_nacimiento: { de: 'fecha_nacimiento', tipo: 'fecha' as const },
  cedula: 'cedula', pasaporte: 'pasaporte', telefono: 'telefono', telefono2: 'telefono2', email: 'email', direccion: 'direccion', foto: 'foto', notas: 'notas',
};

export const CLINICO: Mapa[] = [
  {
    clave: 'empresas', titulo: 'Empresas (salud ocupacional)', origen: 'empresas', destino: 'ocupacional.empresas',
    columnas: {
      nombre: 'nombre', nombre_comercial: 'nombre_comercial', rnc: 'rnc', sector: 'sector', cantidad_empleados: { de: 'cantidad_empleados', tipo: 'int' },
      contacto_nombre: 'contacto_nombre', contacto_cargo: 'contacto_cargo', contacto_email: 'contacto_email', contacto_telefono: 'contacto_telefono', telefono: 'telefono',
      email: 'email', direccion: 'direccion', notas: 'notas', logo: 'logo_path', activo: { de: 'activo', tipo: 'bool', def: true }, creado_por: { de: 'creado_por', ref: U },
      creado_en: { de: 'created_at', tipo: 'fechahora', def: AHORA() }, actualizado_en: { de: 'updated_at', tipo: 'fechahora', def: AHORA() }, deleted_at: { de: 'deleted_at', tipo: 'fechahora' },
    },
  },
  {
    clave: 'especialidades', titulo: 'Especialidades', origen: 'medicos_especialidades', destino: 'clinico.especialidades',
    columnas: { nombre: 'nombre', descripcion: 'descripcion', icono: 'icono', orden: { de: 'orden', tipo: 'int', def: 0 }, activo: { de: 'activo', tipo: 'bool', def: true } },
  },
  {
    clave: 'medicos', titulo: 'Médicos', origen: 'medicos', destino: 'clinico.medicos',
    columnas: {
      ...MEDICO, sello_forma: { fn: (f) => (f.sello_forma === 'rectangular' ? 'rectangular' : 'circular') }, activo: { de: 'activo', tipo: 'bool', def: true },
      creado_en: { de: 'created_at', tipo: 'fechahora', def: AHORA() }, actualizado_en: { fn: (f) => f.fecha_actualizacion ?? f.created_at, tipo: 'fechahora', def: AHORA() },
    },
  },
  {
    clave: 'medicos_papelera', titulo: 'Médicos en la papelera', origen: 'papelera_medicos', destino: 'clinico.medicos', legacy: 'medico_id_original',
    columnas: {
      ...MEDICO, activo: { fn: () => false, tipo: 'bool' }, deleted_at: { de: 'fecha_eliminacion', tipo: 'fechahora', def: AHORA() },
      deleted_by: { de: 'eliminado_por', ref: U }, motivo_borrado: 'motivo_eliminacion',
    },
  },
  {
    clave: 'medico_horarios', titulo: 'Horarios de los médicos', origen: 'medicos_horarios', destino: 'clinico.medico_horarios',
    columnas: {
      medico_id: { de: 'medico_id', ref: 'clinico.medicos', requerido: true }, dia_semana: { de: 'dia_semana', tipo: 'int' }, hora_inicio: { de: 'hora_inicio', tipo: 'hora' },
      hora_fin: { de: 'hora_fin', tipo: 'hora' }, activo: { de: 'activo', tipo: 'bool', def: true },
    },
  },
  {
    clave: 'pacientes', titulo: 'Pacientes', origen: 'pacientes', destino: 'clinico.pacientes',
    columnas: {
      ...PACIENTE, sin_documento: { de: 'sin_documento', tipo: 'bool', def: false }, nacionalidad: 'nacionalidad', etiquetas: { de: 'etiquetas', tipo: 'lista', def: '{}' },
      empresa_id: { de: 'empresa_id', ref: 'ocupacional.empresas' }, es_menor: { de: 'es_menor', tipo: 'bool', def: false }, tutor_nombre: 'tutor_nombre',
      tutor_parentesco: 'tutor_parentesco', tutor_cedula: 'tutor_cedula', tutor_telefono: 'tutor_telefono', activo: { de: 'activo', tipo: 'bool', def: true },
      creado_por: { de: 'creado_por', ref: U }, actualizado_por: { de: 'updated_by', ref: U },
      creado_en: { de: 'created_at', tipo: 'fechahora', def: AHORA() }, actualizado_en: { fn: (f) => f.updated_at ?? f.created_at, tipo: 'fechahora', def: AHORA() },
    },
  },
  {
    clave: 'pacientes_papelera', titulo: 'Pacientes en la papelera', origen: 'papelera_pacientes', destino: 'clinico.pacientes', legacy: 'paciente_id_original',
    columnas: {
      ...PACIENTE, activo: { fn: () => false, tipo: 'bool' }, creado_en: { de: 'created_at_original', tipo: 'fechahora', def: AHORA() },
      deleted_at: { de: 'fecha_eliminacion', tipo: 'fechahora', def: AHORA() }, deleted_by: { de: 'eliminado_por', ref: U }, motivo_borrado: 'motivo_eliminacion',
      papelera_hc: {
        tipo: 'json',
        fn: (f) => ({
          hc_id: f.hc_id_original, expediente: f.hc_numero_expediente, tipo_sangre: f.hc_tipo_sangre, seguro: f.hc_seguro_medico, poliza: f.hc_numero_poliza,
          observaciones: f.hc_observaciones, estado_civil: f.hc_estado_civil, ocupacion: f.hc_ocupacion, completa: f.hc_json ? safe(String(f.hc_json)) : null,
        }),
      },
    },
  },
];

function safe(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return s;
  }
}
