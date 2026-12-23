import { useState } from 'react';
import { TIPOS_PRESTAMO, nombreDe, nombreQuincena, type PrestamoDetalle } from '@ecovita/shared';
import { AccionesCabecera, Apilado, Boton, Celda, Icono, money, nf, Panel, Tabla, Vacio, CeldaTitulo } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { anularPrestamo, clavePrestamo, pausarCuota, prestamo, revisarPrestamo } from '../api';
import { APOYO, TITULO } from '../clases';
import { dia } from '../textos';
import { EstadoPre, conMotivo, hacer } from '../novedades/comun';
import { ModalDinero } from './ModalDinero';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * Detalle de un préstamo o avance (nom-2) en el panel lateral: cifras, tabla de cuotas, movimientos (desembolso, abonos,
 * cuotas y anulación con su asiento) y las acciones que tocan según el estado y los permisos de quien mira.
 */
export interface Permisos { editar: boolean; aprobar: boolean; pagar: boolean }
const MOV: Record<string, string> = { desembolso: 'Desembolso', abono: 'Abono', cuota: 'Cuota cobrada en nómina', anulacion: 'Anulación (devuelto)' };
const COLS_CUOTAS = 'minmax(4rem, .4fr) minmax(12rem, 1.6fr) minmax(7rem, .8fr) minmax(7rem, .8fr)';

export function PanelPrestamo({ id, permisos, onCerrar }: { id: number | null; permisos: Permisos; onCerrar: () => void }) {
  const { datos: p, error } = useConsulta(clavePrestamo(id ?? 0), () => prestamo(id ?? 0), { activa: !!id });
  const [dinero, setDinero] = useState<'desembolso' | 'abono' | 'saldar' | null>(null);
  const listo = p && p.id === id;
  return (
    <Panel abierto={!!id} onCerrar={onCerrar} ancho antetitulo={listo ? nombreDe(TIPOS_PRESTAMO, p.tipo) : 'Préstamo'} iconoAntetitulo="hand-coins"
      nombre={listo ? p.empleado : 'Cargando…'} meta={listo ? <EstadoPre e={p.estado} /> : undefined}
      pie={listo ? <Acciones p={p} permisos={permisos} dinero={setDinero} /> : undefined}>
      {error && !listo ? <Vacio error icono="circle-x" titulo="No se pudo abrir el préstamo" detalle={String(error)} />
        : !listo ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : <Detalle p={p} />}
      {listo && <ModalDinero p={p} modo={dinero} onCerrar={() => setDinero(null)} />}
    </Panel>
  );
}

function Acciones({ p, permisos, dinero }: { p: PrestamoDetalle; permisos: Permisos; dinero: (m: 'desembolso' | 'abono' | 'saldar') => void }) {
  const revisar = permisos.aprobar && p.estado === 'registrado' && !p.propia && !p.suyo;
  // Control interno: quien aprobó no desembolsa y nadie mueve el dinero de su propio préstamo
  const pagar = permisos.pagar && !p.suyo;
  const anular = !p.suyo && permisos.editar && (['registrado', 'aprobado'].includes(p.estado) || (pagar && p.estado === 'activo' && !p.cobradas));
  const principal = revisar ? { icono: 'check', texto: 'Aprobar', onClick: () => void hacer(() => revisarPrestamo(p.id, 'aprobar')) }
    : pagar && !p.aprobo && p.estado === 'aprobado' ? { icono: 'arrow-up-from-line', texto: 'Desembolsar', onClick: () => dinero('desembolso') }
    : pagar && p.estado === 'activo' ? { icono: 'arrow-down-to-line', texto: 'Abonar', onClick: () => dinero('abono') } : null;
  const mas = [
    ...(revisar ? [{ ico: 'x', txt: 'Rechazar', fn: () => void conMotivo('¿Rechazar el préstamo?', 'Rechazar', (n) => revisarPrestamo(p.id, 'rechazar', n)) }] : []),
    ...(pagar && p.estado === 'activo' ? [{ ico: 'circle-check-big', txt: `Saldar (${money(p.saldo)})`, fn: () => dinero('saldar') }] : []),
    ...(permisos.editar && p.estado === 'activo' && !p.suyo ? [{ ico: 'calendar-clock', txt: 'Pausar la próxima cuota', fn: () => void hacer(() => pausarCuota(p.id)) }] : []),
    ...(anular ? [{ ico: 'ban', txt: 'Anular', danger: true, fn: () => void conMotivo('¿Anular el préstamo?', 'Anular', (n) => anularPrestamo(p.id, n)) }] : []),
  ];
  const motivo = p.suyo ? 'Es a tu nombre: lo maneja otra persona.' : p.estado === 'registrado' && p.propia ? 'Lo registraste tú: lo aprueba otra persona.'
    : p.estado === 'aprobado' && p.aprobo && permisos.pagar ? 'Lo aprobaste tú: lo desembolsa otra persona.' : null;
  if (!principal && !mas.length) return motivo ? <p className={APOYO}>{motivo}</p> : null;
  return (
    <AccionesCabecera celular={[]} mas={mas}>
      {principal && <Boton variante="primary" icono={principal.icono} onClick={principal.onClick}>{principal.texto}</Boton>}
    </AccionesCabecera>
  );
}

