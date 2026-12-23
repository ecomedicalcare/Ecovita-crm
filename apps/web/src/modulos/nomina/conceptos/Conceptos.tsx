import { useState } from 'react';
import { BASES_LEGALES, nombreDe, type ConceptoNomina } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, CeldaAcciones, Icono, Tabla, Vacio } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_CONCEPTOS, conceptos } from '../api';
import { TITULO } from '../clases';
import { ModalConcepto } from './ModalConcepto';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * Conceptos de nómina (nom-2, §3.1), dentro de Parámetros: ingresos y descuentos con lo que dice la ley de cada uno
 * (cotiza a la TSS, paga ISR, entra en la regalía; en qué numeral del art. 201 cabe el descuento). Los del sistema solo
 * cambian su cuenta contable.
 */
const COLS = 'minmax(13rem, 1.6fr) minmax(7rem, .7fr) minmax(12rem, 1.4fr) minmax(10rem, 1.2fr)';
const Si = ({ v, t }: { v: boolean; t: string }) => (v ? <Insignia tono="ok">{t}</Insignia> : null);

export function Conceptos({ editar }: { editar: boolean }) {
  const { datos: l, error } = useConsulta(CLAVE_CONCEPTOS, conceptos);
  const [form, setForm] = useState<ConceptoNomina | 'nuevo' | null>(null);
  return (
    <section className="ck-card ck-lista" aria-label="Conceptos de nómina">
      <div className="ck-lista__tools"><h2 className={TITULO}><Icono n="list-checks" /> Conceptos de nómina</h2><span className="flex-1" />
        {editar && <Boton icono="plus" onClick={() => setForm('nuevo')}>Nuevo concepto</Boton>}</div>
      {error && !l ? <Vacio error icono="wifi-off" titulo="No se pudieron cargar los conceptos" detalle={String(error)} />
        : !l ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : <Tabla etiqueta="Conceptos de nómina" cols={editar ? `${COLS} 5.5rem` : COLS} cabeceras={['Concepto', 'Tipo', 'Reglas de ley', 'Cuenta contable']} acciones={editar}>
          {l.map((c) => (
            <div key={c.id} role="row" className="ck-fila">
              <div className="ck-fila__main ck-fila__t" role="cell"><b>{c.nombre}</b>
                <small>{c.sistema ? 'Del sistema' : 'Propio'}{!c.manual && ' · lo calcula la nómina'}{!c.activo && ' · desactivado'}</small></div>
              <Celda etiqueta="Tipo">{c.tipo === 'ingreso' ? 'Ingreso' : 'Descuento'}</Celda>
              <Celda etiqueta="Reglas de ley">{c.tipo === 'ingreso'
                ? <span className="flex flex-wrap gap-2"><Si v={c.cotiza_tss} t="TSS" /><Si v={c.grava_isr} t="ISR" /><Si v={c.regalia} t="Regalía" />
                  {!c.cotiza_tss && !c.grava_isr && !c.regalia && <span className="text-muted-foreground">Exento</span>}</span>
                : <span>{nombreDe(BASES_LEGALES, c.base_legal ?? '')}</span>}</Celda>
              <Celda etiqueta="Cuenta contable">{c.cuenta ?? <span className="text-muted-foreground">Sin cuenta</span>}</Celda>
              {editar && <CeldaAcciones><BotonIcono icono="pencil" etiqueta={`Editar ${c.nombre}`} onClick={() => setForm(c)} /></CeldaAcciones>}
            </div>))}
        </Tabla>}
      {editar && <ModalConcepto c={form} onCerrar={() => setForm(null)} />}
    </section>
  );
}
