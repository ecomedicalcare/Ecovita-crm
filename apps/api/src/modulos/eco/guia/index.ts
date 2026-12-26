import { DESCRIPCION_MODULO, MODULOS_MENU_ECOGNIA, tieneRecorrido, type AccionEco, type ClaveRecorrido, type PermisoPedido } from '@ecovita/shared';
import type { Tema } from '../motor';
import { normalizar, palabrasDe } from '../texto';
import { AGENDA } from './agenda';
import { FINANZAS } from './finanzas';
import { GENERAL } from './general';
import { PACIENTES } from './pacientes';
import { VENTAS } from './ventas';

/** eco-1 · Toda la guía de Eco. Un módulo nuevo se enseña con su archivo aquí al lado y una línea en GUIA. */
const GUIA: readonly Tema[] = [...GENERAL, ...AGENDA, ...PACIENTES, ...VENTAS, ...FINANZAS];
/** Módulos con guía propia: de esos ya se explica cada cosa. */
export const CON_GUIA: ReadonlySet<string> = new Set(GUIA.map((t) => t.modulo));

const veces = new Map<string, number>();
for (const t of GUIA) for (const p of new Set(t.frases.flatMap(palabrasDe))) veces.set(p, (veces.get(p) ?? 0) + 1);
const EXPLICADAS: ReadonlySet<string> = new Set([...veces].filter(([, n]) => n >= 3).map(([p]) => p));

const verRecorrido = (k: string): AccionEco[] => (tieneRecorrido(k) ? [{ tipo: 'recorrido', clave: k, txt: 'Ver el recorrido' }] : []);

/** eco-3 · «Enséñame la Agenda», «recorrido de Pacientes»: el recorrido de ese módulo, con su mismo permiso. */
const RECORRIDOS: Tema[] = MODULOS_MENU_ECOGNIA.filter((m) => !m.oculto && !m.soon && tieneRecorrido(m.k)).map((m) => ({
  id: `recorrido.${m.k}`, modulo: m.k, titulo: `Recorrido de ${m.l}`, permiso: (m.p ?? undefined) as PermisoPedido | PermisoPedido[] | undefined,
  frases: [`recorrido de ${m.l}`, `ensename el modulo ${m.l}`, `tour de ${m.l}`, `como funciona el modulo ${m.l}`], peso: 1.12, exige: /recorr|tour|ensen|funcion|explic/,
  texto: 'Te enseño la pantalla paso a paso: ilumino cada parte y te digo para qué sirve. No cambia nada.',
  acciones: [{ tipo: 'recorrido', clave: m.k as ClaveRecorrido, txt: 'Empezar el recorrido' }],
}));

/**
 * De cada módulo del menú, un tema automático: para qué sirve y el botón que lo abre, con el mismo permiso del menú. Así
 * Eco lleva a cualquiera a cualquier parte aunque la guía de ese módulo llegue en otra ronda.
 */
const MODULOS: Tema[] = MODULOS_MENU_ECOGNIA.filter((m) => !m.oculto && !m.soon && m.u).map((m) => {
  const desc = DESCRIPCION_MODULO[m.k] ?? `Está en el menú, en el grupo ${m.g}.`;
  const area = m.k.startsWith('cfg_');
  // Lo que ya explica la guía («cobrar», «paciente»…) no se manda a otro módulo por una palabra suelta de su menú
  const sueltas = CON_GUIA.has(m.k) || area ? [] : [...new Set(normalizar(m.kw).split(' '))].filter((p) => p.length >= 4 && palabrasDe(p).every((x) => !EXPLICADAS.has(x)));
  return {
    id: `modulo.${m.k}`, modulo: m.k, titulo: m.l, permiso: (m.p ?? undefined) as PermisoPedido | PermisoPedido[] | undefined,
    frases: area ? [`configurar ${m.l}`, `configuracion de ${m.l}`] : [m.l, `abrir ${m.l}`], sueltas, peso: 0.98,
    texto: CON_GUIA.has(m.k) ? desc : `${desc}\n${tieneRecorrido(m.k) ? 'Te lo puedo enseñar paso a paso en su pantalla.' : 'Todavía no me sé los pasos de este módulo, pero te puedo llevar.'}`,
    acciones: [{ tipo: 'modulo', clave: m.k, txt: `Abrir ${m.l}` }, ...verRecorrido(m.k)],
  };
});

export const TEMAS: readonly Tema[] = [...GUIA, ...MODULOS, ...RECORRIDOS];
export const temaPorId: ReadonlyMap<string, Tema> = new Map(TEMAS.map((t) => [t.id, t]));

/** Lo que se ofrece al abrir, según la pantalla en la que está la persona. */
export const SUGERIDOS: Readonly<Record<string, readonly string[]>> = {
  agenda: ['agenda.dato_citas', 'agenda.crear', 'agenda.mover', 'agenda.cobrar', 'agenda.falto'],
  pacientes: ['pacientes.crear', 'pacientes.buscar', 'pacientes.duplicado', 'pacientes.editar', 'pacientes.dato_nuevos'],
  facturacion: ['ventas.crear', 'ventas.cobrar', 'ventas.cerrar_caja', 'ventas.anular', 'ventas.cifras'],
  contabilidad: ['finanzas.ganancia', 'finanzas.itbis', 'finanzas.gastos', 'finanzas.disponible', 'finanzas.606'],
  tesoreria: ['finanzas.disponible', 'ventas.por_cobrar', 'finanzas.por_pagar', 'finanzas.gastos'],
  compras: ['finanzas.606', 'finanzas.por_pagar', 'finanzas.gastos'],
  reportes: ['ventas.cifras', 'ventas.cobrado', 'finanzas.ganancia', 'ventas.por_cobrar', 'finanzas.gastos'],
  certificacion_ecf: ['ecf.activar', 'ecf.estado', 'finanzas.secuencias'],
  general: ['agenda.dato_citas', 'agenda.crear', 'pacientes.crear', 'ventas.crear', 'ventas.cerrar_caja', 'general.eco'],
};
/** Módulo del menú que corresponde a una dirección («/ventas/caja» → facturacion). */
export function moduloDePagina(pagina: string): string | null {
  const [a = '', b = ''] = pagina.replace(/^\/+/, '').split(/[/?#]/);
  if (a === 'pos' || a === 'ventas') return 'facturacion';
  const m = MODULOS_MENU_ECOGNIA.find((x) => x.u === `${a}/${b}`) ?? MODULOS_MENU_ECOGNIA.find((x) => a !== '' && (x.u === a || x.k === a));
  return m?.k ?? null;
}
