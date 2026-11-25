import type { GxClasificacion, GxConcepto, GxMetodo, GxOrigen } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { norm } from './lector';

/**
 * Clasificación en tres capas (gxClasificar del CRM), de la más confiable a la menos: a) cómo se clasificaron antes los
 * gastos del mismo RNC o proveedor; b) tus reglas (contabilidad.gasto_reglas, la palabra más larga gana) y un diccionario
 * de rubros de RD buscado contra los NOMBRES de tus conceptos; c) lo que sugiera la IA. Siempre con el «por qué».
 */
const DICCIONARIO: [RegExp, string[]][] = ([
  ['combustible|gasolina|transporte', ['gasolina', 'gasoil', 'diesel', 'combustible', 'shell', 'texaco', 'sunix', 'esso', 'total energies', 'isla', 'next', 'bomba', 'estacion de servicio', 'glp', 'gas propano']],
  ['electricidad|energia|luz', ['edesur', 'edenorte', 'edeeste', 'luz', 'electricidad', 'energia', 'factura de luz', 'cepm', 'planta electrica']],
  ['agua', ['caasd', 'coraasan', 'coraamoca', 'inapa', 'agua', 'botellon', 'planta de agua']],
  ['telefon|internet|comunicac', ['claro', 'altice', 'viva', 'wind', 'internet', 'telefono', 'celular', 'recarga', 'fibra']],
  ['alquiler|renta|arrendamiento', ['alquiler', 'renta', 'arrendamiento', 'mensualidad local']],
  ['papeler|oficina|utiles', ['papeleria', 'papel', 'tinta', 'toner', 'impresora', 'folder', 'boligrafo', 'libreria', 'office depot', 'la sirena oficina', 'cartucho']],
  ['limpieza|higiene', ['limpieza', 'cloro', 'desinfectante', 'mascarilla', 'jabon', 'detergente', 'papel higienico', 'servilleta', 'fumigacion']],
  ['insumo|medic|material', ['farmacia', 'jeringa', 'guantes', 'gasa', 'alcohol', 'gel', 'contraste', 'reactivo', 'insumo', 'medicamento', 'cateter', 'placa', 'pelicula', 'carol', 'los hidalgos', 'gbc']],
  ['aliment|comida|refrigerio', ['comida', 'almuerzo', 'desayuno', 'cena', 'restaurante', 'pica pollo', 'cafeteria', 'cafe', 'pizza', 'pedidos ya', 'uber eats', 'agua y refrescos', 'refrigerio']],
  ['mantenim|reparac', ['ferreteria', 'reparacion', 'mantenimiento', 'tecnico', 'plomero', 'electricista', 'pintura', 'aire acondicionado', 'repuesto', 'ochoa', 'americana']],
  ['transporte|viatico|pasaje', ['uber', 'didi', 'taxi', 'pasaje', 'peaje', 'parqueo', 'mensajeria', 'delivery', 'motoconcho', 'indriver']],
  ['honorario|servicio profes', ['honorarios', 'abogado', 'contador', 'consultoria', 'asesoria', 'notario']],
  ['publicidad|marketing|mercadeo', ['publicidad', 'facebook', 'instagram', 'meta ads', 'google ads', 'volantes', 'letrero', 'marketing', 'imprenta']],
  ['impuesto|dgii|tss|fiscal', ['dgii', 'tss', 'impuesto', 'anticipo', 'ir-2', 'itbis it-1', 'infotep', 'ayuntamiento']],
  ['banc|comision|financier', ['comision bancaria', 'cargo bancario', 'banreservas', 'banco popular', 'bhd', 'scotiabank', 'interes']],
  ['software|tecnolog|sistema', ['software', 'licencia', 'hosting', 'dominio', 'smarterasp', 'microsoft', 'google workspace', 'suscripcion', 'nube', 'antivirus']],
  ['nomina|sueldo|salario|personal', ['nomina', 'sueldo', 'salario', 'quincena', 'bono', 'regalia', 'horas extras']],
  ['supermercado|compras|cocina', ['supermercado', 'la sirena', 'nacional', 'jumbo', 'bravo', 'ole', 'pricesmart', 'colmado']],
] as [string, string[]][]).map(([r, p]) => [new RegExp(r), p]);

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const contiene = (hay: string, p: string) => new RegExp(`(?<![a-z0-9])${esc(p)}(?![a-z0-9])`).test(hay);
const ACT = `deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo'`;

/** Conceptos de gasto activos, los más usados del último año primero (para los chips). */
export const conceptosGx = () => sel<GxConcepto>(`SELECT c.id::int AS id, c.nombre, coalesce(c.cuenta_id, 0)::int AS cuenta_id, count(g.id)::int AS usos
  FROM contabilidad.conceptos c LEFT JOIN contabilidad.gastos g ON g.concepto_id = c.id AND g.deleted_at IS NULL AND coalesce(g.estatus, 'activo') <> 'eliminado'
    AND g.fecha >= current_date - 365
  WHERE c.deleted_at IS NULL AND coalesce(c.estatus, 'activo') = 'activo' AND coalesce(c.tipo, 'ambos') IN ('gasto', 'ambos')
  GROUP BY c.id, c.nombre, c.cuenta_id ORDER BY usos DESC, c.nombre`);

