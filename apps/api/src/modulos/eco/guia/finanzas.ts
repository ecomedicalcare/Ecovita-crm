import { comprobantes, disponible, estadoEcf, ganancia, gastado, itbisDe, porPagar } from '../datos-finanzas';
import { semana } from '../semana';
import type { Tema } from '../motor';

const CTB = { modulo: 'contabilidad', permiso: 'puede_ver_contabilidad' } as const;
const TES = { modulo: 'tesoreria', permiso: 'puede_ver_contabilidad' } as const;
const COM = { modulo: 'compras', permiso: 'puede_ver_contabilidad' } as const;
const VEN = { modulo: 'facturacion', permiso: 'puede_ver_facturas' } as const;
const CFG = { modulo: 'cfg_finanzas', permiso: 'puede_cfg_contabilidad' } as const;
const SEC = { tipo: 'ir', ruta: '/configuracion/finanzas?s=comprobantes', txt: 'Abrir Comprobantes' } as const;

/** eco-2 (Carlos, 25-dic-2026) · Finanzas y facturación electrónica: las cifras al momento y qué hacer con cada cosa. */
export const FINANZAS: Tema[] = [
  { modulo: 'reportes', permiso: ['puede_ver_reportes', 'puede_ver_contabilidad'], id: 'finanzas.semana', titulo: 'Resumen de la semana pasada',
    frases: ['resumen de la semana', 'resumen semanal', 'resumen de la semana pasada', 'como nos fue la semana pasada', 'como estuvo la semana', 'resumen del negocio', 'como va el negocio'],
    exige: /resum|negoc|nos fue|estuv/, texto: '', dato: semana, cifra: 'puede_eco_finanzas', acciones: [{ tipo: 'modulo', clave: 'reportes', txt: 'Abrir Reportes' }], relacionadas: ['ventas.cifras', 'finanzas.ganancia'] },
  { ...CTB, id: 'finanzas.ganancia', titulo: 'Cuánto se ganó',
    frases: ['cuanto gane este mes', 'cual es la ganancia', 'cuanta ganancia hubo', 'utilidad del mes', 'estado de resultados', 'hubo perdidas este mes', 'ganancia o perdida'],
    texto: '', dato: ganancia, cifra: 'puede_eco_finanzas', acciones: [{ tipo: 'ir', ruta: '/contabilidad?tab=reportes', txt: 'Ver los resultados' }], relacionadas: ['ventas.cifras', 'finanzas.gastos'] },
  { ...TES, id: 'finanzas.gastos', titulo: 'Cuánto se gastó',
    frases: ['cuanto he gastado este mes', 'cuanto se gasto', 'total de gastos', 'gastos del mes', 'gastos de hoy', 'cuanto gastamos esta semana'],
    // «Registrar un gasto» es de Gasto Express: aquí solo se cuenta
    exige: /cuant|total|fecha|\bmes/, texto: '', dato: gastado, cifra: 'puede_eco_finanzas', acciones: [{ tipo: 'ir', ruta: '/tesoreria?tab=gastos', txt: 'Ver los gastos' }], relacionadas: ['finanzas.por_pagar', 'finanzas.ganancia'] },
  { ...TES, id: 'finanzas.por_pagar', titulo: 'Cuánto se debe',
    frases: ['cuanto debo', 'cuentas por pagar', 'cuanto le debo a los proveedores', 'facturas de proveedores pendientes', 'a quien le debo', 'que tengo que pagar', 'cuanto debemos', 'deuda con proveedores'],
    texto: '', dato: porPagar, cifra: 'puede_eco_finanzas', reservado: true, acciones: [{ tipo: 'ir', ruta: '/tesoreria?tab=cxp', txt: 'Ver por pagar' }], relacionadas: ['finanzas.disponible', 'finanzas.gastos'] },
  { ...TES, id: 'finanzas.disponible', titulo: 'Cuánto dinero hay',
    frases: ['cuanto dinero hay en el banco', 'cuanto dinero hay', 'saldo de los bancos', 'saldo en caja y banco', 'dinero disponible', 'cuanto hay en las cuentas del banco'],
    texto: '', dato: disponible, cifra: 'puede_eco_finanzas', acciones: [{ tipo: 'ir', ruta: '/tesoreria', txt: 'Abrir Tesorería' }], relacionadas: ['finanzas.por_pagar', 'ventas.por_cobrar'] },
  { ...CTB, id: 'finanzas.itbis', titulo: 'ITBIS por pagar',
    frases: ['cuanto itbis tengo que pagar', 'itbis del mes', 'itbis por pagar', 'cuanto itbis facture', 'impuestos del mes', 'cuanto le debo a la dgii', 'itbis adelantado'],
    texto: '', dato: itbisDe, cifra: 'puede_eco_finanzas', acciones: [{ tipo: 'ir', ruta: '/contabilidad?tab=reportes', txt: 'Ver el reporte de ITBIS' }], relacionadas: ['finanzas.606', 'finanzas.ganancia'] },
  { ...COM, id: 'finanzas.606', titulo: 'Formato 606 (compras)',
    frases: ['formato 606', 'reporte 606', 'descargar el 606', 'enviar el 606 a la dgii', 'txt del 606', 'reporte de compras para la dgii', 'sacar el 606'],
    texto: 'Lleva las compras y los gastos con NCF del mes.',
    pasos: ['Entra a Compras › **Formato 606** y elige el mes.', 'Revisa las filas marcadas: a esas les falta algún dato.', 'Pulsa **Descargar TXT del 606** y súbelo en la Oficina Virtual de la DGII.'],
    acciones: [{ tipo: 'ir', ruta: '/compras?tab=606', txt: 'Abrir el 606' }], relacionadas: ['finanzas.608', 'finanzas.itbis'] },
  { ...CFG, id: 'finanzas.608', titulo: 'Comprobantes anulados (608)',
    frases: ['formato 608', 'reporte 608', 'comprobantes anulados', 'anular un ncf que no se uso', 'anular una secuencia de comprobantes', 'formato 607', 'sacar el 607', 'sacar el 608'],
    texto: 'Los comprobantes que anulas quedan anotados con su motivo para el formato 608. Están en Configuraciones › Finanzas › **Comprobantes**, en **Comprobantes anulados**. El archivo del 608 y el del 607 todavía no se generan aquí.',
    acciones: [SEC], relacionadas: ['ventas.anular', 'finanzas.606'] },
  { ...CFG, id: 'finanzas.secuencias', titulo: 'Comprobantes que quedan',
    frases: ['cuantos comprobantes me quedan', 'cuantos ncf quedan', 'secuencias de ncf', 'se me estan acabando los comprobantes', 'cuando vencen los comprobantes', 'numeros de comprobante disponibles'],
    texto: '', dato: comprobantes, acciones: [SEC], relacionadas: ['finanzas.secuencia_nueva', 'ventas.ncf'] },
  { ...CFG, id: 'finanzas.secuencia_nueva', titulo: 'Agregar una secuencia de comprobantes',
    frases: ['agregar una secuencia de ncf', 'registrar una secuencia nueva de comprobantes', 'nueva secuencia de comprobantes', 'la dgii me autorizo mas comprobantes', 'se agotaron los comprobantes que hago'],
    texto: 'Primero pide los números en la Oficina Virtual de la DGII. Con la autorización, agrégalos en Configuraciones › Finanzas › **Comprobantes**: el tipo, desde qué número, hasta cuál y la fecha en que vencen.',
    acciones: [SEC], relacionadas: ['finanzas.secuencias'] },
  { ...VEN, id: 'ecf.estado', titulo: 'Cómo van las facturas electrónicas',
    frases: ['como van las facturas electronicas', 'estado de los e-cf', 'facturas electronicas rechazadas', 'cuantas facturas electronicas acepto la dgii', 'facturas rechazadas por la dgii', 'facturas electronicas pendientes de enviar', 'cuantos e-cf se enviaron'],
    texto: '', dato: estadoEcf, acciones: [{ tipo: 'ir', ruta: '/ventas', txt: 'Abrir Ventas' }], relacionadas: ['ecf.rechazada', 'ecf.enviar'] },
  { ...VEN, id: 'ecf.rechazada', titulo: 'Corregir una factura electrónica rechazada', permiso: 'puede_crear_facturas',
    frases: ['la dgii rechazo una factura', 'que hago con una factura rechazada', 'corregir una factura rechazada', 'corregir y reenviar un e-cf'],
    exige: /hag|hac|corr|reenv|dgii/, texto: 'Un e-NCF rechazado no se vuelve a usar; la misma factura recibe uno nuevo.',
    pasos: ['Abre la factura y mira la tarjeta **Facturación electrónica**: ahí está el motivo que dio la DGII.', 'Pulsa **Corregir y reenviar** y arregla el RNC o el nombre del cliente.', 'Pulsa **Reenviar a la DGII**. El cobro no se toca.'],
    acciones: [{ tipo: 'ir', ruta: '/ventas', txt: 'Abrir Ventas' }], relacionadas: ['ecf.estado', 'ventas.nota_credito'] },
  { ...VEN, id: 'ecf.enviar', titulo: 'Enviar una factura electrónica a la DGII', permiso: 'puede_crear_facturas',
    frases: ['enviar una factura a la dgii', 'enviar un e-cf', 'la factura electronica no se ha enviado', 'consultar el estado de un e-cf en la dgii', 'la dgii no responde', 'factura electronica en proceso', 'hacer una factura electronica'],
    texto: 'Se envía sola al emitir la factura y, si la DGII no responde, se reintenta. Para no esperar, abre la factura y en **Facturación electrónica** pulsa **Enviar ahora** o **Consultar estado**.',
    acciones: [{ tipo: 'ir', ruta: '/ventas', txt: 'Abrir Ventas' }], relacionadas: ['ecf.estado', 'ecf.rechazada'] },
  { ...CFG, id: 'ecf.activar', titulo: 'Activar la facturación electrónica',
    frases: ['activar la facturacion electronica', 'configurar la facturacion electronica', 'subir el certificado digital de la dgii', 'como empiezo con la facturacion electronica', 'empezar a emitir facturas electronicas'],
    texto: 'Son dos partes: que la DGII te certifique como emisor y dejar listo Ecognia.',
    pasos: ['En **Certificación e-CF** sigue los 12 pasos de la DGII; ahí se marca tu avance.', 'En Configuraciones › Finanzas › **Facturación electrónica** sube el certificado digital y elige el ambiente.', 'Pulsa la verificación. Cuando todo salga bien, se puede activar.'],
    acciones: [{ tipo: 'modulo', clave: 'certificacion_ecf', txt: 'Abrir Certificación e-CF' }, { tipo: 'ir', ruta: '/configuracion/finanzas?s=ecf', txt: 'Configurar el e-CF' }], relacionadas: ['ecf.estado', 'finanzas.secuencias'] },
];
