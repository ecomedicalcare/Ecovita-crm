import { PERMISOS_BLOQUE_DASH, esSuperAdmin, otorgadasDe, type ModuloDashId, type PerfilDash, type PermisoPedido, type ResumenEco, type TarjetaEco, type TarjetaPanel } from '@ecovita/shared';
import { ahoraRd, puede, type Quien } from '../agenda/comun';
import { medicoDeUsuario } from '../medicos/vinculo';
import { bloque } from '../tablero/cache';
import { panelDe, panelDelPerfil } from '../tablero/panel';
import { visibles } from './responder';
import * as t from './tarjetas';
import * as f from './tarjetas-finanzas';
import { firmar } from './voz-firma';

/**
 * eco-1b (Carlos, 25-dic-2026) · Lo que sale alrededor de la esfera: el resultado de cada módulo. Manda lo mismo que en el
 * panel principal: el permiso de cada quien y las tarjetas que le otorgaron. El médico ve lo suyo y Recepción lo de su
 * mostrador, sin cifras del centro (con-5 a con-7). Un módulo que falla no tumba a los demás.
 */
const DICE_ECO: Record<string, PermisoPedido | undefined> = { agenda: 'puede_eco_agenda', ventas: 'puede_eco_finanzas', pacs: 'puede_eco_pacs', inventario: 'puede_eco_inventario', tareas: 'puede_eco_tareas' };
type Pedida = [nombre: string, hacer: () => Promise<t.SinPregunta | null>, pregunta: string | null];

const saludo = () => { const h = Number(ahoraRd().slice(11, 13)); return h < 12 ? 'Buenos días.' : h < 19 ? 'Buenas tardes.' : 'Buenas noches.'; };

/** Qué tarjetas le tocan a esta persona, en el orden en que salen. */
async function pedidas(q: Quien): Promise<Pedida[]> {
  const superadmin = esSuperAdmin(q.claims.rol), { propio, otorgadas: suyas } = await panelDe(q.uid, q.claims.rol);
  const perfil: PerfilDash = superadmin ? 'general' : propio;
  const otorgadas = otorgadasDe(perfil, superadmin ? null : suyas, superadmin ? null : await panelDelPerfil(perfil));
  // Además del permiso del módulo, lo que en Usuarios › Permisos › Asistente IA se le deja decir a Eco (Carlos, 25-dic-2026)
  const eco = (b: string) => !DICE_ECO[b] || puede(q, DICE_ECO[b]);
  const tiene = (b: keyof typeof PERMISOS_BLOQUE_DASH) => eco(b) && PERMISOS_BLOQUE_DASH[b].some((p) => puede(q, p));
  const dada = (x: TarjetaPanel) => otorgadas.includes(x), centro = (m: ModuloDashId) => dada(m) && tiene(m);
  const r: (Pedida | false)[] = [];
  if (perfil === 'medico') {
    const med = (await medicoDeUsuario(q.uid))?.id ?? 0;
    r.push(!!med && tiene('agenda') && ['Agenda', () => t.agenda(Number(med)), 'agenda.dato_proxima'],
      !!med && dada('med_consulta') && ['Consultorio', () => t.consultas(q), null],
      !!med && dada('med_firmar') && ['Por firmar', () => t.firmar(q), null]);
  } else if (perfil === 'recepcion') {
    r.push(tiene('agenda') && ['Agenda', () => t.agenda(null), 'agenda.dato_proxima'],
      dada('rec_cobrar') && ['Cobros', () => t.cobrar(q), 'agenda.cobrar'],
      dada('rec_confirmar') && eco('agenda') && ['Citas de mañana', () => t.confirmar(q), 'agenda.confirmar']);
  } else {
    r.push(tiene('agenda') && ['Agenda', () => t.agenda(null), 'agenda.dato_proxima'],
      centro('ventas') && ['Ventas', t.ventas, 'ventas.cobrado'],
      centro('ventas') && ['Por cobrar', () => f.porCobrar(q), 'ventas.por_cobrar'],
      dada('ecf') && tiene('ecf') && ['Facturación electrónica', f.facturaElectronica, 'ecf.estado'],
      centro('pacs') && ['PACS', t.pacs, null],
      centro('pacientes') && ['Pacientes', t.pacientes, 'pacientes.crear']);
  }
  // Las tareas son siempre las de cada quien
  r.push(tiene('tareas') && ['Tareas', () => t.tareas(q), null]);
  if (perfil !== 'medico' && perfil !== 'recepcion') r.push(centro('inventario') && ['Inventario', t.inventario, null]);
  return r.filter((x) => x !== false);
}

/** eco-5 · El resumen de la semana es del negocio: permiso de Eco y de Ventas, el de ver otras fechas (como el chat) y la tarjeta de Ventas otorgada. */
export async function veSemana(q: Quien): Promise<boolean> {
  if (!puede(q, 'puede_eco_finanzas') || !(puede(q, 'puede_ver_reportes') || puede(q, 'puede_ver_contabilidad'))) return false;
  return (await pedidas(q)).some(([nombre]) => nombre === 'Ventas');
}

export async function resumenEco(q: Quien): Promise<ResumenEco> {
  const lista = await pedidas(q), fallas: string[] = [];
  const hechas = await Promise.all(lista.map(async ([nombre, hacer, pregunta]): Promise<TarjetaEco[]> => {
    const b = await bloque(hacer);
    if (!b.ok) { fallas.push(nombre); return []; }
    if (!b.d) return [];
    const firma = await firmar(b.d.frase, b.d.dinero);
    return [{ ...b.d, pregunta: pregunta ? visibles(q, [pregunta])[0] ?? null : null, ...(firma ? { firma } : {}) }];
  }));
  const tarjetas = hechas.flat(), dichas = tarjetas.slice(0, 3);
  const frase = [saludo(), ...(dichas.length ? dichas.map((x) => x.frase) : ['¿En qué te ayudo?'])].join(' '), firma = await firmar(frase, dichas.some((x) => x.dinero));
  return { frase, ...(firma ? { firma } : {}), tarjetas, fallas };
}
