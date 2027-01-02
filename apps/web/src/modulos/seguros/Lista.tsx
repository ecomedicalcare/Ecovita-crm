import type { Ars } from '@ecovita/shared';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila, Tabla, abrirMenu, nf } from '@/kit';
import { cn } from '@/lib/utils';

/** Lista de ARS con la tabla del kit (la de Órdenes, columna «Acciones»). */
interface Props { items: Ars[]; editable: boolean; abrir: (a: Ars) => void; alternar: (a: Ars) => void; tarifario: (a: Ars) => void; eliminar: (a: Ars) => void }
const COLS = 'minmax(14rem, 2fr) minmax(9rem, 1fr) minmax(10rem, 1.2fr) minmax(8rem, 1fr) 8.5rem';
const PEQUENO = 'text-xs text-muted-foreground';

export function ListaArs({ items, editable, abrir, alternar, tarifario, eliminar }: Props) {
  return (
    <Tabla etiqueta="ARS" cols={COLS} cabeceras={['ARS', 'RNC', 'Autorizaciones', { texto: 'Por cobrar', num: true }]}>
      {items.map((a) => (
        <Fila key={a.id} clase={cn(!a.activa && 'opacity-60')} onAbrir={() => abrir(a)}>
          <CeldaPrincipal inicio={<CajaIcono icono="shield-plus" />} nombre={a.nombre} onAbrir={() => abrir(a)}
            detalle={<span className="flex flex-wrap items-center gap-1"><Insignia tono={a.publica ? 'aviso' : 'info'}>{a.publica ? 'Pública · B15/E45' : 'Privada · B01/E31'}</Insignia>
              {!a.activa && <Insignia>Inactiva</Insignia>}</span>} />
          <Celda etiqueta="RNC">{a.rnc ? <Codigo>{a.rnc}</Codigo> : <small className="text-xs font-semibold text-aviso-texto">Falta el RNC</small>}</Celda>
          <Celda etiqueta="Autorizaciones"><b className="wrap-anywhere">{a.telefono || a.correo || '—'}</b>{a.telefono && a.correo && <small className={cn(PEQUENO, 'wrap-anywhere')}>{a.correo}</small>}</Celda>
          <Celda etiqueta="Por cobrar" num><b>RD$ {nf(a.por_cobrar, 2)}</b>
            <small className={PEQUENO}>Glosas: {a.glosa_asume === 'paciente' ? 'las paga el paciente' : 'las asume la clínica'}</small></Celda>
          <CeldaAcciones>
            <BotonIcono icono={editable ? 'pencil' : 'eye'} etiqueta={editable ? 'Editar' : 'Ver'} onClick={() => abrir(a)} />
            {/* Dos botones: con más, en táctil (48 px) se salían de la tarjeta */}
            {editable ? <BotonIcono icono="ellipsis-vertical" etiqueta={`Más acciones de ${a.nombre}`} onClick={(e) => abrirMenu(e.currentTarget, [
              { ico: 'list-checks', txt: 'Tarifario', fn: () => tarifario(a) },
              { ico: a.activa ? 'archive' : 'rotate-ccw', txt: a.activa ? 'Desactivar' : 'Activar', fn: () => alternar(a) },
              '-', { ico: 'trash-2', txt: 'Enviar a la papelera', danger: true, fn: () => eliminar(a) },
            ])} /> : <BotonIcono icono="list-checks" etiqueta="Tarifario" onClick={() => tarifario(a)} />}
          </CeldaAcciones>
        </Fila>))}
    </Tabla>
  );
}
