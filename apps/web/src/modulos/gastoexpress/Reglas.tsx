import { useState } from 'react';
import type { GxConcepto } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, confirmar, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Reglas de clasificación (las del CRM): «si el proveedor o el texto dice X → concepto Y». La palabra más larga gana y las
 * reglas van antes que el diccionario incorporado y que la IA. Cambiarlas pide «Cambiar las reglas».
 */
export function Reglas({ conceptos, puede }: { conceptos: GxConcepto[]; puede: boolean }) {
  const { datos, recargar } = useConsulta('/api/gasto-express/reglas', api.reglas);
  const [pal, setPal] = useState(''), [cid, setCid] = useState(0), [oc, setOc] = useState(false);
  const agregar = async () => {
    if (pal.trim().length < 3 || !cid) { toast('warn', 'Escribe una palabra de 3 letras o más y elige el concepto.'); return; }
    setOc(true);
    try { toast('ok', (await api.reglaGuardar(pal, cid)).mensaje); setPal(''); setCid(0); await recargar(); } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); }
  };
  const borrar = async (id: number, p: string) => {
    if (!(await confirmar({ title: `¿Borrar la regla «${p}»?`, text: 'Los gastos ya guardados no cambian.', icon: 'warning', confirmButtonText: 'Sí, borrar' })).isConfirmed) return;
    try { toast('ok', (await api.reglaBorrar(id)).mensaje); await recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <section className="ck-card gx-card gx-card--ancha" aria-labelledby="gx-reglas-t">
      <h2 className="gx-h2" id="gx-reglas-t"><Icono n="wand-sparkles" /> Reglas de clasificación</h2>
      <p className="ck-hint">Si el proveedor o la nota dice la palabra, se sugiere ese concepto. Lo que ya clasificaste antes con el mismo RNC o proveedor va primero.</p>
      {puede && <form className="gx-regla-form" onSubmit={(e) => { e.preventDefault(); void agregar(); }}>
        <input className="ck-input" maxLength={80} placeholder="Palabra (ej. texaco, uber, claro)" aria-label="Palabra" value={pal} onChange={(e) => setPal(e.target.value)} />
        <select className="ck-select" aria-label="Concepto" value={cid} onChange={(e) => setCid(Number(e.target.value))}><option value={0}>Concepto…</option>{conceptos.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
        <Boton variante="primary" icono="plus" ocupado={oc} onClick={() => void agregar()}>Agregar</Boton>
      </form>}
      {!datos ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>
        : !datos.reglas.length ? <p className="ck-hint gx-vacio">Todavía no hay reglas. Con el uso, el historial aprende solo; las reglas sirven para lo nuevo.</p>
          : <ul className="gx-reglas">{datos.reglas.map((x) => <li key={x.id}><span className="ck-code">{x.palabra}</span><Icono n="arrow-right" /><b>{x.concepto || '(concepto borrado)'}</b>
            {puede && <BotonIcono icono="trash-2" etiqueta={`Borrar la regla ${x.palabra}`} tono="danger" onClick={() => void borrar(x.id, x.palabra)} />}</li>)}</ul>}
    </section>
  );
}
