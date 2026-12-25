import { avisoTope, estadoDia, inicioTrimestre, type AjusteFila, type DatosHoy, type DispositivoFila, type HoyFila, type ListaMarcas, type MarcaFila, type TipoMarca } from '@ecovita/shared';
import { leerArchivo, responderArchivo } from '@/lib/archivos';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { idDe, puede, type Quien } from '../nomina/comun';
import { SQL_AJUSTES } from './ajustes';
import { ahoraRD, asignaciones, exigirPonche, jornadaEn } from './comun';

/** Ponche › Hoy y › Marcas (pon-2a, D10): quién llegó, quién falta y la lista de marcas con su evidencia. */
const HORA = (c: string) => `to_char(${c} AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD"T"HH24:MI')`;
const aMin = (h: string) => Number(h.slice(11, 13)) * 60 + Number(h.slice(14, 16));

export async function verHoy(q: Quien): Promise<DatosHoy> {
  const { fecha, min } = ahoraRD();
  const [gente, asig, marcas, cfg, ajustes, dispositivos, sinRev] = await Promise.all([
    sel<{ id: number; nombre: string; medico: boolean }>(`SELECT id::int, nombres || ' ' || apellidos AS nombre, medico_id IS NOT NULL AS medico FROM nomina.empleados
      WHERE deleted_at IS NULL AND estado = 'activo' AND tipo <> 'honorarios' ORDER BY nombres, apellidos`),
    asignaciones(fecha),
    sel<{ empleado_id: number; tipo: TipoMarca; hora: string }>(`SELECT empleado_id::int, tipo, ${HORA('hora')} AS hora FROM nomina.marcas
      WHERE (hora AT TIME ZONE 'America/Santo_Domingo')::date = :f::date ORDER BY hora`, { f: fecha }),
    uno<{ tolerancia_min: number }>(`SELECT tolerancia_min FROM nomina.ponche_config WHERE id = 1`),
    sel<AjusteFila>(`${SQL_AJUSTES} WHERE a.estado = 'pendiente' ORDER BY a.pedido_en`, { uid: q.uid }),
    sel<DispositivoFila>(`SELECT d.id::int, d.empleado_id::int, e.nombres || ' ' || e.apellidos AS nombre, d.nombre AS equipo, ${HORA('d.creado_en')} AS creado_en
      FROM nomina.dispositivos_ponche d JOIN nomina.empleados e ON e.id = d.empleado_id WHERE d.estado = 'pendiente' ORDER BY d.creado_en`),
    uno<{ n: number }>(`SELECT count(*)::int AS n FROM nomina.marcas WHERE fuera_linea AND revisada_en IS NULL`),
  ]);
  const personas: HoyFila[] = gente.map((g) => {
    const a = asig.find((x) => x.empleado_id === g.id);
    const j = jornadaEn(a, fecha);
    const suyas = marcas.filter((m) => m.empleado_id === g.id);
    const llego = suyas.find((m) => m.tipo === 'entrada');
    const e = estadoDia({ jornada: j, ultima: suyas.at(-1)?.tipo ?? null, llegoMin: llego ? aMin(llego.hora) : null, ahoraMin: min, tolerancia: cfg?.tolerancia_min ?? 10 });
    return { empleado_id: g.id, nombre: g.nombre, medico: g.medico, turno: a?.turno ?? null, entrada: j?.trabaja ? j.entrada : null, salida: j?.trabaja ? j.salida : null,
      ...e, marcas: suyas.map(({ tipo, hora }) => ({ tipo, hora })) };
  });
  const editar = puede(q, 'puede_gestionar_ponche');
  return { fecha, personas, ajustes: editar ? ajustes : [], dispositivos: editar ? dispositivos : [], sin_revisar: sinRev?.n ?? 0, editar, topes: await topes(fecha) };
}

