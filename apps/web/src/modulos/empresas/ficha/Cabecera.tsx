import { coberturaEmp, type FichaEmp } from '@ecovita/shared';
import { Codigo, TarjetasCifra, fecha, type Cifra } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { LogoEditable } from './LogoEditable';

/** Fecha corta para la tarjeta («22 nov»): la completa va en la nota, así no se sale en el celular. */
const corta = (f: string) => new Date(`${f.slice(0, 10)}T12:00`).toLocaleDateString('es-DO', { day: 'numeric', month: 'short' }).replace('.', '');

/** Cabecera de la ficha: logo, nombre, estado, sector y RNC, y las cuatro tarjetas de cifra de la empresa. */
export function Cabecera({ d, ir }: { d: FichaEmp; ir: (tab: string) => void }) {
  const e = d.empresa, s = d.stats, hc = e.cantidad_empleados, cob = coberturaEmp(s.vinculados, hc);
  const cifras: Cifra[] = [
    { icono: 'hard-hat', etiqueta: 'Empleados vinculados', valor: s.vinculados, onClick: () => ir('empleados'),
      nota: hc ? `de ${hc} en la plantilla` : 'Sin plantilla indicada' },
    { icono: 'stethoscope', etiqueta: 'Evaluaciones', valor: s.evaluaciones, onClick: d.perm.evaluaciones ? () => ir('evaluaciones') : undefined,
      nota: `${s.finalizadas} finalizadas`, grafico: s.evaluaciones ? { tipo: 'medidor', valor: s.finalizadas, total: s.evaluaciones } : undefined,
      cambio: s.borradores ? { texto: `${s.borradores} por terminar`, tono: 'aviso' } : undefined },
    { icono: 'users-round', etiqueta: 'Cobertura', valor: cob === null ? '—' : `${cob}%`,
      nota: hc ? `${s.vinculados} de ${hc} empleados` : 'Indica la plantilla en «Editar»', grafico: hc ? { tipo: 'medidor', valor: s.vinculados, total: hc } : undefined },
    { icono: 'calendar-check', etiqueta: 'Última evaluación', valor: e.ultima_eval ? corta(e.ultima_eval) : '—',
      nota: e.ultima_eval ? fecha(e.ultima_eval) : e.creado_en ? `Registrada el ${fecha(e.creado_en)}` : 'Sin evaluaciones' },
  ];
  return (
    <>
      <section className="flex min-w-0 flex-wrap items-center gap-4" aria-label="Empresa">
        <LogoEditable id={e.id} nombre={e.nombre} logo={e.logo} editar={d.perm.editar} />
        <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1.5">
          <h1 className="m-0 text-2xl leading-tight font-extrabold wrap-anywhere text-foreground">{e.nombre}</h1>
          {e.nombre_comercial && <p className="m-0 text-sm text-muted-foreground">{e.nombre_comercial}</p>}
          <div className="flex flex-wrap items-center gap-1.5">
            <Insignia tono={e.activo ? 'ok' : 'aviso'}>{e.activo ? 'Activa' : 'Inactiva'}</Insignia>
            {e.sector && <Insignia icono="tag">{e.sector}</Insignia>}
            {e.rnc && <Codigo>RNC {e.rnc}</Codigo>}
          </div>
        </div>
      </section>
      <TarjetasCifra cifras={cifras} etiqueta="Cifras de la empresa" />
    </>
  );
}
