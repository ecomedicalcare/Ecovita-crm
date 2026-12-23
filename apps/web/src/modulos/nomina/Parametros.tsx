import { useState, type ReactNode } from 'react';
import { escalaVigente, parametroVigente, type ParametroNomina, type ParametrosNomina } from '@ecovita/shared';
import { Alternar, Apilado, Boton, Celda, Icono, money, nf, Tabla } from '@/kit';
import { TITULO } from './clases';
import { GRUPOS, NOMBRES, dia, valorLegible } from './textos';
import { ModalEscala } from './parametros/ModalEscala';
import { ModalParametro } from './parametros/ModalParametro';
import { Insignia } from '@/components/ecognia/Insignias';

const hoy = () => new Date().toLocaleDateString('en-CA');
const COLS = 'minmax(14rem, 1.6fr) minmax(8rem, .8fr) minmax(7rem, .7fr) minmax(12rem, 1.4fr)';
const COLS_ISR = 'minmax(10rem, 1fr) minmax(10rem, 1fr) minmax(6rem, .6fr) minmax(8rem, .8fr) minmax(8rem, .8fr)';

/** Marca de verificación: documento oficial leído, o fuentes de prensa que coinciden (plan-nomina §2a). */
const Verif = ({ v }: { v: ParametroNomina['verificacion'] }) => (v === 'oficial'
  ? <Insignia tono="ok"><Icono n="badge-check" /> Oficial</Insignia>
  : <Insignia tono="aviso"><Icono n="circle-alert" /> Por confirmar</Insignia>);

/**
 * Pestaña «Parámetros» (nom-0): las reglas de ley vigentes hoy por grupo, con su fuente, y la escala del ISR. Desde nom-3,
 * quien aprueba la nómina agrega un valor nuevo con su vigencia y carga la escala oficial (D3, D7).
 */
export function Parametros({ d, categoria, aprobar = false }: { d: ParametrosNomina; categoria?: ReactNode; aprobar?: boolean }) {
  const f = hoy();
  const [modal, setModal] = useState<'parametro' | 'escala' | null>(null);
  const vigentes = [...new Set(d.parametros.map((p) => p.clave))].map((c) => parametroVigente(d.parametros, c, f)).filter((p): p is ParametroNomina => !!p);
  return (
    <Apilado>
      {categoria}
      {[...GRUPOS, otros(vigentes)].map(([k, titulo, claves], gi) => {
        const filas = claves.map((c) => vigentes.find((p) => p.clave === c)).filter((p): p is ParametroNomina => !!p);
        return filas.length ? (
          <section key={k} className="ck-card ck-lista" aria-label={titulo}>
            <div className="ck-lista__tools"><h2 className={`${TITULO} flex-1`}>{titulo}</h2>
              {aprobar && gi === 0 && <Boton tamano="sm" icono="plus" onClick={() => setModal('parametro')}>Nuevo valor</Boton>}</div>
            <Tabla etiqueta={titulo} cols={COLS} cabeceras={['Parámetro', { texto: 'Valor', num: true }, 'Desde', 'Fuente']} acciones={false}>
              {filas.map((p) => (
                <div key={p.clave} role="row" className="ck-fila">
                  <div className="ck-fila__main ck-fila__t" role="cell"><b>{NOMBRES[p.clave] ?? p.clave}</b>{p.nota && <small>{p.nota}</small>}</div>
                  <Celda etiqueta="Valor" num><b className="tabular-nums">{valorLegible(p, vigentes)}</b></Celda>
                  <Celda etiqueta="Desde"><span className="tabular-nums">{dia(p.vigenteDesde)}</span></Celda>
                  <Celda etiqueta="Fuente"><span className="flex flex-wrap items-center gap-2">{p.fuente} <Verif v={p.verificacion} /></span></Celda>
                </div>
              ))}
            </Tabla>
          </section>
        ) : null;
      })}
      <EscalaIsr d={d} cargar={aprobar ? () => setModal('escala') : undefined} />
      {aprobar && <ModalParametro abierto={modal === 'parametro'} vigentes={vigentes} onCerrar={() => setModal(null)} />}
      {aprobar && <ModalEscala abierto={modal === 'escala'} isr={d.isr} onCerrar={() => setModal(null)} />}
    </Apilado>
  );
}

/** Lo que la base tenga y no esté en ningún grupo sale en «Otros»: nunca se pierde un parámetro. */
function otros(vigentes: ParametroNomina[]): [string, string, string[]] {
  const en = new Set(GRUPOS.flatMap(([, , c]) => c));
  return ['otros', 'Otros', vigentes.map((p) => p.clave).filter((c) => !en.has(c))];
}

function EscalaIsr({ d, cargar }: { d: ParametrosNomina; cargar?: () => void }) {
  const anios = [...new Set(d.isr.map((t) => t.vigenteDesde.slice(0, 4)))];
  const [anio, setAnio] = useState(anios.find((a) => a === hoy().slice(0, 4)) ?? anios[0] ?? '');
  const escala = escalaVigente(d.isr, `${anio}-12-31`);
  if (!escala.length) return null;
  return (
    <section className="ck-card ck-lista" aria-label="Escala anual del ISR">
      <div className="ck-lista__tools">
        <h2 className={`${TITULO} flex-1`}>Escala anual del ISR de asalariados</h2>
        {anios.length > 1 && <Alternar etiqueta="Año de la escala" valor={anio} onCambiar={setAnio} opciones={anios.map((a) => ({ valor: a, etiqueta: a }))} />}
        {cargar && <Boton tamano="sm" icono="badge-check" onClick={cargar}>Cargar la oficial</Boton>}
      </div>
      <Tabla etiqueta="Tramos del ISR" cols={COLS_ISR} cabeceras={['Renta anual desde', 'Hasta', { texto: 'Tasa', num: true }, { texto: 'Monto fijo', num: true }, 'Verificación']} acciones={false}>
        {escala.map((t, i) => (
          <div key={t.desde} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b className="tabular-nums">{money(t.desde)}</b></div>
            <Celda etiqueta="Hasta"><span className="tabular-nums">{escala[i + 1] ? money(escala[i + 1]!.desde - 0.01) : 'En adelante'}</span></Celda>
            <Celda etiqueta="Tasa" num><span className="tabular-nums">{t.tasa ? `${nf(t.tasa, 0)} %` : 'Exento'}</span></Celda>
            <Celda etiqueta="Monto fijo" num><span className="tabular-nums">{t.fijo ? money(t.fijo) : 'Sin monto fijo'}</span></Celda>
            <Celda etiqueta="Verificación"><Verif v={t.verificacion} /></Celda>
          </div>
        ))}
      </Tabla>
    </section>
  );
}
