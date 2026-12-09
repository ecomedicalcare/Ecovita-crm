import { useState } from 'react';
import { NOMBRE_CATEGORIA, escalaVigente, parametroVigente, type ParametroNomina, type ParametrosNomina } from '@ecovita/shared';
import { Alternar, Celda, Filas, Icono, Vacio, money, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_PARAMETROS, parametros } from './api';
import { APOYO, BLOQUE, TITULO } from './clases';
import { GRUPOS, NOMBRES, dia, valorLegible } from './textos';

const hoy = () => new Date().toLocaleDateString('en-CA');
const COLS = 'minmax(14rem, 1.6fr) minmax(8rem, .8fr) minmax(7rem, .7fr) minmax(12rem, 1.4fr)';

/** Marca de verificación: documento oficial leído, o fuentes de prensa que coinciden (plan-nomina §2a). */
const Verif = ({ v }: { v: ParametroNomina['verificacion'] }) => (v === 'oficial'
  ? <span className="ck-tag ck-tag--ok"><Icono n="badge-check" /> Oficial</span>
  : <span className="ck-tag ck-tag--warn"><Icono n="circle-alert" /> Por confirmar</span>);

/**
 * /nomina (nom-0): los parámetros legales con su vigencia y fuente, la escala del ISR y la categoría de la empresa.
 * Empleados, nóminas, honorarios y ponche llegan en las fases siguientes (plan-nomina §7).
 */
export default function PaginaNomina() {
  const { datos: d, error } = useConsulta(CLAVE_PARAMETROS, parametros);
  return (
    <div className="ck-page">
      <header className="ck-header">
        <div>
          <h1 className="ck-title"><span className="ck-title__ico"><Icono n="banknote" /></span> Nómina</h1>
          <p className="ck-sub">Las reglas de ley con que se calcula la nómina: cada valor con su fuente y desde cuándo rige.</p>
        </div>
      </header>
      {error && !d ? <Vacio error icono="wifi-off" titulo={error} />
        : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
          : <Contenido d={d} />}
    </div>
  );
}

function Contenido({ d }: { d: ParametrosNomina }) {
  const f = hoy();
  const vigentes = [...new Set(d.parametros.map((p) => p.clave))].map((c) => parametroVigente(d.parametros, c, f)).filter((p): p is ParametroNomina => !!p);
  return (
    <section className="ck-apilado">
      <Categoria d={d} />
      {GRUPOS.map(([k, titulo, claves]) => {
        const filas = claves.map((c) => vigentes.find((p) => p.clave === c)).filter((p): p is ParametroNomina => !!p);
        return filas.length ? (
          <section key={k} className="ck-card ck-lista" aria-label={titulo}>
            <div className="ck-lista__tools"><h2 className={TITULO}>{titulo}</h2></div>
            <Filas etiqueta={titulo} cols={COLS} cabeceras={['Parámetro', 'Valor', 'Desde', 'Fuente']} acciones={false}>
              {filas.map((p) => (
                <div key={p.clave} role="row" className="ck-fila">
                  <div className="ck-fila__main ck-fila__t" role="cell"><b>{NOMBRES[p.clave] ?? p.clave}</b>{p.nota && <small>{p.nota}</small>}</div>
                  <Celda etiqueta="Valor"><b className="tabular-nums">{valorLegible(p)}</b></Celda>
                  <Celda etiqueta="Desde"><span className="tabular-nums">{dia(p.vigenteDesde)}</span></Celda>
                  <Celda etiqueta="Fuente"><span className="flex flex-wrap items-center gap-2">{p.fuente} <Verif v={p.verificacion} /></span></Celda>
                </div>
              ))}
            </Filas>
          </section>
        ) : null;
      })}
      <EscalaIsr d={d} />
    </section>
  );
}

function Categoria({ d }: { d: ParametrosNomina }) {
  const c = d.categoria;
  return (
    <section className={`ck-card ${BLOQUE}`} aria-label="Tamaño de la empresa">
      <h2 className={TITULO}>Tamaño de la empresa</h2>
      {c ? <p className="m-0">{NOMBRE_CATEGORIA[c.categoria]} desde el {dia(c.vigenteDesde)}: {nf(c.trabajadores, 0)} trabajadores y {money(c.ventasAnuales)} en ventas del año.</p>
        : <p className={APOYO}>Ecognia la calculará con los empleados de la nómina y las ventas de los últimos 12 meses; si las dos
          cifras dan tamaños distintos, se toma el mayor. Quien aprueba la nómina la confirma.</p>}
    </section>
  );
}

function EscalaIsr({ d }: { d: ParametrosNomina }) {
  const anios = [...new Set(d.isr.map((t) => t.vigenteDesde.slice(0, 4)))];
  const [anio, setAnio] = useState(anios.find((a) => a === hoy().slice(0, 4)) ?? anios[0] ?? '');
  const escala = escalaVigente(d.isr, `${anio}-12-31`);
  if (!escala.length) return null;
  return (
    <section className="ck-card ck-lista" aria-label="Escala anual del ISR">
      <div className="ck-lista__tools">
        <h2 className={TITULO}>Escala anual del ISR de asalariados</h2>
        {anios.length > 1 && <Alternar etiqueta="Año de la escala" valor={anio} onCambiar={setAnio} opciones={anios.map((a) => ({ valor: a, etiqueta: a }))} />}
      </div>
      <Filas etiqueta="Tramos del ISR" cols="minmax(10rem, 1fr) minmax(6rem, .6fr) minmax(8rem, .8fr) minmax(8rem, .8fr)" cabeceras={['Renta anual desde', 'Tasa', 'Monto fijo', 'Fuente']} acciones={false}>
        {escala.map((t) => (
          <div key={t.desde} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b className="tabular-nums">{money(t.desde)}</b></div>
            <Celda etiqueta="Tasa"><span className="tabular-nums">{t.tasa ? `${nf(t.tasa, 0)} %` : 'Exento'}</span></Celda>
            <Celda etiqueta="Monto fijo"><span className="tabular-nums">{money(t.fijo)}</span></Celda>
            <Celda etiqueta="Fuente"><Verif v={t.verificacion} /></Celda>
          </div>
        ))}
      </Filas>
    </section>
  );
}
