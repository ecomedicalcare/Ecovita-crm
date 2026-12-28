import { Suspense, lazy, useEffect, useState } from 'react';
import { AccionesCabecera, BarraHerramientas, Boton, BotonEnlace, BotonIcono, CabeceraPagina, Campo, CampoNumero, Cargando, Celda, CeldaAcciones, CeldaTitulo, confirmar, Fila, Icono, Lista, Pagina, Seleccion, Tabla, Tarjeta, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { imprimirCierreCaja } from './ticketCierre';
import { useAuth } from '@/auth/AuthContext';
import { precargar, useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { Pendientes } from './Pendientes';
import { PorFacturar } from './PorFacturar';
import { TurnoVivo } from './TurnoVivo';
import { SUB, TITULO } from '../clases';
import { colsCaja } from './columnas';
import '@/estilos/modulos-propios.css';

/**
 * Ventas › Caja (fin-4c): abrir el turno con el fondo, ver en vivo lo cobrado por método y los cobros del turno,
 * cerrar con el arqueo (billetes y monedas) y el historial de turnos cerrados; quien puede anular facturas los reabre.
 */
const fh = (f: string) => new Date(f).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' });

// Parte B · M4: el cierre (con su conteo de billetes) se carga al abrirlo
const ModalCierre = lazy(() => import('./ModalCierre').then((x) => ({ default: x.ModalCierre })));

export default function PaginaCaja() {
  const { puede } = useAuth(), { datos: d, error: eD, recargar } = useConsulta(api.claveCaja, api.caja, { mantener: true, cadaMs: 30_000 });
  useEffect(() => { const k = api.clavePorFacturar('pendientes'); precargar(k, () => api.porFacturar(k)); }, []); // LAT-017: «Por facturar» junto con la caja, no después
  const [cajaF, setCajaF] = useState(0), [fondo, setFondo] = useState(''), [notas, setNotas] = useState(''), [oc, setOc] = useState(false), [cerrar, setCerrar] = useState(false);
  const [contar, setContar] = useState<{ id: number; numero: string; fondo: number } | null>(null);
  const abrir = async () => { setOc(true); try { toast('ok', (await api.abrirCaja(Number(fondo || d?.ajustes.fondo_sugerido || 0), notas, cajaF || (d?.cajas?.length === 1 ? d.cajas[0]!.id : null))).mensaje); setNotas(''); recargar(); } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); } };
  const reabrir = async (id: number, n: string) => {
    const r = await confirmar({ title: `¿Reabrir la caja ${n}?`, input: 'text', inputPlaceholder: 'Motivo (obligatorio)', confirmButtonText: 'Reabrir', inputValidator: (v) => (String(v ?? '').trim().length < 5 ? 'Escribe el motivo.' : null) });
    if (r.isConfirmed) try { toast('ok', (await api.reabrirCaja(id, String(r.value))).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  const c = d?.mia, opera = puede('puede_crear_facturas');
  return (
    <Pagina>
      <CabeceraPagina icono="banknote" titulo="Caja" sub={c ? `Turno ${c.numero}${c.caja ? ` · ${c.caja}` : ''} abierto desde ${fh(c.abierta_en)}` : 'Abre tu turno para cobrar y ciérralo con el arqueo del efectivo.'}
        acciones={<AccionesCabecera celular={[{ ico: 'arrow-left', txt: 'Ventas', href: '/ventas' }]}><BotonEnlace href="/ventas" icono="arrow-left">Ventas</BotonEnlace>
          {c && opera && <Boton variante="primary" icono="lock" onClick={() => setCerrar(true)}>Cerrar turno</Boton>}</AccionesCabecera>} />
      {!d ? (eD ? <Vacio caso="error" titulo="No se pudo abrir la caja" detalle={eD} onReintentar={() => void recargar()} /> : <Cargando n={2} />) : <>
        {!c ? <Tarjeta aria-label="Abrir turno">
          <h2 className={TITULO}><Icono n="lock-open" /> Abrir turno de caja</h2>
          {d.ajustes.obligatoria && <p className={SUB}>En esta clínica hay que abrir caja para poder cobrar.</p>}
          <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-vt-abrir">
            {(d.cajas?.length ?? 0) > 1 && <Seleccion etiqueta="Caja física" valor={cajaF ? String(cajaF) : ''} placeholder="Elegir la caja…" onCambiar={(v) => setCajaF(Number(v))}
              opciones={d.cajas!.map((k) => ({ valor: String(k.id), etiqueta: k.nombre }))} />}
            <CampoNumero etiqueta="Fondo inicial (efectivo)" unidad="RD$" decimales min={0} valor={fondo} placeholder={String(d.ajustes.fondo_sugerido || 0)} onCambiar={setFondo} />
            <Campo etiqueta="Notas (opcional)" maxLength={500} value={notas} onChange={(e) => setNotas(e.target.value)} />
            {opera && <Boton variante="primary" icono="lock-open" ocupado={oc} onClick={() => void abrir()}>Abrir caja</Boton>}
          </div>
        </Tarjeta> : <TurnoVivo c={c} />}
        <Pendientes d={d} contar={setContar} recargar={recargar} />
        <PorFacturar />
        <Lista etiqueta="Turnos cerrados">
          <BarraHerramientas><h2 className={TITULO}><Icono n="history" /> Turnos cerrados</h2></BarraHerramientas>
          {!d.historial.length ? <Vacio icono="history" titulo="Sin turnos cerrados todavía" detalle="Cada turno que cierres queda aquí con su arqueo." />
            : <Tabla etiqueta="Turnos cerrados" cols={colsCaja} cabeceras={['Turno', { texto: 'Cobrado', num: true }, { texto: 'Efectivo esperado / contado', num: true }, 'Diferencia']}>
              {d.historial.map((h) => <Fila key={h.id}>
                <CeldaTitulo><b>{h.numero}</b><small className="whitespace-normal wrap-anywhere">{h.usuario} · {fh(h.abierta_en)} → {h.cerrada_en ? fh(h.cerrada_en) : ''}{h.caja ? ` · ${h.caja}` : ''}{h.recibido_por ? ` · recibió ${h.recibido_por}` : ''}{h.reabierta ? ' · reabierta' : ''}</small></CeldaTitulo>
                <Celda etiqueta="Cobrado" num><b>{api.dinero(h.totales?.total ?? 0)}</b><small className={SUB}>{h.totales?.cobros ?? 0} cobros</small></Celda>
                <Celda etiqueta="Efectivo" num><b>{api.dinero(h.esperado_efectivo ?? 0)} / {api.dinero(h.contado_efectivo ?? 0)}</b>{h.notas_cierre && <small className={`${SUB} whitespace-normal`}>{h.notas_cierre}</small>}</Celda>
                <Celda etiqueta="Diferencia"><Insignia tono={!h.diferencia ? 'ok' : Math.abs(h.diferencia) > d.ajustes.tolerada ? 'peligro' : 'aviso'}>{!h.diferencia ? 'Cuadró' : `${h.diferencia > 0 ? '+' : '−'}${api.dinero(Math.abs(h.diferencia))}`}</Insignia></Celda>
                <CeldaAcciones><BotonIcono icono="printer" etiqueta={`Imprimir el cierre ${h.numero} (ticket)`} onClick={() => void imprimirCierreCaja(h)} /><BotonIcono icono="file-text" etiqueta={`Imprimir el cierre ${h.numero} en carta`} onClick={() => void imprimirCierreCaja(h, true)} />{d.puede_reabrir && <Boton variante="ghost" tamano="sm" icono="lock-open" onClick={() => void reabrir(h.id, h.numero)}>Reabrir</Boton>}</CeldaAcciones>
              </Fila>)}
            </Tabla>}
        </Lista>
      </>}
      <Suspense fallback={null}>
      {cerrar && c && d && <ModalCierre c={c} ajustes={d.ajustes} onCerrar={(ok) => { setCerrar(false); if (ok) recargar(); }} />}
      {contar && d && <ModalCierre c={contar} ajeno ajustes={d.ajustes} onCerrar={(ok) => { setContar(null); if (ok) recargar(); }} />}
      </Suspense>
    </Pagina>
  );
}
