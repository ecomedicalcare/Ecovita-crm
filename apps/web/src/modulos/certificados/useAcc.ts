import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { abrirCert, abrirTraducir } from './eventos';
import type { AccCert } from './menus';

/** Opciones del módulo + lo que piden la lista y el detalle (navegar, editar, renovar, traducir, ver la evaluación). */
export function useAccCert(): AccCert | null {
  const nav = useNavigate();
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones, { mantener: true });
  return useMemo(() => op ? {
    op, ir: (id) => nav(`/certificados/${id}`), editar: (id) => abrirCert({ modo: 'editar', id }), renovar: (id, numero) => abrirCert({ modo: 'renovar', id, numero }),
    traducir: abrirTraducir, // Evaluación médica ya está en Ecognia (auditoría etapa 0 H5)
    evaluacion: (pid, ev) => nav(ev ? `/evaluacion_medica/${ev}` : `/evaluacion_medica/nueva?paciente_id=${pid}`),
  } : null, [op, nav]);
}


/** Estado de la consulta de opciones, para mostrar «No se pudo cargar · Reintentar» en vez de un esqueleto eterno. */
export const useOpcEstado = () => useConsulta(api.CLAVE_OPC, api.opciones, { mantener: true });
