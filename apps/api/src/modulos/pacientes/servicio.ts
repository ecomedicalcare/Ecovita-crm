import { Op, type WhereOptions } from 'sequelize';
import type { ListaPacientesQuery, Paginado, PacienteResumen } from '@ecovita/shared';
import { modelos } from '@/models';
import type { Paciente } from '@/models/Paciente';

/**
 * Lógica del módulo Pacientes (consultas y reglas), separada de las rutas HTTP.
 * Equivale a la parte de datos de pacientes.php / pacientes-actions.php.
 */

/** Escapa los comodines de LIKE para que la búsqueda sea literal. */
const comoLike = (texto: string) => ({ [Op.like]: `%${texto.replace(/[\\%_]/g, (c) => `\\${c}`)}%` });

export async function listarPacientes({ q, pagina, porPagina }: ListaPacientesQuery): Promise<Paginado<PacienteResumen>> {
  const { Paciente } = modelos();

  const where: WhereOptions<Paciente> = { activo: 1 };
  if (q) {
    const like = comoLike(q);
    Object.assign(where, {
      [Op.or]: [{ nombre: like }, { apellido: like }, { cedula: like }, { codigo: like }, { telefono: like }],
    });
  }

  const { rows, count } = await Paciente.findAndCountAll({
    where,
    attributes: ['id', 'codigo', 'nombre', 'apellido', 'cedula', 'telefono', 'email', 'fechaNacimiento', 'sexo'],
    order: [['id', 'DESC']],
    limit: porPagina,
    offset: (pagina - 1) * porPagina,
  });

  const datos = rows.map(
    (p): PacienteResumen => ({
      id: p.id,
      codigo: p.codigo,
      nombre: p.nombre,
      apellido: p.apellido,
      cedula: p.cedula,
      telefono: p.telefono,
      email: p.email,
      fechaNacimiento: p.fechaNacimiento,
      sexo: p.sexo,
    }),
  );

  return { datos, total: count, pagina, porPagina };
}
