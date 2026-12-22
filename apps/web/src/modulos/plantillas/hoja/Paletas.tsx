import { useState } from 'react';
import { PIEZAS_SISTEMA, tieneEstilo, type EstiloPieza, type EstilosPiezas, type PiezaSistema } from '@ecovita/shared';
import { Boton, confirmar, toast } from '@/kit';
import { Seleccion } from '@/components/ecognia/Campos';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_PALETAS, borrarPaleta, guardarPaleta, leerPaletas } from './api';

/**
 * pl-pacs3 (plan `docs/plan-pacs-completo.md` §B; Carlos, 22-dic-2026: paletas «para todo el centro»): guardar el estilo
 * de la pieza con nombre y aplicarlo en cualquier hoja, copiar el estilo de otra pieza de esta hoja y volver todas las
 * piezas al estilo de siempre. Aplicar reemplaza el estilo de la pieza elegida; se ve al instante en la vista previa.
 */
type Props = {
  pieza: PiezaSistema; piezas: PiezaSistema[]; estilos: EstilosPiezas | undefined;
  onEstilo: (e: EstiloPieza | undefined) => void; onTodos: () => void;
};
const VACIO = '';

export function Paletas({ pieza, piezas, estilos, onEstilo, onTodos }: Props) {
  const lista = useConsulta(CLAVE_PALETAS, leerPaletas, { mantener: true });
  const paletas = lista.datos?.rows ?? [];
  const [elegida, setElegida] = useState(VACIO);
  const [desde, setDesde] = useState(VACIO);
  const [ocupado, setOcupado] = useState(false);
  const propio = estilos?.[pieza], pal = paletas.find((p) => String(p.id) === elegida);
  const otras = piezas.filter((p) => p !== pieza && tieneEstilo(estilos?.[p]));
  const conEstilo = piezas.filter((p) => tieneEstilo(estilos?.[p])).length;
  /** El origen elegido solo vale si sigue en la lista (otra pieza con estilo); si no, el botón se apaga. */
  const fuente = otras.includes(desde as PiezaSistema) ? (desde as PiezaSistema) : undefined;
  const hacer = async (fn: () => Promise<void>) => {
    if (ocupado) return;
    setOcupado(true);
    try { await fn(); } catch (e) { toast('error', (e as Error).message || 'No se pudo completar.'); } finally { setOcupado(false); }
  };

  const guardar = () => hacer(async () => {
    const r = await confirmar({ title: 'Guardar como paleta', text: `Guarda el estilo de «${PIEZAS_SISTEMA[pieza]}» con un nombre para usarlo en cualquier hoja. Con un nombre que ya existe, la paleta se reemplaza.`,
      input: 'text', inputLabel: 'Nombre de la paleta', inputValue: pal?.nombre ?? '', inputAttributes: { maxlength: '60', autocomplete: 'off' },
      inputValidator: (v) => (v.trim().length < 2 ? 'Escriba un nombre de al menos 2 letras.' : undefined),
      showCancelButton: true, confirmButtonText: 'Guardar paleta', cancelButtonText: 'Cancelar' });
    if (!r.isConfirmed || typeof r.value !== 'string') return;
    const g = await guardarPaleta({ nombre: r.value.trim(), estilo: propio! });
    setElegida(String(g.paleta.id)); toast('ok', g.msg);
  });
  const borrar = () => hacer(async () => {
    if (!pal) return;
    const r = await confirmar({ title: `¿Borrar la paleta «${pal.nombre}»?`, text: 'Deja de aparecer en todas las hojas. Las piezas que ya la usan no cambian.',
      icon: 'warning', showCancelButton: true, confirmButtonText: 'Borrar paleta', confirmButtonColor: 'danger', cancelButtonText: 'Cancelar' });
    if (!r.isConfirmed) return;
    toast('ok', (await borrarPaleta(pal.id)).msg); setElegida(VACIO);
  });
  const todos = () => hacer(async () => {
    const r = await confirmar({ title: '¿Quitar el estilo de todas las piezas?', text: `${conEstilo === 1 ? 'La pieza con estilo vuelve' : `Las ${conEstilo} piezas con estilo vuelven`} a verse como siempre. El orden y los bloques del diseño no cambian. Hasta guardar, puede deshacerlo con «Diseño de siempre» o recargando.`,
      icon: 'warning', showCancelButton: true, confirmButtonText: 'Quitar todos los estilos', cancelButtonText: 'Cancelar' });
    if (r.isConfirmed) onTodos();
  });

  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
      <legend className="mb-2 p-0 text-sm font-semibold">Paletas y copiar</legend>
      <div className="flex min-w-0 flex-col gap-2">
        <Seleccion etiqueta="Paleta guardada" valor={elegida} onCambiar={setElegida} deshabilitada={!paletas.length}
          placeholder={paletas.length ? 'Elija una paleta' : 'Todavía no hay paletas'} opciones={paletas.map((p) => ({ valor: String(p.id), etiqueta: p.nombre }))} />
        <div className="flex min-w-0 flex-wrap gap-2">
          <Boton variante="soft" icono="palette" disabled={!pal || ocupado} onClick={() => { onEstilo(pal!.estilo); toast('ok', `Paleta «${pal!.nombre}» aplicada a «${PIEZAS_SISTEMA[pieza]}».`); }}>Aplicar a esta pieza</Boton>
          <Boton variante="ghost" icono="save" disabled={!propio || ocupado} onClick={() => void guardar()}>Guardar como paleta</Boton>
          <Boton variante="danger-ghost" icono="trash-2" disabled={!pal || ocupado} onClick={() => void borrar()}>Borrar paleta</Boton>
        </div>
      </div>
      {otras.length > 0 && (
        <div className="flex min-w-0 flex-col gap-2">
          <Seleccion etiqueta="Copiar el estilo de otra pieza" valor={fuente ?? VACIO} onCambiar={setDesde} placeholder="Elija la pieza"
            opciones={otras.map((p) => ({ valor: p, etiqueta: PIEZAS_SISTEMA[p] }))} />
          <div><Boton variante="soft" icono="copy" disabled={!fuente} onClick={() => { if (!fuente) return; onEstilo(estilos?.[fuente]); setDesde(VACIO); toast('ok', `Estilo de «${PIEZAS_SISTEMA[fuente]}» copiado.`); }}>Copiar estilo</Boton></div>
        </div>
      )}
      {conEstilo > 0 && <div><Boton variante="ghost" icono="rotate-ccw" disabled={ocupado} onClick={() => void todos()}>Quitar todos los estilos</Boton></div>}
    </fieldset>
  );
}
