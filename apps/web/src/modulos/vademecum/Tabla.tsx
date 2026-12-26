import type { ReactNode } from 'react';
import type { MedFila, PaginaVad, PermisosVad } from '@ecovita/shared';
import { BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Fila, Icono, Tabla, abrirMenu, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { CAJA_ICONO, CONC, POSOLOGIA, SUB, conK } from './clases';
import { colorCat, icoForma, sig, tipoMed, urlRecetar } from './util';

/** Lista del catálogo con la tabla del kit (en el celular cada fila pasa a tarjeta). Clic en la fila = ficha técnica. */
interface Props { d: PaginaVad; perm: PermisosVad; vista: string; ver: (id: number) => void; editar: (id: number) => void; estado: (m: MedFila, activar: boolean) => void; limpiar: () => void; filtrado: boolean; paginacion: ReactNode }
const VACIOS: Record<string, [string, string]> = {
  inactivos: ['No hay medicamentos desactivados', 'Los que desactives aparecerán aquí y podrás reactivarlos.'],
  controlados: ['No hay medicamentos controlados', 'Marca «Medicamento controlado» en la ficha para que pida confirmación al recetar.'],
  incompletos: ['Todas las fichas están completas', 'Cada medicamento tiene principio activo, dosis y posología sugerida.'],
};
const COLS = 'minmax(12rem, 1.5fr) minmax(8rem, 1fr) minmax(7rem, .85fr) minmax(8rem, 1fr) minmax(10rem, 1.3fr) 6rem minmax(7rem, auto) 9rem';
const BARRA = 'block h-1.5 w-full min-w-12 overflow-hidden rounded-full bg-muted [&>i]:block [&>i]:h-full [&>i]:rounded-full [&>i]:bg-primary';

export function TablaVad({ d, perm, vista, ver, editar, estado, limpiar, filtrado, paginacion }: Props) {
  if (!d.items.length) {
    if (filtrado) return <Vacio caso="sinResultados" titulo="Ningún medicamento coincide" detalle="Cambia la búsqueda o quita algún filtro." onLimpiar={limpiar} />;
    const [t, s] = VACIOS[vista] ?? ['El catálogo está vacío', 'Agrega el primer medicamento o importa un Excel.'];
    return <Vacio icono="pill" titulo={t} detalle={s} />;
  }
  const max = Math.max(1, ...d.items.map((m) => m.usos));
  const menu = (b: HTMLElement, m: MedFila) => abrirMenu(b, [
    { ico: 'book-open', txt: 'Ver ficha técnica', fn: () => ver(m.id) },
    perm.recetar && m.activo && { ico: 'pill', txt: 'Recetar este medicamento', href: urlRecetar(m.id) },
    perm.gestionar && { ico: 'pencil', txt: 'Editar', fn: () => editar(m.id) },
    perm.gestionar && '-',
    perm.gestionar && (m.activo ? { ico: 'eye-off', txt: 'Desactivar', danger: true, fn: () => estado(m, false) } : { ico: 'rotate-ccw', txt: 'Reactivar', fn: () => estado(m, true) }),
  ]);
  return (
    <Tabla etiqueta="Medicamentos" cols={COLS} paginacion={paginacion}
      cabeceras={['Medicamento', 'Principio activo', 'Presentación', 'Categoría', 'Posología sugerida', { texto: 'Recetado · 90 d', num: true }, 'Tipo']}>
      {d.items.map((m) => {
        const t = tipoMed(m), s = sig(m), pres = [m.concentracion, m.forma_farmaceutica].filter(Boolean).join(' · '), inc = m.falta.filter((x) => x !== 'contraindicaciones');
        return (
          <Fila key={m.id} color={t.k} onAbrir={() => ver(m.id)} clase={cn(!m.activo && 'opacity-60')}>
            <CeldaPrincipal inicio={<span className={CAJA_ICONO} style={conK(t.k)} aria-hidden="true"><Icono n={icoForma(m.forma_farmaceutica)} /></span>} onAbrir={() => ver(m.id)}
              nombre={<>{m.nombre_comercial}{m.concentracion && <span className={CONC}> {m.concentracion}</span>}</>} detalle={m.laboratorio || 'Laboratorio no indicado'} />
            <Celda etiqueta="Principio activo">{m.principio_activo ? <b className="font-semibold">{m.principio_activo}</b> : <Insignia tono="aviso">Falta</Insignia>}</Celda>
            <Celda etiqueta="Presentación">{pres || <span className={SUB}>—</span>}</Celda>
            <Celda etiqueta="Categoría">{m.categoria ? <Insignia color={colorCat(m.categoria)} punto>{m.categoria}</Insignia> : <span className={SUB}>—</span>}</Celda>
            <Celda etiqueta="Posología sugerida">{s ? <span className={POSOLOGIA}><Icono n="sparkles" /> {s}</span> : m.dosis_usual ? <span className="text-sm text-muted-foreground">{m.dosis_usual}</span>
              : <Insignia tono="aviso" icono="clipboard-pen-line">Sin posología</Insignia>}</Celda>
            <Celda etiqueta="Recetado · 90 d" num clase={cn(!m.usos && 'opacity-50')}><b>{nf(m.usos)}</b><span className={BARRA}><i style={{ width: `${(m.usos / max) * 100}%` }} /></span></Celda>
            <Celda etiqueta="Tipo"><span className="flex flex-wrap gap-1"><Insignia tono={t.tono} icono={t.i}>{t.t}</Insignia>{!m.activo && <Insignia icono="eye-off">Desactivado</Insignia>}
              {inc.length > 0 && <span title={`Falta: ${inc.join(', ')}`}><Insignia tono="aviso" icono="circle-alert">Incompleta</Insignia></span>}</span></Celda>
            <CeldaAcciones>
              <BotonIcono icono="book-open" etiqueta={`Ficha técnica de ${m.nombre_comercial}`} onClick={() => ver(m.id)} />
              {perm.gestionar && <BotonIcono icono="pencil" etiqueta={`Editar ${m.nombre_comercial}`} onClick={() => editar(m.id)} />}
              {perm.recetar && m.activo && <BotonIcono icono="pill" tono="ok" className="max-xl:hidden" href={urlRecetar(m.id)} etiqueta={`Recetar ${m.nombre_comercial}`} />}
              <BotonIcono icono="ellipsis" etiqueta={`Más acciones de ${m.nombre_comercial}`} onClick={(e) => menu(e.currentTarget, m)} />
            </CeldaAcciones>
          </Fila>
        );
      })}
    </Tabla>
  );
}
