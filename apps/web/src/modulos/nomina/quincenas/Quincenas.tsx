import { useState } from 'react';
import { NOMBRE_ESTADO_PERIODO, nombreQuincena, titulo, type EstadoPeriodo } from '@ecovita/shared';
import { AccionesCabecera, Boton, BotonIcono, Celda, CeldaAcciones, Icono, Lista, money, nf, Tabla, Vacio, BarraHerramientas, CeldaTitulo } from '@/kit';
import { useConsulta, useVista } from '@/lib/consulta';
import { confirmarRecalculo } from './confirmarRecalculo';
import { CLAVE_QUINCENAS, calcularEspecial, calcularQuincena, quincenas } from '../api';
import { hacer } from '../novedades/comun';
import { DetalleQuincena } from './DetalleQuincena';
import { ModalBonificacion } from './ModalBonificacion';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';

/**
 * Pestaña Quincenas (nom-3, aprobada por Carlos el 13-dic-2026): la lista de quincenas con sus totales y la que toca
 * calcular. Quien prepara la nómina calcula; otra persona aprueba. Al abrir una se ve su detalle con los recibos.
 * nom-7 (D2): la regalía y la bonificación son corridas aparte en la misma lista, con su botón y el aviso del plazo.
 */
const COLS = 'minmax(13rem, 1.6fr) minmax(7rem, .7fr) minmax(6rem, .6fr) minmax(8rem, .9fr) minmax(8rem, .9fr) minmax(8rem, .9fr) minmax(8rem, .9fr) 5.5rem';
const TONO: Record<EstadoPeriodo, Tono> = { calculada: 'aviso', aprobada: 'ok', pagada: 'info' };
export const EstadoPeriodoTag = ({ e }: { e: EstadoPeriodo }) => <Insignia tono={TONO[e]}>{NOMBRE_ESTADO_PERIODO[e]}</Insignia>;

export function Quincenas({ editar, aprobar }: { editar: boolean; aprobar: boolean }) {
  const [v, setV] = useVista('nomina-quincenas', { abierta: 0 });
  const { datos: l, error } = useConsulta(CLAVE_QUINCENAS, quincenas);
  const [bonif, setBonif] = useState(false);
  const abrir = (abierta: number) => setV({ abierta });
  if (v.abierta) return <DetalleQuincena id={v.abierta} editar={editar} aprobar={aprobar} volver={() => abrir(0)} />;
  const abiertaYa = l?.filas.find((f) => f.quincena === l.siguiente);
  const ya = (tipo: 'regalia' | 'bonificacion', anio: number) => l?.filas.find((f) => f.tipo === tipo && f.anio === anio);
  // Si la corrida del año ya existe, el botón la abre; si no, la calcula (la bonificación pide antes la utilidad)
  const regalia = () => { if (!l) return; const r = ya('regalia', l.especiales.regalia);
    if (r) abrir(r.id); else void hacer(async () => { const x = await calcularEspecial({ tipo: 'regalia', anio: l.especiales.regalia }); if (x.id) abrir(x.id); return x; }); };
  const bonificacion = () => { if (!l) return; const b = ya('bonificacion', l.especiales.bonificacion); if (b) abrir(b.id); else setBonif(true); };
  // Quien no prepara la nómina solo abre las corridas que ya existen
  const verR = !!l && (editar || !!ya('regalia', l.especiales.regalia)), verB = !!l && (editar || !!ya('bonificacion', l.especiales.bonificacion));
  const itemR = l && verR ? [{ ico: 'gift', txt: `Regalía ${l.especiales.regalia}`, fn: regalia }] : [];
  const itemB = l && verB ? [{ ico: 'trophy', txt: `Bonificación ${l.especiales.bonificacion}`, fn: bonificacion }] : [];
  const accion = l && (editar || verR || verB) ? (
    <AccionesCabecera celular={[...itemR, ...itemB]} mas={itemB}>
      {verR && <Boton icono="gift" onClick={regalia}>Regalía {l.especiales.regalia}</Boton>}
      {editar && <Boton variante="primary" icono="calculator" onClick={async () => { if (abiertaYa && !(await confirmarRecalculo(abiertaYa.nombre))) return;
        void hacer(async () => { const r = await calcularQuincena(l.siguiente); if (r.id) abrir(r.id); return r; }); }}>
        {abiertaYa ? 'Recalcular' : 'Calcular'}
      </Boton>}
    </AccionesCabecera>) : null;
  return (
    <Lista>
      <BarraHerramientas clase="items-center">
        <p className="m-0 min-w-0 flex-1 text-sm text-muted-foreground">{l && <><b className="text-foreground">Sigue: {nombreQuincena(l.siguiente)}.</b> </>}
          Cada quincena se calcula, la aprueba otra persona y queda congelada. Para corregirla antes del pago, se reabre con una nota.</p>
        {accion}
      </BarraHerramientas>
      {l && (l.liquidaciones.length > 0 || l.especiales.aviso) && <ul className="m-0 flex list-none flex-col gap-2 p-4" aria-label="Avisos de las quincenas">
        {l.liquidaciones.map((t) => <li key={t}><Aviso tono="aviso" icono="door-open">{t}</Aviso></li>)}
        {l.especiales.aviso && <li><Aviso tono="aviso">{l.especiales.aviso}</Aviso></li>}
      </ul>}
      {error && !l ? <Vacio error icono="wifi-off" titulo="No se pudieron cargar las quincenas" detalle={String(error)} />
        : !l ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : !l.filas.length ? <Vacio icono="calculator" titulo="Aún no hay quincenas calculadas"
            detalle="El cálculo toma a cada empleado activo con su salario, las novedades aprobadas y las cuotas de sus préstamos." />
        : <Tabla etiqueta="Quincenas" cols={COLS} cabeceras={['Quincena', 'Estado', { texto: 'Empleados', num: true }, { texto: 'Bruto', num: true },
            { texto: 'Descuentos', num: true }, { texto: 'Neto', num: true }, { texto: 'Costo clínica', num: true }]}>
          {l.filas.map((p) => (
            <div key={p.id} role="row" className="ck-fila">
              <CeldaTitulo><button type="button" className="ck-link text-left font-semibold" onClick={() => abrir(p.id)}>{titulo(p.nombre)}</button>
                <small>{p.aprobadoPor ? `Aprobó ${p.aprobadoPor}` : p.calculadoPor ? `Calculó ${p.calculadoPor}` : ''}{p.bloqueos ? ` · ${nf(p.bloqueos)} aviso(s) por resolver` : ''}</small></CeldaTitulo>
              <Celda etiqueta="Estado"><EstadoPeriodoTag e={p.estado} /></Celda>
              <Celda etiqueta="Empleados" num><span>{nf(p.empleados)}</span></Celda>
              <Celda etiqueta="Bruto" num><span>{money(p.bruto)}</span></Celda>
              <Celda etiqueta="Descuentos" num><span>{money(p.descuentos)}</span></Celda>
              <Celda etiqueta="Neto" num><b>{money(p.neto)}</b></Celda>
              <Celda etiqueta="Costo clínica" num><span>{money(p.costo)}</span></Celda>
              <CeldaAcciones><BotonIcono icono="panel-right" etiqueta={`Abrir la ${p.nombre}`} onClick={() => abrir(p.id)} /></CeldaAcciones>
            </div>))}
        </Tabla>}
      {l && <ModalBonificacion anio={l.especiales.bonificacion} abierto={bonif} onCerrar={() => setBonif(false)} onListo={(id) => { setBonif(false); abrir(id); }} />}
    </Lista>
  );
}