export const origenesGx = async (): Promise<GxOrigen[]> => [
  ...await sel<GxOrigen>(`SELECT 'caja:' || id AS valor, 'caja' AS tipo, nombre, coalesce(saldo_actual, 0)::float AS saldo FROM contabilidad.caja_chica WHERE ${ACT} ORDER BY nombre`),
  ...await sel<GxOrigen>(`SELECT 'banco:' || id AS valor, 'banco' AS tipo, nombre_banco || ' · ' || right(coalesce(numero_cuenta, ''), 4) AS nombre, coalesce(saldo_actual, 0)::float AS saldo
    FROM contabilidad.bancos WHERE ${ACT} ORDER BY nombre_banco`)];

export async function clasificar(proveedor: string, rnc0: string, texto: string, iaConcepto: number, conceptos: GxConcepto[]): Promise<GxClasificacion> {
  const validos = new Map(conceptos.map((c) => [c.id, c.nombre])), prov = proveedor.trim(), rnc = rnc0.replace(/\D/g, '');
  if (prov || rnc) {
    const h = await uno<{ concepto_id: number; cuenta_id: number; centro_costo_id: number; n: number }>(`SELECT concepto_id::int AS concepto_id, coalesce(max(cuenta_id), 0)::int AS cuenta_id,
        coalesce(max(centro_costo_id), 0)::int AS centro_costo_id, count(*)::int AS n FROM contabilidad.gastos
      WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado' AND concepto_id IS NOT NULL
        AND ((:rnc <> '' AND rnc = :rnc) OR (:prov <> '' AND lower(btrim(proveedor)) = lower(:prov)))
      GROUP BY concepto_id ORDER BY n DESC, max(id) DESC LIMIT 1`, { rnc, prov });
    if (h && validos.has(h.concepto_id)) return { ...h, capa: 'historial', motivo: `Así clasificaste ${h.n} gasto${h.n === 1 ? '' : 's'} de «${prov || `RNC ${rnc}`}».` };
  }
  const hay = ` ${norm(`${prov} ${texto}`)} `;
  const reglas = await sel<{ palabra: string; concepto_id: number; cuenta_id: number; centro_costo_id: number }>(`SELECT palabra, concepto_id::int AS concepto_id,
    coalesce(cuenta_id, 0)::int AS cuenta_id, coalesce(centro_costo_id, 0)::int AS centro_costo_id FROM contabilidad.gasto_reglas WHERE deleted_at IS NULL`);
  let mejor: (typeof reglas)[number] & { p: string } | null = null;
  for (const r of reglas) {
    const p = norm(r.palabra ?? '').trim();
    if (p && validos.has(r.concepto_id) && contiene(hay, p) && (!mejor || p.length > mejor.p.length)) mejor = { ...r, p };
  }
  if (mejor) return { concepto_id: mejor.concepto_id, cuenta_id: mejor.cuenta_id, centro_costo_id: mejor.centro_costo_id, capa: 'regla', motivo: `Por tu regla: «${mejor.palabra}» → ${validos.get(mejor.concepto_id)}.` };
  for (const [rubro, palabras] of DICCIONARIO) {
    const c = conceptos.find((x) => rubro.test(norm(x.nombre)));
    const p = c && palabras.find((w) => contiene(hay, w));
    if (c && p) return { concepto_id: c.id, cuenta_id: 0, centro_costo_id: 0, capa: 'diccionario', motivo: `Parece «${c.nombre}» (vimos «${p}»).` };
  }
  if (iaConcepto && validos.has(iaConcepto)) return { concepto_id: iaConcepto, cuenta_id: 0, centro_costo_id: 0, capa: 'ia', motivo: `La IA sugiere «${validos.get(iaConcepto)}».` };
  return { concepto_id: 0, cuenta_id: 0, centro_costo_id: 0, capa: 'ninguna', motivo: 'Elige el concepto: es la primera vez que vemos este gasto.' };
}

/**
 * Caja o banco sugerido: 1) si el texto nombra una caja o un banco («del Popular»); 2) por el método (efectivo → una caja
 * que alcance; tarjeta/transferencia/cheque → banco); 3) si no se sabe, la primera caja que alcance. Solo una sugerencia.
 */
export function origenSugerido(origenes: GxOrigen[], metodo: GxMetodo, total: number, texto = ''): string | null {
  const alcanza = (o: GxOrigen) => o.tipo === 'banco' || o.saldo + 0.004 >= total;
  const cajas = origenes.filter((o) => o.tipo === 'caja' && alcanza(o)), bancos = origenes.filter((o) => o.tipo === 'banco');
  const t = ` ${norm(texto)} `;
  if (t.trim()) {
    for (const o of origenes) {
      const nom = norm(o.nombre.split('·')[0]!).replace(/\b(caja|chica|banco|cuenta|de|del|la|el)\b/g, ' ').trim();
      if (nom.split(/\s+/).some((w) => w.length >= 4 && t.includes(` ${w} `)) && alcanza(o)) return o.valor;
    }
  }
  if (metodo === 'efectivo') return cajas[0]?.valor ?? null;
  if (metodo !== 'desconocido') return bancos[0]?.valor ?? null;
  return cajas[0]?.valor ?? null;
}
