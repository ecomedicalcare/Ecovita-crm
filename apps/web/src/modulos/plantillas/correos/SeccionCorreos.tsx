import { useSearchParams } from 'react-router-dom';
import { CORREOS, SECCIONES_CORREO, defCorreo, type SeccionCorreo } from '@ecovita/shared';
import { Alternar, PestanasGoo, Vacio } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_CORREOS, listar } from './api';
import { FichaCorreo } from './FichaCorreo';
import { puedeSalir } from './estado';

/**
 * Plantillas › Correos (doc-5a y doc-5b, docs/propuesta-doc5.md): los correos al paciente de Certificados, Recetas y órdenes,
 * Facturas, Agenda y Médico-legales, cada sección con el permiso de edición de su módulo. La sección y el correo van en la URL (?seccion=&correo=)
 * para que los enlaces «Editar en Plantillas › Correos» de cada módulo abran el correo justo.
 */
export default function SeccionCorreos() {
  const { datos, error } = useConsulta(CLAVE_CORREOS, listar, { mantener: true });
  const [sp, setSp] = useSearchParams();
  if (error && !datos)
    return <Vacio icono="triangle-alert" error titulo="No se pudieron cargar los correos" detalle={String(error)} />;
  if (!datos)
    return (
      <div className="eco-esqueleto" aria-busy="true">
        <i />
        <i />
        <i />
      </div>
    );
  if (!datos.secciones.length)
    return (
      <Vacio
        icono="lock"
        titulo="Sin acceso a los correos"
        detalle="Cada correo lo edita quien puede editar su módulo."
      />
    );
  const pedido = defCorreo(sp.get('correo') ?? '');
  const seccion: SeccionCorreo =
    pedido && datos.secciones.includes(pedido.seccion)
      ? pedido.seccion
      : datos.secciones.includes(sp.get('seccion') as SeccionCorreo)
        ? (sp.get('seccion') as SeccionCorreo)
        : datos.secciones[0]!;
  const defs = CORREOS.filter((c) => c.seccion === seccion);
  const def = pedido?.seccion === seccion ? pedido : defs[0]!;
  const ficha = datos.correos.find((c) => c.clave === def.clave);
  const ir = async (s: Record<string, string>) => {
    if (!(await puedeSalir())) return; // BTN-001: no perder lo escrito sin aviso
    setSp(
      (x) => {
        for (const [k, v] of Object.entries(s)) x.set(k, v);
        return x;
      },
      { replace: true },
    );
  };
  return (
    <div className="flex min-w-0 flex-col gap-6">
      {datos.secciones.length > 1 && (
        <PestanasGoo
          etiqueta="Correos por módulo"
          activa={seccion}
          onCambiar={(v) => void ir({ seccion: v, correo: CORREOS.find((c) => c.seccion === v)!.clave })}
          pestanas={datos.secciones.map((s) => ({
            valor: s,
            etiqueta: SECCIONES_CORREO[s].etiqueta,
            icono: SECCIONES_CORREO[s].icono,
          }))}
        />
      )}
      {defs.length > 3 && (
        // doc-5b: la Agenda tiene 6 avisos; Alternar es para 2 o 3 opciones, así que van como fichas que se encienden
        <div role="group" aria-label="Correo" className="flex flex-wrap gap-2">
          {defs.map((d) => (
            <Chip key={d.clave} className="pointer-coarse:h-12" seleccionado={d.clave === def.clave} onClick={() => void ir({ seccion, correo: d.clave })}>
              {d.etiqueta}
            </Chip>
          ))}
        </div>
      )}
      {defs.length > 1 && defs.length <= 3 && (
        <Alternar
          className="self-start"
          etiqueta="Correo"
          valor={def.clave}
          onCambiar={(v) => void ir({ seccion, correo: v })}
          opciones={defs.map((d) => ({ valor: d.clave, etiqueta: d.etiqueta }))}
        />
      )}
      {ficha && <FichaCorreo key={def.clave} def={def} ficha={ficha} marca={datos.marca} />}
    </div>
  );
}
