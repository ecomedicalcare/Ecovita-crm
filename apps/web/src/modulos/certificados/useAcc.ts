import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useConsulta } from '@/lib/consulta';
import { urlCrm } from '@/lib/crm';
import * as api from './api';
import { abrirCert, abrirTraducir } from './eventos';
import type { AccCert } from './menus';

/** Opciones del módulo + lo que piden la lista y el detalle (navegar, editar, renovar, traducir, ver la evaluación). */
export function useAccCert(): AccCert | null {
  const nav = useNavigate();
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones, { mantener: true });
  return useMemo(() => op ? {
    op, ir: (id) => nav(`/certificados/${id}`), editar: (id) => abrirCert({ modo: 'editar', id }), renovar: (id, numero) => abrirCert({ modo: 'renovar', id, numero }),
    traducir: abrirTraducir, // Evaluación médica sigue en el CRM hasta su ronda
    evaluacion: (pid, ev) => void window.open(urlCrm(ev ? `evaluacion-medica.php?modo=ver&id=${ev}` : `evaluacion-medica.php?paciente_id=${pid}`)!, '_blank', 'noopener'),
  } : null, [op, nav]);
}


/** Estado de la consulta de opciones, para mostrar «No se pudo cargar · Reintentar» en vez de un esqueleto eterno. */
export const useOpcEstado = () => useConsulta(api.CLAVE_OPC, api.opciones, { mantener: true });
