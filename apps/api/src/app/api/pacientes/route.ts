import { Op, type WhereOptions } from 'sequelize';
import { listaPacientesQuery, type Paginado, type PacienteResumen } from '@ecomedicc/shared';
import { modelos } from '@/models';
import type { Paciente } from '@/models/Paciente';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';

export const runtime = 'nodejs';

/** Módulo piloto: lista de pacientes activos con búsqueda y paginación (equivale a `pacientes.php`). */
export const GET = conAuth('puede_ver_pacientes', async (req) => {
  const { q, pagina, porPagina } = listaPacientesQuery.parse(
    Object.fromEntries(new URL(req.url).searchParams),
  );
  const { Paciente } = modelos();

  const where: WhereOptions<Paciente> = { activo: 1 };
  if (q) {
    const like = { [Op.like]: `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` };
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

  const datos: PacienteResumen[] = rows.map((p) => ({
    id: p.id,
    codigo: p.codigo,
    nombre: p.nombre,
    apellido: p.apellido,
    cedula: p.cedula,
    telefono: p.telefono,
    email: p.email,
    fechaNacimiento: p.fechaNacimiento,
    sexo: p.sexo,
  }));

  return json<Paginado<PacienteResumen>>({ datos, total: count, pagina, porPagina });
});
