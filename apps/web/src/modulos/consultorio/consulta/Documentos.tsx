import { tienePermiso, type ConsultaConsultorio } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { BotonEnlace, Tarjeta } from '@/kit';
import { SeccionPanel } from '@/components/ecognia/Bloques';
import { enCrm } from '../../historia/api';

/**
 * Documentos de la consulta: abren el módulo de cada uno, ya con el paciente (y la consulta) puestos, en otra pestaña para
 * no soltar lo que se está escribiendo. con-4 los trae a esta misma pantalla, con Licencia médica y Constancia.
 */
export function Documentos({ d }: { d: ConsultaConsultorio }) {
  const { usuario } = useAuth();
  const p = (x: Parameters<typeof tienePermiso>[2]) => tienePermiso(usuario?.permisos ?? [], usuario?.rol, x);
  const { id, historia_clinica_id: hc } = d.detalle.consulta, pid = d.expediente.paciente.id;
  const botones = [
    p('puede_crear_indicaciones') && ['Receta', 'pill', enCrm.receta(pid, { consulta: id, hc })],
    p('puede_crear_indicaciones') && ['Análisis y estudios', 'flask-conical', enCrm.orden(pid, id)],
    p('puede_crear_certificados') && ['Certificado médico', 'file-badge', enCrm.certificadoNuevo(pid)],
  ].filter((x): x is string[] => !!x);
  if (!botones.length) return null;
  return (
    <Tarjeta>
      <SeccionPanel titulo="Documentos de esta consulta" icono="files" className="gap-4">
        <p className="m-0 text-sm text-muted-foreground">Se abren en otra pestaña con el paciente ya puesto.</p>
        <div className="flex flex-wrap gap-2 pointer-coarse:*:min-h-12">{botones.map(([t, ico, href]) => <BotonEnlace key={t} icono={ico} href={href} target="_blank" rel="noopener">{t}</BotonEnlace>)}</div>
      </SeccionPanel>
    </Tarjeta>
  );
}
