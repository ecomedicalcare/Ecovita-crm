import type { NavigateFunction } from 'react-router-dom';
import { leerConsulta, precargar } from '@/lib/consulta';
import { sinMovimiento } from '@/kit/formato';
import { CRUCE } from '@/marco/cruce';
import { precargarRuta, rutaLista } from '@/marco/precarga';
import { claveFicha, ficha } from '../api';

/**
 * De la fila a la ficha (mov-9, T5, piloto en Pacientes): la cara del paciente en la lista viaja hasta la de la cabecera
 * de su ficha (View Transition con elemento compartido, 250 ms) y lo demás se funde en 150 ms. Solo cuando la ficha ya
 * puede dibujarse al instante (su pantalla bajó y sus datos están en memoria), para no congelar la lista mientras carga:
 * por eso se precarga al señalar «Abrir expediente». Si no, abre como siempre. Se quita con CRUCE = false (marco/cruce.ts).
 */
const CLASE = 'eco-ficha-vt';
const ruta = (id: number) => `/pacientes/${id}`;

/** Al señalar o enfocar «Abrir expediente»: baja la pantalla de la ficha y sus datos. */
export function precargarFicha(id: number) {
  precargarRuta(ruta(id));
  precargar(claveFicha(id), () => ficha(id));
}

export function abrirFicha(id: number, navegar: NavigateFunction) {
  const lista = CRUCE && !sinMovimiento() && 'startViewTransition' in document && rutaLista(ruta(id)) && leerConsulta(claveFicha(id)) !== undefined;
  if (!lista) return void navegar(ruta(id));
  const raiz = document.documentElement;
  const cara = document.querySelector<HTMLElement>(`[data-cara="${id}"]`);
  if (cara) cara.style.viewTransitionName = 'paciente-cara';
  raiz.classList.add(CLASE);
  window.setTimeout(() => raiz.classList.remove(CLASE), 600);
  void navegar(ruta(id), { viewTransition: true });
}
