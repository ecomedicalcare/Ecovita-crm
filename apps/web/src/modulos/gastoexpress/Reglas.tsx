import { useState } from 'react';
import type { GxConcepto } from '@ecovita/shared';
import { Boton, BotonIcono, Campo, Cargando, Codigo, Icono, Seleccion, Tarjeta, confirmar, toast } from '@/kit';
import { NOTA, TITULO } from '../tesoreria/clases';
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
    <Tarjeta aria-labelledby="gx-reglas-t" apilada clase="min-w-0 md:col-span-2">
      <h2 className={TITULO} id="gx-reglas-t"><Icono n="wand-sparkles" /> Reglas de clasificación</h2>
      <p className={NOTA}>Si el proveedor o la nota dice la palabra, se sugiere ese concepto. Lo que ya clasificaste antes con el mismo RNC o proveedor va primero.</p>
      {puede && <form className="grid grid-cols-1 items-end gap-2 sm:grid-cols-gx-regla" onSubmit={(e) => { e.preventDefault(); void agregar(); }}>
        <Campo etiqueta="Palabra" maxLength={80} placeholder="Ej. texaco, uber, claro" value={pal} onChange={(e) => setPal(e.target.value)} />
        <Seleccion etiqueta="Concepto" valor={cid ? String(cid) : ''} placeholder="Elige el concepto…" onCambiar={(v) => setCid(Number(v))} opciones={conceptos.map((c) => ({ valor: String(c.id), etiqueta: c.nombre }))} />
        <Boton variante="primary" icono="plus" ocupado={oc} onClick={() => void agregar()}>Agregar</Boton>
      </form>}
      {!datos ? <Cargando n={2} />
        : !datos.reglas.length ? <p className={NOTA}>Todavía no hay reglas. Con el uso, el historial aprende solo; las reglas sirven para lo nuevo.</p>
          : <ul className="m-0 grid list-none grid-cols-gx-reglas gap-2 p-0">{datos.reglas.map((x) => <li key={x.id} className="flex min-w-0 items-center gap-2 rounded-lg border border-border py-1 pr-1 pl-2">
            <Codigo>{x.palabra}</Codigo><Icono n="arrow-right" className="flex-none text-muted-foreground" /><b className="min-w-0 flex-1 truncate text-sm">{x.concepto || '(concepto borrado)'}</b>
            {puede && <BotonIcono icono="trash-2" etiqueta={`Borrar la regla ${x.palabra}`} tono="danger" onClick={() => void borrar(x.id, x.palabra)} />}</li>)}</ul>}
    </Tarjeta>
  );
}
