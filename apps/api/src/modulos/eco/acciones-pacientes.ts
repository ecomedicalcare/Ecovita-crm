import { pacienteSchema, telefonoValido, type HechoEco, type PedidoEco } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { err, type Quien } from '../agenda/comun';
import { moverPapelera } from '../pacientes/acciones';
import { buscarDuplicados, mensajeDup } from '../pacientes/duplicados';
import { crearPaciente } from '../pacientes/guardar';
import { decir, falta, permite, proponerla, type Cuerpo } from './acciones-comun';
import { cedulaBuena } from './ordenes-citas';

/** eco-13 · Registrar un paciente con lo básico. Si puede que ya exista, no se crea otro: se abre su ficha. */
type Nuevo = Extract<PedidoEco, { que: 'paciente_crear' }>;
const ficha = (id: number) => ({ tipo: 'ir', ruta: `/pacientes/${id}`, txt: 'Abrir su ficha' }) as const;
const duplicado = (p: Nuevo) => buscarDuplicados({ nombre: p.nombre, apellido: p.apellido, cedula: p.cedula, telefono: p.telefono });

export async function proponerPaciente(p: Nuevo): Promise<Cuerpo> {
  if (!p.nombre) return falta('¿Cómo se llama?', 'Dime el nombre y el apellido.', p);
  if (!p.apellido) return falta(`¿Cuál es el apellido de ${p.nombre}?`, 'Dime uno o los dos apellidos.', p);
  if (!cedulaBuena(p.cedula)) return falta('Esa cédula no es válida', `Revisa ${p.cedula}: el último dígito no coincide. Dímela otra vez o sigue sin ella.`, { ...p, cedula: '' }, [{ txt: 'Seguir sin cédula', pedido: { ...p, cedula: '' } }]);
  const d = await duplicado(p);
  if (d.existe) return decir('Puede que ya esté registrado', `${mensajeDup(d)} Si es otra persona, regístrala en el formulario.`, { acciones: [ficha(d.coincidencias[0]!.id), { tipo: 'ir', ruta: '/pacientes/nuevo', txt: 'Formulario completo' }] });
  if (!telefonoValido(p.telefono)) return falta(`¿Cuál es el teléfono de ${p.nombre}?`, 'Dime los 10 dígitos.', { ...p, telefono: '' });
  if (!p.sexo) return falta('¿Es mujer u hombre?', 'Hace falta para su ficha.', p, [{ txt: 'Mujer', pedido: { ...p, sexo: 'F' } }, { txt: 'Hombre', pedido: { ...p, sexo: 'M' } }]);
  return proponerla({ pedido: p, titulo: 'Registrar este paciente', filas: [{ txt: 'Nombre', valor: p.nombre }, { txt: 'Apellido', valor: p.apellido }, { txt: 'Teléfono', valor: p.telefono }, { txt: 'Cédula', valor: p.cedula || 'Sin cédula por ahora' }, { txt: 'Sexo', valor: p.sexo === 'F' ? 'Mujer' : 'Hombre' }] });
}

export async function hacerPaciente(q: Quien, x: Nuevo, p: Peticion): Promise<HechoEco> {
  if (!x.sexo || !telefonoValido(x.telefono) || !cedulaBuena(x.cedula)) throw err('A ese registro todavía le falta un dato.');
  const listo = (id: number, codigo: string | null): HechoEco => ({ texto: `Listo, registré a ${x.nombre} ${x.apellido}${codigo ? ` (${codigo})` : ''}. Si quieres, dime «agéndale una cita».`, accion: ficha(id), deshacer: permite(q, 'paciente_quitar') ? { que: 'paciente_quitar', id } : null, contexto: { paciente: id }, voz: 'Listo, ya está registrado. Si quieres, dime «agéndale una cita».' });
  // Un segundo toque o un reintento de la red no crea otro igual
  const ya = await uno<{ id: number; codigo: string | null }>(`SELECT id, codigo FROM clinico.pacientes WHERE creado_por = :u AND nombre = :n AND apellido = :a AND telefono = :t AND deleted_at IS NULL AND creado_en > now() - interval '1 minute' LIMIT 1`, { u: q.uid, n: x.nombre, a: x.apellido, t: x.telefono });
  if (ya) return listo(Number(ya.id), ya.codigo);
  const r = await crearPaciente(q.uid, pacienteSchema.parse({ nombre: x.nombre, apellido: x.apellido, telefono: x.telefono, cedula: x.cedula, sexo: x.sexo }), false, p);
  if (!r.success) throw err(r.error, 409, 'conflicto');
  return listo(r.id, r.codigo);
}

export async function quitarPaciente(q: Quien, id: number, p: Peticion): Promise<string> {
  if (await uno('SELECT 1 AS x FROM agenda.citas WHERE paciente_id = :id AND deleted_at IS NULL LIMIT 1', { id })) throw err('Ya tiene una cita: su ficha se queda. Si hace falta, quítala desde Pacientes.', 409, 'conflicto');
  const r = await moverPapelera(q.uid, [id], 'Eco lo registró y se deshizo', p);
  if (!r.success) throw err(r.error, 409, 'conflicto');
  return 'Lo deshice. Esa ficha está en la papelera de Pacientes.';
}
