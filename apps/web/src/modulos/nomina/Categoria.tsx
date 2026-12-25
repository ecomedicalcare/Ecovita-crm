import { useState } from 'react';
import { NOMBRE_CATEGORIA, type SugerenciaCategoria } from '@ecovita/shared';
import { Boton, Icono, confirmar, money, nf, toast } from '@/kit';
import { confirmarCategoria } from './api';
import { APOYO, BLOQUE, TITULO } from './clases';
import { dia } from './textos';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * Tamaño de la empresa que se ajusta solo (plan-nomina §2b; Carlos, 9-dic-2026): la categoría vigente, la que sugieren
 * los trabajadores activos y las ventas brutas de 12 meses (predomina la superior) y, si cambia, el botón para que quien
 * aprueba la nómina la confirme. Así el salario mínimo que se vigila sube solo cuando la empresa crece.
 */
export function Categoria({ c }: { c: SugerenciaCategoria | undefined }) {
  const [ocupado, setOcupado] = useState(false);
  if (!c) return null;
  const nombre = (k: SugerenciaCategoria['vigente']) => (k ? NOMBRE_CATEGORIA[k] : 'Sin confirmar');
  const confirmarla = async () => {
    if (!c.sugerida) return;
    const ok = await confirmar({ title: `¿Confirmar ${NOMBRE_CATEGORIA[c.sugerida].toLowerCase()}?`, icon: 'question', confirmButtonText: 'Confirmar tamaño',
      text: 'Desde hoy la nómina vigila el salario mínimo de esa categoría. Queda en el historial con tu nombre.' });
    if (!ok.isConfirmed) return;
    setOcupado(true);
    try { toast('ok', (await confirmarCategoria()).mensaje); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <section className={BLOQUE} aria-label="Tamaño de la empresa">
      <h2 className={TITULO}><Icono n="building-2" /> Tamaño de la empresa</h2>
      <p className="m-0">
        Vigente: <b>{nombre(c.vigente)}</b>. Con {nf(c.trabajadores, 0)} {c.trabajadores === 1 ? 'trabajador' : 'trabajadores'} y {money(c.ventas)} en
        ventas del {dia(c.desde)} al {dia(c.hasta)}, corresponde: <b>{nombre(c.sugerida)}</b>.
      </p>
      {c.cambia ? (
        <div className="flex flex-wrap items-center gap-2">
          <Insignia tono="aviso"><Icono n="circle-alert" /> La categoría cambió</Insignia>
          {c.puedeConfirmar ? <Boton variante="primary" tamano="sm" icono="badge-check" ocupado={ocupado} onClick={() => void confirmarla()}>Confirmar {nombre(c.sugerida).toLowerCase()}</Boton>
            : <span className={APOYO}>La confirma quien aprueba la nómina.</span>}
        </div>
      ) : <p className={APOYO}>Cuenta a los empleados activos con contrato (también los socios con salario) y las ventas sin ITBIS menos las notas de
        crédito. Si las dos cifras dan tamaños distintos, se toma el mayor (Ley 187-17).</p>}
    </section>
  );
}
