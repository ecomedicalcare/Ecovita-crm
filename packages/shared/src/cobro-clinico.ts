/**
 * fin-13 · Factura primero (docs/plan-finanzas.md, docs/auditoria/flujo-6-clinico.md §4). Decide si el informe de una orden
 * clínica se puede firmar y entregar según el cobro de su factura. Función pura: la API junta los datos
 * (apps/api/src/modulos/ventas/estadoCobro.ts) y aquí solo se decide, con sus pruebas en packages/shared/test.
 *
 * Regla legal (docs/legal/fin-13-retencion-por-pago.md): el cobro **nunca bloquea la firma** ni lo que va al médico
 * tratante; solo retiene la entrega al paciente. Lo urgente o crítico nunca se retiene. Lo anulado no se firma ni se entrega.
 */

export const SERVICIOS_CLINICOS = ['ninguno', 'imagen', 'evaluacion', 'consulta', 'certificado', 'laboratorio'] as const;
export type ServicioClinico = (typeof SERVICIOS_CLINICOS)[number];

export const ESTADOS_COBRO = ['pagado', 'cubierto_ars', 'credito', 'cortesia', 'legado', 'pendiente', 'por_facturar', 'anulado'] as const;
export type EstadoCobro = (typeof ESTADOS_COBRO)[number];

export interface DatosCobro {
  /** Estado de la orden (`clinico.ordenes.estado`); null si el registro no tiene orden. */
  ordenEstado: string | null;
  /** Creada antes de la fecha de corte de fin-13, o sin orden: no se bloquea (D8). */
  legado: boolean;
  /** Urgencia sin factura (`por_facturar`). */
  porFacturar: boolean;
  /** Urgente o resultado crítico: nunca se retiene. */
  urgente: boolean;
  factura: null | {
    estado: string;
    total: number;
    pagado: number;
    acreditado: number;
    /** Cortesía con motivo (D3). */
    cortesia: boolean;
  };
  /** La línea de la orden quedó acreditada por completo con notas de crédito. */
  lineaAcreditada: boolean;
  /** Estudio cubierto por la ARS: reclamo vigente, autorización si hacía falta y la parte del paciente en 0. */
  cubiertoArs: boolean;
  /** Factura a un contacto con crédito aprobado y dentro de su límite. */
  creditoAprobado: boolean;
}

export interface RespuestaCobro {
  estado: EstadoCobro;
  firmar: boolean;
  /** Entregar al paciente (en mano, correo, WhatsApp, PDF final o QR público). */
  entregar: boolean;
  /** Enviar al médico tratante. */
  alMedico: boolean;
  saldo: number;
  motivo: string;
}

const centavos = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100);

/** Saldo de la factura en pesos (total − pagado − acreditado), nunca negativo. */
export function saldoFactura(f: { total: number; pagado: number; acreditado: number }): number {
  return Math.max(0, centavos(f.total) - centavos(f.pagado) - centavos(f.acreditado)) / 100;
}

function respuesta(estado: EstadoCobro, saldo: number, motivo: string, urgente: boolean): RespuestaCobro {
  if (estado === 'anulado') return { estado, firmar: false, entregar: false, alMedico: false, saldo, motivo };
  const retiene = estado === 'pendiente' || estado === 'por_facturar';
  // D1 (Carlos, 7-dic-2026): lo que se atendió sin factura no se firma hasta facturarlo, salvo urgente o crítico
  const firmar = estado !== 'por_facturar' || urgente;
  return { estado, firmar, entregar: !retiene || urgente, alMedico: firmar, saldo, motivo };
}

export function decidirCobro(d: DatosCobro): RespuestaCobro {
  const f = d.factura;
  const saldo = f ? saldoFactura(f) : 0;
  if (d.ordenEstado === 'anulada' || f?.estado === 'anulada' || d.lineaAcreditada) {
    return respuesta('anulado', saldo, 'La factura de este servicio está anulada o acreditada.', d.urgente);
  }
  if (d.legado) return respuesta('legado', saldo, 'Anterior a «Factura primero»: no se retiene.', d.urgente);
  if (d.porFacturar && !f) {
    return respuesta('por_facturar', 0, 'Atendido sin factura (urgencia): falta facturar y cobrar en Caja.', d.urgente);
  }
  if (f && f.cortesia) return respuesta('cortesia', 0, 'Cortesía autorizada.', d.urgente);
  if (d.cubiertoArs) return respuesta('cubierto_ars', saldo, 'Cubierto por la ARS.', d.urgente);
  if (f && saldo === 0 && f.estado !== 'borrador') return respuesta('pagado', 0, 'Pagado.', d.urgente);
  if (f && d.creditoAprobado) return respuesta('credito', saldo, 'A crédito de una cuenta aprobada.', d.urgente);
  if (!f) return respuesta('por_facturar', 0, 'Sin factura.', d.urgente);
  return respuesta('pendiente', saldo, `Saldo pendiente: se retiene la entrega al paciente hasta el pago.`, d.urgente);
}

/** fin-13e · Una orden atendida sin factura, para «Por facturar» en Caja (pendiente o ya facturada en el día). */
export interface PorFacturar {
  id: number; fecha: string; urgente: boolean; motivo: string; autorizo: string; servicio: string; estudio: string;
  paciente: { id: number; nombre: string }; cita_id: number | null; registro: string | null; factura: string | null; dias: number;
  /** map-2b: el mapeo vascular agregado durante un estudio (se factura aparte, con su ítem). */ mapeo?: { item_id: number } | null;
}
export interface RespPorFacturar { items: PorFacturar[]; pendientes: number }

/** fin-13g · El cobro de un registro clínico para las listas y la ficha (la etiqueta «Cobro» con su factura). */
export interface CobroFila { estado: EstadoCobro; factura_id: number | null; factura: string | null; saldo: number; entregar: boolean }

/** fin-13g · Un servicio de la ficha del paciente que ya tiene orden (facturado, cubierto o por facturar) y aún no tiene su informe. */
export interface ServicioSinInforme {
  orden: number; servicio: string; estudio: string; fecha: string; registro: string | null; ruta: string | null; registro_estado: string | null;
  cobro: CobroFila | null;
}
