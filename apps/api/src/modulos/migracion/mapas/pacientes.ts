import type { Fila, Mapa } from '../tipos';

/**
 * Lo único que se trae del CRM viejo (Carlos, 9 y 10-dic-2026, docs/modulos/limpio.md §6): la ficha de cada paciente,
 * «para no tener que agregarlos nuevamente». Sin foto (D1c) ni empresa (D1b). Se copia una última vez el día del corte
 * (30-dic-2026, D4) y después se borra todo /migracion.
 */
const U = 'seguridad.usuarios';
const AHORA = () => new Date().toISOString();
const sexo = (f: Fila) => (['M', 'F'].includes(String(f.sexo)) ? String(f.sexo) : 'Otro');

export const PACIENTES: Mapa[] = [
  {
    clave: 'pacientes', titulo: 'Pacientes', origen: 'pacientes', destino: 'clinico.pacientes',
    columnas: {
      codigo: 'codigo', nombre: 'nombre', apellido: { de: 'apellido', def: '' }, sexo: { fn: sexo }, fecha_nacimiento: { de: 'fecha_nacimiento', tipo: 'fecha' },
      cedula: 'cedula', pasaporte: 'pasaporte', telefono: 'telefono', telefono2: 'telefono2', email: 'email', direccion: 'direccion', notas: 'notas',
      sin_documento: { de: 'sin_documento', tipo: 'bool', def: false }, nacionalidad: 'nacionalidad', etiquetas: { de: 'etiquetas', tipo: 'lista', def: '{}' },
      es_menor: { de: 'es_menor', tipo: 'bool', def: false }, tutor_nombre: 'tutor_nombre', tutor_parentesco: 'tutor_parentesco',
      tutor_cedula: 'tutor_cedula', tutor_telefono: 'tutor_telefono', activo: { de: 'activo', tipo: 'bool', def: true },
      creado_por: { de: 'creado_por', ref: U }, actualizado_por: { de: 'updated_by', ref: U },
      creado_en: { de: 'created_at', tipo: 'fechahora', def: AHORA() }, actualizado_en: { fn: (f) => f.updated_at ?? f.created_at, tipo: 'fechahora', def: AHORA() },
    },
  },
];