function Detalle({ p }: { p: PrestamoDetalle }) {
  return (
    <Apilado>
      <dl className="m-0 grid grid-cols-1 gap-4 xs:grid-cols-2 sm:grid-cols-4">
        {[['Monto', money(p.monto)], ['Saldo', money(p.saldo)], ['Cuotas', p.tipo === 'avance' ? 'Una' : `${nf(p.cobradas)} de ${nf(p.cuotas)}`],
          ['Próxima', p.proxima ? `${money(p.cuota)}` : 'Ninguna']].map(([k, v]) => (
          <div key={k} className="flex min-w-0 flex-col gap-2"><dt className={TITULO}>{k}</dt><dd className="m-0 text-lg font-bold tabular-nums">{v}</dd></div>))}
      </dl>
      <p className={APOYO}>{p.propia ? 'Lo registraste tú' : `Registró ${p.registrado_por ?? 'Sistema'}`} el {dia(p.registrado_en)}.{p.motivo && ` Motivo: ${p.motivo}.`}
        {p.nota_estado && ` Nota: ${p.nota_estado}.`} Sin intereses; la regalía nunca descuenta cuotas.</p>
      <h3 className={TITULO}><Icono n="list-ordered" /> Tabla de cuotas</h3>
      {p.tabla.length ? (
        <Tabla etiqueta="Cuotas" cols={COLS_CUOTAS} cabeceras={['N.º', 'Quincena', { texto: 'Cuota', num: true }, 'Estado']} acciones={false}>
          {p.tabla.map((c) => (
            <div key={c.numero} role="row" className="ck-fila">
              <CeldaTitulo><b className="tabular-nums">{c.numero}</b></CeldaTitulo>
              <Celda etiqueta="Quincena">{nombreQuincena(c.quincena)}</Celda>
              <Celda etiqueta="Cuota" num><span>{money(c.monto)}</span></Celda>
              <Celda etiqueta="Estado"><Insignia tono={c.estado === 'cobrada' ? 'ok' : 'neutro'}>{c.estado === 'cobrada' ? 'Cobrada' : 'Pendiente'}</Insignia></Celda>
            </div>))}
        </Tabla>
      ) : <p className={APOYO}>No quedan cuotas.</p>}
      <h3 className={TITULO}><Icono n="arrow-left-right" /> Movimientos</h3>
      {p.movimientos.length ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">
          {p.movimientos.map((m) => (
            <li key={m.id} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
              <span className="min-w-0"><b>{MOV[m.tipo]}</b> · {dia(m.fecha)}{m.origen && ` · ${m.origen}`}{m.asiento && ` · asiento ${m.asiento}`}{m.nota && ` · ${m.nota}`}</span>
              <b className="tabular-nums">{money(m.monto)}</b>
            </li>))}
        </ul>
      ) : <p className={APOYO}>Aún no sale dinero: se desembolsa desde Tesorería cuando esté aprobado.</p>}
    </Apilado>
  );
}
