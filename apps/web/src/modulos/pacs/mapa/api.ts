import type { DatosMapa, RegionMapa, RespMapaPacs, SistemaVaso } from '@ecovita/shared';
import { api } from '@/lib/api';
import { enviar } from '../api';

/** map-2a · el mapa vascular del estudio por la API de PACS (map-1: mapa, mapa_crear, mapa_guardar, mapa_version). */
export const claveMapa = (id: number) => `/api/pacs/mapa?id=${id}`;
export const leerMapa = (k: string) => api<RespMapaPacs>(k, { cache: 'no-store' });
export const crearMapa = (estudioId: number, o: { region?: RegionMapa; sistemas: SistemaVaso[]; sinOrden?: boolean; fistula?: boolean }) =>
  enviar<{ ok: boolean; id: number; msg: string }>('mapa_crear', { estudio_id: estudioId, region: o.region, sistemas: o.sistemas, sin_orden: o.sinOrden === true, fistula: o.fistula === true });
/** Autoguardado: sin bitácora salvo `registrar` (al salir o al pasar al informe). */
export const guardarMapa = (estudioId: number, datos: DatosMapa, base: string, registrar = false) =>
  api<{ ok: boolean; base: string }>('/api/pacs/mapa_guardar', { method: 'POST', body: JSON.stringify({ estudio_id: estudioId, datos, base, registrar }) });
export const versionMapa = (estudioId: number, motivo: string) => enviar<{ ok: boolean; version: number; msg: string }>('mapa_version', { estudio_id: estudioId, motivo });
