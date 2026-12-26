import type { ReactNode } from 'react';
import { FILTROS_RS0 } from '@ecovita/shared';
import { BotonIcono, Cargando, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila, Lista, Seccion, Tabla, confirmar, nf, toast } from '@/kit';
import { Conteo, Insignia } from '@/components/ecognia/Insignias';
import { invalidar, useConsulta } from '@/lib/consulta';
import { anular, claveEmitidos, emitidos } from './api';
import { descargarPdfRs } from './pdf/descargar';
// Reporte de salud está fuera del CSS inicial (@source not): esta pieza también se abre desde la ficha de la empresa
import '@/estilos/modulos-propios.css';

/**
 * «Reportes emitidos» (M6): los últimos 50 (de la empresa filtrada o de todas) con su código, modo, evaluados e índice;
 * descargar el PDF firmado, enviarlo a la empresa (M10) o anularlo con motivo (su QR pasa a «anulado»).
 */
const COLS = 'minmax(10rem, 1.2fr) minmax(8rem, 1.3fr) 5.5rem minmax(7rem, .9fr) minmax(8rem, 1fr) 8rem';

export function EmitidosRs({ empresa, titulo, puedeCorreo, enviar, vacio }: {
  empresa: number; titulo: string; puedeCorreo: boolean; enviar: (id: number, codigo: string) => void;
  /** Qué mostrar si no hay reportes (en la ficha de la empresa; en el Reporte de salud la sección no sale). */
  vacio?: ReactNode;
}) {
  const k = claveEmitidos(empresa);
  const { datos: l } = useConsulta(k, () => emitidos(k));
  if (!l) return vacio ? <Cargando n={2} /> : null;
  if (!l.length) return vacio ?? null;
  const anularlo = async (id: number, codigo: string) => {
    const r = await confirmar({ title: `¿Anular el reporte ${codigo}?`, icon: 'warning', input: 'text', inputPlaceholder: 'Motivo (queda en la bitácora)', confirmButtonText: 'Anular',
      text: 'Su QR mostrará que fue anulado. No se puede deshacer.', inputValidator: (v: string) => (v.trim().length < 5 ? 'Escribe el motivo (al menos 5 caracteres).' : null) });
    if (!r.isConfirmed) return;
    try { toast('ok', (await anular(id, String(r.value))).mensaje); invalidar(k); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <Seccion ico="file-badge" titulo={titulo} extra={<Conteo>{nf(l.length)}</Conteo>}>
      <Lista etiqueta={titulo}>
        <Tabla etiqueta="Reportes emitidos" cols={COLS} cabeceras={['Reporte', 'Empresa', { texto: 'Evaluados', num: true }, 'Índice', 'Firma']}>
          {l.map((x) => (
            <Fila key={x.id} clase={x.anulado ? 'opacity-60' : undefined}>
              <CeldaPrincipal nombre={<Codigo>{x.codigo}</Codigo>} detalle={`${x.fecha.split(' ')[0]!.split('-').reverse().join('/')} · ${x.modo === 'empresa' ? 'Para la empresa' : 'Interno'}`} />
              <Celda etiqueta="Empresa" clase="wrap-break-word">{x.empresa ?? 'Varias empresas'}</Celda>
              <Celda etiqueta="Evaluados" num>{nf(x.total)}</Celda>
              <Celda etiqueta="Índice">{x.indice ? `${x.indice.valor} · ${x.indice.nivel}` : '—'}</Celda>
              <Celda etiqueta="Firma">{x.anulado ? <Insignia tono="peligro" icono="ban">Anulado</Insignia> : x.medico || '—'}</Celda>
              <CeldaAcciones>
                {!x.anulado && <BotonIcono icono="download" etiqueta={`Descargar ${x.codigo}`} onClick={() => void descargarPdfRs(FILTROS_RS0, x.id).catch((e: Error) => toast('error', e.message))} />}
                {!x.anulado && puedeCorreo && x.modo === 'empresa' && <BotonIcono icono="send" etiqueta={`Enviar ${x.codigo} a la empresa`} onClick={() => enviar(x.id, x.codigo)} />}
                {!x.anulado && <BotonIcono icono="ban" tono="danger" etiqueta={`Anular ${x.codigo}`} onClick={() => void anularlo(x.id, x.codigo)} />}
              </CeldaAcciones>
            </Fila>))}
        </Tabla>
      </Lista>
    </Seccion>
  );
}
