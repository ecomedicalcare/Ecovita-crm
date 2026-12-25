import type { ReactNode } from 'react';
import type { CitaRecepcion, CobroRecepcion, MananaRecepcion, RiesgoRecepcion, SalaRecepcion } from '@ecovita/shared';
import { Boton, BotonEnlace, corta, money, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { enlaceWa, textoCita } from '@/lib/whatsapp';
import { hora } from '../../historia/util';
import { oculto } from '../usePanel';
import { FilaMia, Filas, SinFilas, TarjetaMia } from '../piezas';
import type { Acciones } from './useAcciones';

/** Las cuatro tarjetas de citas de Recepción. Sin permiso para cambiar el estado, la fila se ve y el botón no. */
interface P { privado: boolean; acciones: Acciones; puede: { estado: boolean; ventas: boolean } }
const cuando = (c: CitaRecepcion) => (c.fecha.slice(11, 16) === '00:00' ? 'Sin hora' : hora(c.fecha));
const detalle = (c: CitaRecepcion, ...mas: (string | false | null)[]) => [...mas, c.estudio, c.medico].filter(Boolean).join(' · ') || 'Sin motivo escrito';
const espera = (m: number | null) => (m === null ? '' : m < 1 ? 'Acaba de llegar' : m < 60 ? `Espera ${m} min` : `Espera ${Math.floor(m / 60)} h ${m % 60} min`);
const quien = (c: CitaRecepcion, privado: boolean) => oculto(privado, c.nombre, 'nombre');
/** Lo que lee el lector de pantalla: en modo privado, la hora en vez del nombre. */
const de = (c: CitaRecepcion, privado: boolean) => (privado ? `la cita de las ${cuando(c)}` : c.nombre);
const Acciones2 = ({ children }: { children: ReactNode }) => <span className="flex flex-wrap items-center justify-end gap-2">{children}</span>;
const Grupo = ({ titulo, n, total, children }: { titulo: string; n: number; total: number; children: ReactNode }) => (
  <div className="grid gap-2">
    <h3 className="m-0 text-sm font-bold text-foreground">{titulo}{total > n && <small className="text-xs font-normal text-muted-foreground"> {nf(n)} de {nf(total)}</small>}</h3>
    {children}
  </div>
);

function Contacto({ c, privado, llamar }: { c: CitaRecepcion; privado: boolean; llamar?: boolean }) {
  if (privado) return null;
  if (!c.telefono) return <Insignia>Sin teléfono</Insignia>;
  return <>
    {llamar && <BotonEnlace variante="ghost" tamano="sm" icono="phone" href={`tel:${c.telefono.replace(/[^\d+]/g, '')}`} aria-label={`Llamar a ${c.nombre}, ${c.telefono}`}>Llamar</BotonEnlace>}
    <BotonEnlace variante="ghost" tamano="sm" icono="message-circle" href={enlaceWa(c.telefono, textoCita(c.nombre))} target="_blank" rel="noopener" aria-label={`Escribir por WhatsApp a ${c.nombre}`}>WhatsApp</BotonEnlace>
  </>;
}

export function Sala({ x, privado, acciones, puede }: P & { x: SalaRecepcion }) {
  const nada = !x.total_sala && !x.total_por_llegar;
  return (
    <TarjetaMia icono="users" titulo="Llegadas y sala de espera" total={x.total_sala + x.total_por_llegar} ver={{ a: '/agenda', texto: 'Abrir la agenda' }}
      nota={[`${nf(x.total_sala)} en la sala`, `${nf(x.total_por_llegar)} por llegar`, x.en_atencion ? `${nf(x.en_atencion)} en atención` : ''].filter(Boolean).join(' · ')}>
      {nada ? <SinFilas icono="circle-check">No queda nadie por llegar ni esperando.</SinFilas> : <div className="grid gap-6">
        {x.sala.length > 0 && <Grupo titulo="En la sala" n={x.sala.length} total={x.total_sala}><Filas>{x.sala.map((c) => (
          <FilaMia key={c.id} cuando={cuando(c)} titulo={quien(c, privado)} detalle={detalle(c)} a={`/agenda?cita=${c.id}`} estado={<Insignia tono={(c.minutos ?? 0) >= 30 ? 'aviso' : 'info'}>{espera(c.minutos) || 'En la sala'}</Insignia>} />
        ))}</Filas></Grupo>}
        {x.por_llegar.length > 0 && <Grupo titulo="Por llegar" n={x.por_llegar.length} total={x.total_por_llegar}><Filas conBotones>{x.por_llegar.map((c) => (
          <FilaMia key={c.id} cuando={cuando(c)} titulo={quien(c, privado)} detalle={detalle(c)} a={`/agenda?cita=${c.id}`} estado={<>{c.tarde && <Insignia tono="aviso">Atrasada</Insignia>}{c.estado === 'pendiente' ? <Insignia>Sin confirmar</Insignia> : <Insignia tono="ok">Confirmada</Insignia>}</>}
            accion={puede.estado && <Boton variante="soft" tamano="sm" icono="user-check" ocupado={acciones.ocupada === `llego${c.id}`} disabled={!!acciones.ocupada} aria-label={`Marcar que llegó ${de(c, privado)}`} onClick={() => void acciones.llego(c)}>Llegó</Boton>} />
        ))}</Filas></Grupo>}
      </div>}
    </TarjetaMia>
  );
}

export function PorCobrar({ x, privado, puede }: P & { x: { total: number; monto: number; filas: CobroRecepcion[] } }) {
  return (
    <TarjetaMia icono="banknote" titulo="Por cobrar antes de atender" total={x.total} nota={x.total ? `${oculto(privado, money(x.monto))} de las citas de hoy` : 'Citas de hoy con costo y sin pagar'} ver={x.total > x.filas.length ? { a: '/agenda', texto: 'Ver en la agenda' } : undefined}>
      {x.filas.length ? <Filas conBotones>{x.filas.map((c) => {
        const enVentas = !!c.factura && puede.ventas, soloVentas = !!c.factura?.en_ventas && !puede.ventas, a = enVentas ? `/ventas/${c.factura!.id}` : `/agenda?cita=${c.id}`;
        return <FilaMia key={c.id} cuando={cuando(c)} titulo={quien(c, privado)} detalle={detalle(c, c.factura && `Factura ${c.factura.numero}${soloVentas ? ', se cobra en Ventas' : ''}`)}
          estado={<><b className="text-sm tabular-nums">{oculto(privado, money(c.monto))}</b>{c.estado === 'sala' && <Insignia tono="info">En la sala</Insignia>}{c.estado === 'atencion' && <Insignia tono="aviso">En atención</Insignia>}</>}
          accion={(enVentas || (puede.estado && !soloVentas)) && <BotonEnlace variante="soft" tamano="sm" icono="banknote" href={a} aria-label={`Cobrar a ${de(c, privado)}`}>{enVentas ? 'Ver factura' : 'Cobrar'}</BotonEnlace>} />;
      })}</Filas> : <SinFilas icono="circle-check">No hay cobros pendientes de hoy.</SinFilas>}
    </TarjetaMia>
  );
}

export function Confirmar({ x, privado, acciones, puede }: P & { x: MananaRecepcion }) {
  return (
    <TarjetaMia icono="calendar-check" titulo="Confirmar las citas de mañana" total={x.total} ver={{ a: `/agenda?dia=${x.dia}`, texto: 'Ver el día' }}
      nota={[corta(x.dia), x.citas ? `${nf(x.citas - x.total)} de ${nf(x.citas)} confirmadas` : 'sin citas', x.nota].filter(Boolean).join(' · ')}>
      {x.filas.length ? <Filas conBotones>{x.filas.map((c) => (
        <FilaMia key={c.id} cuando={cuando(c)} titulo={quien(c, privado)} detalle={detalle(c)} a={`/agenda?cita=${c.id}`}
          accion={<Acciones2><Contacto c={c} privado={privado} />{puede.estado && <Boton variante="soft" tamano="sm" icono="check" ocupado={acciones.ocupada === `confirmar${c.id}`} disabled={!!acciones.ocupada} aria-label={`Confirmar ${de(c, privado)}`} onClick={() => void acciones.confirmar(c)}>Confirmar</Boton>}</Acciones2>} />
      ))}</Filas> : <SinFilas icono="calendar-check">{x.citas ? 'Todas las citas de mañana están confirmadas.' : 'No hay citas para mañana.'}</SinFilas>}
    </TarjetaMia>
  );
}

export function Riesgo({ x, privado }: { x: { total: number; filas: RiesgoRecepcion[] }; privado: boolean }) {
  return (
    <TarjetaMia icono="triangle-alert" titulo="Riesgo de no venir" total={x.total} nota="Citas de mañana que conviene llamar primero">
      {x.filas.length ? <Filas conBotones>{x.filas.map((c) => (
        <FilaMia key={c.id} cuando={cuando(c)} titulo={quien(c, privado)} detalle={detalle(c, c.motivo)} a={`/agenda?cita=${c.id}`} estado={<Insignia tono={c.nivel === 'alto' ? 'peligro' : 'aviso'}>{c.nivel === 'alto' ? 'Riesgo alto' : 'Riesgo medio'}</Insignia>}
          accion={<Acciones2><Contacto c={c} privado={privado} llamar /></Acciones2>} />
      ))}</Filas> : <SinFilas icono="circle-check">Ninguna cita de mañana tiene señales de falta.</SinFilas>}
    </TarjetaMia>
  );
}
