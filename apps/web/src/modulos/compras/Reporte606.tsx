import { useState } from 'react';
import { BarraLista, Boton, Campo, Cargando, Celda, CeldaTitulo, Codigo, Fila, Icono, Lista, Tabla, TarjetasCifra, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { useConsulta } from '@/lib/consulta';
import { NOTA, SUB } from '../tesoreria/clases';
import * as api from './api';

/**
 * Formato 606 del mes: compras y gastos con NCF, cada fila con su tipo de bienes, montos, ITBIS (facturado, retenido, al
 * costo, por adelantar), ISR retenido y forma de pago, y lo que le falta. El TXT para la herramienta de la DGII lleva
 * solo las filas completas; descargarlo queda en la bitácora.
 */
const mesActual = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 7);
const mesTxt = (m: string) => new Date(`${m}-15T12:00`).toLocaleDateString('es-DO', { month: 'long', year: 'numeric' });
const COLS = 'minmax(10rem, 1.1fr) minmax(11rem, 1.4fr) 10rem 9rem 8rem 8rem minmax(9rem, 1fr)';

export function Reporte606() {
  const [mes, setMes] = useState(mesActual()), [oc, setOc] = useState(false);
  const { datos: r, error, recargar } = useConsulta(`/api/compras/r606?periodo=${mes}`, () => api.r606(mes), { mantener: true });
  const pend = r ? r.filas.length - r.listos : 0, t = r?.totales;
  const bajar = async () => { setOc(true); try { await api.bajarTxt606(mes); } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); } };
  return (
    <>
      <TarjetasCifra etiqueta={`606 de ${mesTxt(mes)}`} cifras={[
        { icono: 'list-checks', etiqueta: 'Registros listos', valor: r ? `${r.listos} de ${r.filas.length}` : '—' },
        { icono: 'receipt', etiqueta: 'Monto facturado', valor: t ? api.dinero(t.total ?? 0) : '—' },
        { icono: 'percent', etiqueta: 'ITBIS facturado', valor: t ? api.dinero(t.itbis ?? 0) : '—' },
        { icono: 'landmark', etiqueta: 'Retenido (ITBIS + ISR)', valor: t ? api.dinero((t.itbis_retenido ?? 0) + (t.isr_retenido ?? 0)) : '—' }]} />
      {pend > 0 && <Aviso tono="aviso">{pend} registro{pend === 1 ? '' : 's'} con pendientes: no entran en el TXT hasta corregirlos (ábrelos en Compras o en Tesorería › Gastos).</Aviso>}
      {r && !r.rnc_emisor && <Aviso tono="aviso">Falta el RNC de la clínica en Configuraciones › Mi empresa: sin él no se genera el TXT.</Aviso>}
      <Lista etiqueta={`606 de ${mesTxt(mes)}`}>
        <BarraLista etiqueta="Elegir el mes">
          <Campo etiqueta="Mes" type="month" className="sm:max-w-48" max={mesActual()} value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} />
          <Boton variante="primary" icono="download" className="self-end" ocupado={oc} disabled={!r || !r.listos} onClick={() => void bajar()}>Descargar TXT del 606</Boton>
        </BarraLista>
        {error && !r ? <Vacio caso="error" titulo="No se pudo cargar el 606" detalle={String(error)} onReintentar={recargar} />
          : !r ? <Cargando clase="p-4" />
            : !r.filas.length ? <Vacio icono="file-spreadsheet" titulo={`Sin compras con NCF en ${mesTxt(mes)}`}
              detalle="Si no hubo compras, la DGII igual pide enviar el 606 «sin movimiento» desde la Oficina Virtual." />
              : <Tabla etiqueta={`606 de ${mesTxt(mes)}`} cols={COLS} acciones={false}
                cabeceras={['Comprobante', 'Proveedor', 'Tipo · fechas', { texto: 'Monto', num: true }, { texto: 'ITBIS', num: true }, { texto: 'Retenido', num: true }, 'Estado']}>
                {r.filas.map((f) => (
                  <Fila key={`${f.origen}${f.id}`}>
                    <CeldaTitulo>{f.ncf ? <Codigo>{f.ncf}</Codigo> : <b>—</b>}<small className={SUB}>{f.origen === 'compra' ? 'Compra' : 'Gasto'} {f.numero}</small></CeldaTitulo>
                    <Celda etiqueta="Proveedor"><b>{f.proveedor || '—'}</b><small className={SUB}>{f.rnc || 'Sin RNC'}</small></Celda>
                    <Celda etiqueta="Tipo · fechas"><b>{f.tipo_bienes} · forma {f.forma}</b><small className={SUB}>{api.fd(f.fecha)}{f.fecha_pago ? ` · pagado ${api.fd(f.fecha_pago)}` : ''}</small></Celda>
                    <Celda etiqueta="Monto" num><b>{api.dinero(f.total)}</b><small className={SUB}>{f.servicios ? `Serv. ${api.dinero(f.servicios)}` : ''}{f.servicios && f.bienes ? ' · ' : ''}{f.bienes ? `Bienes ${api.dinero(f.bienes)}` : ''}</small></Celda>
                    <Celda etiqueta="ITBIS" num><b>{api.dinero(f.itbis)}</b><small className={SUB}>{f.itbis_costo ? 'al costo' : f.itbis ? 'por adelantar' : ''}</small></Celda>
                    <Celda etiqueta="Retenido" num><b>{api.dinero(f.itbis_retenido + f.isr_retenido)}</b>{f.isr_tipo && <small className={SUB}>ISR tipo {f.isr_tipo}</small>}</Celda>
                    <Celda etiqueta="Estado">{f.problemas.length ? <span title={f.problemas.join(' · ')} className="min-w-0"><Insignia tono="aviso" icono="triangle-alert" className="max-w-full truncate">{f.problemas[0]}</Insignia></span>
                      : <Insignia tono="ok" icono="check">Listo</Insignia>}</Celda>
                  </Fila>))}
              </Tabla>}
      </Lista>
      <p className={NOTA}><Icono n="info" /> Revisa el TXT con la herramienta de pre-validación de la DGII y con tu contador antes de enviarlo. Los gastos van como «trabajos y servicios» salvo que cambies su tipo.</p>
    </>
  );
}
