import { CampoArea, Campo } from '@/components/ecognia/Campos';
import type { Reserva } from './useReserva';

/** Paso 3: quién viene a la cita. La cédula es opcional; teléfono y correo son para confirmarla. */
export function PasoDatos({ r }: { r: Reserva }) {
  const { datos: d, errores: e } = r;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Campo etiqueta="Nombre y apellido" obligatorio autoComplete="name" value={d.nombre} maxLength={120}
        onChange={(x) => r.cambiar('nombre', x.target.value)} error={e.nombre} className="sm:col-span-2" />
      <Campo etiqueta="Cédula o pasaporte" autoComplete="off" value={d.documento} maxLength={20}
        onChange={(x) => r.cambiar('documento', x.target.value)} error={e.documento} ayuda="Opcional: agiliza tu registro al llegar." />
      <Campo etiqueta="Teléfono" obligatorio type="tel" inputMode="tel" autoComplete="tel" value={d.telefono} maxLength={20}
        onChange={(x) => r.cambiar('telefono', x.target.value)} error={e.telefono} placeholder="809 555 1234" />
      <Campo etiqueta="Correo" obligatorio type="email" inputMode="email" autoComplete="email" value={d.email} maxLength={150}
        onChange={(x) => r.cambiar('email', x.target.value)} error={e.email} className="sm:col-span-2" ayuda="Te enviamos aquí la confirmación de la cita." />
      <CampoArea etiqueta="Nota para la clínica" value={d.mensaje} maxLength={2000} rows={3}
        onChange={(x) => r.cambiar('mensaje', x.target.value)} error={e.mensaje} className="sm:col-span-2" ayuda="Opcional: indicación médica, seguro o lo que debamos saber." />
    </div>
  );
}