/** A8: horas extra del trimestre (propuestas o aprobadas) frente al tope; no bloquea, solo avisa. */
async function topes(fecha: string): Promise<DatosHoy['topes']> {
  const [filas, cfg] = await Promise.all([
    sel<{ nombre: string; h: string }>(`SELECT e.nombres || ' ' || e.apellidos AS nombre, sum(n.cantidad)::text AS h FROM nomina.novedades n
      JOIN nomina.conceptos k ON k.id = n.concepto_id JOIN nomina.empleados e ON e.id = n.empleado_id
      WHERE n.deleted_at IS NULL AND n.estado <> 'rechazada' AND k.clave IN ('horas_extra_35', 'horas_extra_100') AND n.desde >= :t::date
      GROUP BY e.id, e.nombres, e.apellidos ORDER BY 2 DESC`, { t: inicioTrimestre(fecha) }),
    uno<{ tope_trimestre: number }>(`SELECT tope_trimestre FROM nomina.ponche_config WHERE id = 1`),
  ]);
  return filas.flatMap((f) => { const aviso = avisoTope(Number(f.h), cfg?.tope_trimestre ?? 80); return aviso ? [{ nombre: f.nombre, horas: Number(f.h), aviso }] : []; });
}

export async function listarMarcas(q: Quien, s: URLSearchParams): Promise<ListaMarcas> {
  const por_pagina = 50, pagina = Math.max(1, Number(s.get('pagina')) || 1);
  const f = { desde: s.get('desde') || null, hasta: s.get('hasta') || null, e: Number(s.get('empleado')) || null, sr: s.get('sin_revisar') === '1',
    lim: por_pagina, off: (pagina - 1) * por_pagina };
  for (const k of ['desde', 'hasta'] as const) if (f[k] && !/^\d{4}-\d{2}-\d{2}$/.test(f[k]!)) throw new HttpError(400, 'Fecha no válida.', k);
  const donde = `WHERE (:desde::date IS NULL OR (m.hora AT TIME ZONE 'America/Santo_Domingo')::date >= :desde::date)
    AND (:hasta::date IS NULL OR (m.hora AT TIME ZONE 'America/Santo_Domingo')::date <= :hasta::date)
    AND (:e::bigint IS NULL OR m.empleado_id = :e) AND (NOT :sr OR (m.fuera_linea AND m.revisada_en IS NULL))`;
  const [filas, t] = await Promise.all([
    sel<MarcaFila>(`SELECT m.id::int, m.empleado_id::int, e.nombres || ' ' || e.apellidos AS nombre, m.tipo, ${HORA('m.hora')} AS hora, m.origen,
        s.nombre AS sede, m.distancia_m, m.precision_m, m.foto IS NOT NULL AS foto, m.fuera_linea, m.revisada_en IS NOT NULL AS revisada,
        m.reemplaza_id::int, a.motivo
      FROM nomina.marcas m JOIN nomina.empleados e ON e.id = m.empleado_id LEFT JOIN finanzas.sucursales s ON s.id = m.sucursal_id
      LEFT JOIN nomina.ajustes_marca a ON a.id = m.ajuste_id ${donde} ORDER BY m.hora DESC, m.id DESC LIMIT :lim OFFSET :off`, f),
    uno<{ n: number }>(`SELECT count(*)::int AS n FROM nomina.marcas m ${donde}`, f),
  ]);
  return { filas, total: t?.n ?? 0, pagina, por_pagina, editar: puede(q, 'puede_gestionar_ponche') };
}

/** La foto de una marca es privada: la ve quien gestiona el ponche y queda en la bitácora. */
export async function verFoto(q: Quien, s: URLSearchParams, p: Peticion): Promise<Response> {
  exigirPonche(q);
  const id = idDe(s.get('id'));
  const m = await uno<{ foto: string | null; nombre: string }>(`SELECT m.foto, e.nombres || ' ' || e.apellidos AS nombre FROM nomina.marcas m
    JOIN nomina.empleados e ON e.id = m.empleado_id WHERE m.id = :id`, { id });
  if (!m?.foto) throw new HttpError(404, 'Esa marca no tiene foto.', 'id');
  await registrarLog(q.uid, 'ver_foto', 'ponche', `Vio la foto de una marca de ${m.nombre}`, p, { referencia: id });
  return responderArchivo(await leerArchivo(m.foto), m.foto.split('.').pop()!, `marca-${id}`);
}
