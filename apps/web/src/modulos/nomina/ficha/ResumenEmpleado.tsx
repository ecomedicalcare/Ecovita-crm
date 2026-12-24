import { FORMAS_PAGO, TIPOS_EMPLEADO, nombreDe, type EmpleadoEntrada } from '@ecovita/shared';
import { Boton, Icono, money } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_ENLACES, CLAVE_ESTRUCTURA, enlaces, estructura } from '../api';
import { TITULO } from '../clases';
import { dia } from '../textos';

/**
 * Último paso de «Nuevo empleado» (M3, asistente con vista previa): lo que se va a crear, por bloque, con «Cambiar»
 * para volver al paso. Solo muestra lo escrito (lo vacío no ocupa lugar). La cuenta del banco sale con sus 4 últimos.
 */
type Fila = [string, string | null | undefined];

function Bloque({ titulo, icono, filas, cambiar }: { titulo: string; icono: string; filas: Fila[]; cambiar: () => void }) {
  return (
    <section className="flex min-w-0 flex-col gap-2" aria-label={titulo}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={TITULO}><Icono n={icono} /> {titulo}</h3>
        <Boton tamano="sm" icono="pencil" onClick={cambiar}>Cambiar</Boton>
      </div>
      <dl className="m-0 grid min-w-0 grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {filas.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className="flex min-w-0 flex-col">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="m-0 break-words font-medium">{v}</dd>
          </div>))}
      </dl>
    </section>
  );
}

export function ResumenEmpleado({ f, irA }: { f: EmpleadoEntrada; irA: (paso: number) => void }) {
  const { datos: est } = useConsulta(CLAVE_ESTRUCTURA, estructura);
  const { datos: enl } = useConsulta(CLAVE_ENLACES, enlaces);
  const cargo = est?.cargos.find((c) => c.id === f.cargo_id);
  const nivel = cargo?.niveles.find((n) => n.id === f.nivel_id);
  const centro = est?.centros.find((c) => c.id === f.centro_costo_id);
  const cuenta = f.cuenta?.replace(/\D/g, '');
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <p className="m-0 text-sm text-muted-foreground">Revisa los datos antes de crear la ficha. Después podrás agregar el salario con su historial, la familia y los documentos.</p>
      <Bloque titulo="Persona" icono="user-round" cambiar={() => irA(0)} filas={[
        ['Nombre', `${f.nombres} ${f.apellidos}`.trim()], ['Cédula o pasaporte', f.documento], ['Código', f.codigo || 'Se asigna solo'],
        ['Sexo', f.sexo === 'F' ? 'Femenino' : f.sexo === 'M' ? 'Masculino' : null], ['Nacimiento', f.nacimiento ? dia(f.nacimiento) : null],
        ['Teléfono', f.telefono], ['Correo', f.correo], ['Dirección', f.direccion], ['NSS', f.nss],
        ['Emergencia', [f.emergencia_nombre, f.emergencia_parentesco, f.emergencia_telefono].filter(Boolean).join(' · ')]]} />
      <Bloque titulo="Puesto y pago" icono="briefcase" cambiar={() => irA(1)} filas={[
        ['Tipo', nombreDe(TIPOS_EMPLEADO, f.tipo ?? 'fijo')], ['Ingreso', f.ingreso ? dia(f.ingreso) : null],
        ['Departamento', est?.departamentos.find((d) => d.id === f.departamento_id)?.nombre], ['Cargo', cargo?.nombre],
        ['Nivel salarial', nivel ? `${nivel.nivel}: ${money(nivel.minimo)} a ${money(nivel.maximo)}` : null], ['Centro de costo', centro ? `${centro.codigo} · ${centro.nombre}` : null],
        ['Salario de ingreso', f.salario !== undefined ? money(f.salario) : null], ['Socio o dueño', f.socio ? 'Sí' : 'No'],
        ['Usuario de Ecognia', enl?.usuarios.find((u) => u.id === f.usuario_id)?.nombre], ['Ficha de médico', enl?.medicos.find((m) => m.id === f.medico_id)?.nombre],
        ['Forma de pago', nombreDe(FORMAS_PAGO, f.forma_pago ?? 'transferencia')], ['Banco', [f.banco, f.tipo_cuenta, cuenta ? `•••• ${cuenta.slice(-4)}` : ''].filter(Boolean).join(' · ')],
        ['Notas', f.notas]]} />
    </div>
  );
}
