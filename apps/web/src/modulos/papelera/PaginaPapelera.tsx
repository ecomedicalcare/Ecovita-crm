import { useRef } from 'react';
import { NOMBRES_PESTANA_PAPELERA, esPestanaPapelera, type FilaPapeleraGeneral } from '@ecovita/shared';
import { BarraLista, Boton, Buscador, CabeceraPagina, Cargando, ConteoElegidos, EstadoCarga, Lista, Pagina, PestanasGoo, Seleccion, Vacio, nf } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { ICONO_PESTANA } from './iconos';
import { ModalFallidos } from './ModalFallidos';
import { PanelVerPapelera } from './PanelVer';
import { TablaPapelera } from './TablaPapelera';
import { usePapelera, type EstadoPapelera } from './usePapelera';

const TODOS = '_todos';

function SinNada({ p }: { p: EstadoPapelera }) {
  const t = p.filtros.pestana, dias = p.resumen.datos?.pestanas.find((x) => x.clave === t)?.dias;
  if (p.filtrando) return <Vacio icono="search-x" titulo="Nada con ese filtro" detalle="Cambia la búsqueda o quita los filtros."
    extra={<Boton tamano="sm" variante="soft" icono="x" onClick={() => { p.setQ(''); p.poner({ q: null, por: null, vence: null, p: null }); }}>Quitar filtros</Boton>} />;
  return <Vacio icono="trash-2" titulo={t === 'todo' ? 'La papelera está vacía' : `No hay nada borrado en ${NOMBRES_PESTANA_PAPELERA[t]}`}
    detalle={dias ? `Lo que se elimine aquí se podrá restaurar durante ${dias} días.` : 'Lo que se elimine en cada módulo aparecerá aquí y se podrá restaurar.'} />;
}

/**
 * Papelera general (pap-3, plan §3; boceto aprobado por Carlos el 1-ene-2027): una pestaña por módulo, filtros, lista con
 * lote y panel Ver. Borrar para siempre y
 * «Vaciar vencidos» (pap-4) salen solo al superadministrador y nunca en lo protegido.
 */
export default function PaginaPapelera() {
  const p = usePapelera(), r = p.resumen.datos, f = p.filtros, n = p.elegidas.length;
  // El panel conserva su contenido mientras se cierra
  const ultima = useRef<FilaPapeleraGeneral | null>(null);
  if (p.ver) ultima.current = p.ver;
  const cuenta = new Map(r?.pestanas.map((x) => [x.clave, x.total]));
  return (
    <Pagina>
      <CabeceraPagina icono="trash-2" titulo="Papelera" sub={r ? `${nf(r.total)} ${r.total === 1 ? 'elemento' : 'elementos'} · ${nf(r.vencen_semana)} ${r.vencen_semana === 1 ? 'vence' : 'vencen'} esta semana`
        : 'Lo que se elimina en cada módulo, para verlo o restaurarlo.'}
        // Con un filtro puesto no sale: vacía la pestaña entera, no solo lo que se ve
        acciones={p.vencidos > 0 && !p.filtrando && <Boton variante="danger-ghost" icono="trash" disabled={p.ocupado} onClick={() => void p.vaciar()}>Vaciar vencidos ({nf(p.vencidos)})</Boton>} />
      <PestanasGoo etiqueta="Módulos de la papelera" activa={f.pestana} onCambiar={(v) => p.poner({ tab: esPestanaPapelera(v) ? v : null, p: null }, true)}
        // P5: las pestañas vacías muestran su 0 (el kit oculta el 0 numérico; como texto se ve apagado)
        pestanas={[{ valor: 'todo', etiqueta: 'Todo', icono: 'layers', contador: r && String(r.total) },
          ...p.visibles.map((x) => ({ valor: x, etiqueta: NOMBRES_PESTANA_PAPELERA[x], icono: ICONO_PESTANA[x], contador: r && String(cuenta.get(x) ?? 0) }))]} />
      <Lista etiqueta="Elementos en la papelera">
        <BarraLista etiqueta="Buscar y filtrar la papelera">
          <Buscador valor={p.q} onCambiar={p.setQ} placeholder="Nombre, código, paciente o motivo" etiqueta="Buscar en la papelera" />
          <Seleccion className="min-w-0 sm:w-52" aria-label="Quién lo borró" valor={f.por || TODOS} onCambiar={(v) => p.poner({ por: v === TODOS ? null : v, p: null })}
            opciones={[{ valor: TODOS, etiqueta: 'Cualquier usuario' }, ...(r?.personas ?? []).map((u) => ({ valor: String(u.id), etiqueta: u.nombre }))]} />
          <Chip amplio seleccionado={f.pronto} icono="hourglass" onClick={() => p.poner({ vence: f.pronto ? null : '1', p: null })}>Vence esta semana</Chip>
        </BarraLista>
        {n > 0 && <div className="flex flex-wrap items-center gap-2 p-4" role="group" aria-label="Elementos elegidos">
          <ConteoElegidos n={n} texto={n === 1 ? 'elegido' : 'elegidos'} />
          <Boton variante="primary" tamano="sm" icono="rotate-ccw" disabled={p.ocupado} onClick={() => void p.restaurar(p.elegidas)}>Restaurar</Boton>
          {p.elegidas.some((x) => x.puede_borrar) && <Boton variante="danger-ghost" tamano="sm" icono="trash" disabled={p.ocupado} onClick={() => void p.borrar(p.elegidas)}>Borrar para siempre</Boton>}
          <Boton variante="ghost" tamano="sm" onClick={() => p.setSel(new Set())}>Quitar selección</Boton>
        </div>}
        <EstadoCarga q={p.lista} titulo="No se pudo cargar la papelera" cargando={<Cargando clase="p-4" />}>
          {p.filas.length ? <TablaPapelera p={p} /> : <SinNada p={p} />}
        </EstadoCarga>
      </Lista>
      <PanelVerPapelera p={p} ultima={ultima.current} />
      <ModalFallidos p={p} />
    </Pagina>
  );
}
