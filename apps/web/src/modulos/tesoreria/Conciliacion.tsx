import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarraHerramientas, Boton, Cargando, Celda, CeldaPrincipal, Fecha, Fila, Icono, Lista, Tabla, Tarjeta } from '@/kit';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { NOTA, RENGLON, RENGLONES, SUB, TITULO } from './clases';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { ModalExtracto } from './ModalExtracto';

/**
 * Tesorería › Conciliación (fin-7d1): 1) con el banco — importar el extracto de cada cuenta y conciliarlo (pantalla de
 * trabajo aparte); 2) con la contabilidad — el saldo de cada caja/banco al corte contra su cuenta en el mayor, con los
 * motivos de cualquier diferencia (como la conciliación del CRM).
 */
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });

const COLS = 'minmax(13rem, 1.4fr) 9.5rem 9.5rem 9rem minmax(14rem, 1.6fr)';

export function Conciliacion() {
  const { puede } = useAuth(), editar = puede('puede_editar_contabilidad'), ir = useNavigate();
  const [hasta, setHasta] = useState(hoy()), [importar, setImportar] = useState<number | null>(null);
  const { datos: d, error, recargar } = useConsulta(`/api/tesoreria/conc_contable?hasta=${hasta}`, () => api.concContable(hasta), { mantener: true });
  const bancos = d?.items.filter((x) => x.tipo === 'banco') ?? [];
  return (
    <>
      <Tarjeta aria-labelledby="cc-banco" apilada>
        <h2 className={TITULO} id="cc-banco"><Icono n="landmark" /> Con el banco</h2>
        <p className={NOTA}>Exporta el extracto de tu banca en línea (CSV) e impórtalo: lo que coincide en monto y fecha se empareja solo; lo demás lo resuelves línea por línea.</p>
        {!d ? <Cargando n={2} /> : !bancos.length ? <p className={NOTA}>No hay cuentas de banco: créalas en la pestaña Cuentas.</p>
          : <ul className={RENGLONES}>{bancos.map((b) => (
            <li key={b.id} className={RENGLON}><span className="flex min-w-0 flex-1 basis-48 items-center gap-2"><CajaIcono icono="landmark" />
              <span className="grid min-w-0"><b>{b.nombre}</b><small className={SUB}>{b.ultima ? `Conciliado hasta el ${fd(b.ultima)}` : 'Nunca conciliado'} · saldo {api.dinero(b.saldo)}</small></span></span>
              <span className="flex flex-wrap gap-2"><Boton variante="ghost" tamano="sm" icono="history" onClick={() => ir(`/tesoreria/conciliacion?banco=${b.id}`)}>Historial</Boton>
                {editar && <Boton variante="primary" tamano="sm" icono="upload" onClick={() => setImportar(b.id)}>Importar extracto</Boton>}</span></li>))}</ul>}
      </Tarjeta>
      <Lista etiqueta="Conciliación con la contabilidad">
        <BarraHerramientas clase="flex-wrap justify-between"><h2 className={TITULO} id="cc-cont"><Icono n="scale" /> Con la contabilidad</h2>
          <Fecha etiqueta="Al corte del" className="sm:w-56" max={hoy()} valor={hasta} onCambiar={(v) => v && setHasta(v)} /></BarraHerramientas>
        <p className={cn(NOTA, 'px-4')}>El saldo de cada caja y banco contra el de su cuenta en el libro mayor. Si no coinciden, aquí ves por qué.</p>
        {error && !d ? <Vacio caso="error" titulo="No se pudo cargar la conciliación" detalle={String(error)} onReintentar={recargar} /> : !d ? <Cargando clase="p-4" />
          : !d.items.length ? <Vacio icono="scale" titulo="No hay cajas ni bancos" detalle="Créalos en la pestaña Cuentas." />
          : <Tabla etiqueta="Conciliación contable" cols={COLS} acciones={false} cabeceras={['Cuenta', { texto: 'Saldo en Tesorería', num: true }, { texto: 'Saldo contable', num: true }, 'Diferencia', 'Por qué']}>
            {d.items.map((x) => { const ok = x.diferencia !== null && Math.abs(x.diferencia) < 0.005, url = `/tesoreria/${x.tipo}/${x.id}`; return (
              <Fila key={`${x.tipo}${x.id}`} onAbrir={() => ir(url)}>
                <CeldaPrincipal inicio={<CajaIcono icono={x.tipo === 'banco' ? 'landmark' : 'coins'} tamano="lg" />} nombre={x.nombre} href={url} detalle={x.cuenta || 'Sin cuenta contable'} />
                <Celda etiqueta="Tesorería" num><b>{api.dinero(x.saldo)}</b></Celda>
                <Celda etiqueta="Contable" num><b>{x.contable === null ? '—' : api.dinero(x.contable)}</b></Celda>
                <Celda etiqueta="Diferencia">{x.diferencia === null ? <Insignia tono="aviso">Sin cuenta</Insignia>
                  : <Insignia tono={ok ? 'ok' : 'peligro'} icono={ok ? 'check' : 'triangle-alert'}>{ok ? 'Cuadra' : api.dinero(x.diferencia)}</Insignia>}</Celda>
                <Celda etiqueta="Por qué" clase="gap-1">{ok || x.diferencia === null ? <small className={SUB}>{x.diferencia === null ? 'Asígnale una cuenta contable.' : '—'}</small> : <>
                  {x.sin_asiento > 0 && <small className={SUB}>{x.sin_asiento} movimiento(s) a mano sin asiento ({api.dinero(x.sin_asiento_monto)}): contabilízalos.</small>}
                  {x.compartida > 0 && <small className={SUB}>La cuenta la comparte con {x.compartida} caja(s)/banco(s) más.</small>}
                  {x.asientos_sin_mov > 0 && <small className={SUB}>{x.asientos_sin_mov} asiento(s) tocan la cuenta sin movimiento aquí ({api.dinero(x.asientos_sin_mov_monto)}).</small>}
                  {Math.abs(x.diferencia - x.sin_asiento_monto + x.asientos_sin_mov_monto) >= 0.005 && <small className={SUB}>{api.dinero(x.diferencia - x.sin_asiento_monto + x.asientos_sin_mov_monto)} sin explicar: revisa el saldo inicial de la cuenta contable o de la caja/banco.</small>}</>}</Celda>
              </Fila>); })}
          </Tabla>}
      </Lista>
      {importar !== null && <ModalExtracto bancos={bancos.map((b) => ({ id: b.id, nombre: b.nombre }))} banco={importar} onCerrar={(id) => { setImportar(null); if (id) ir(`/tesoreria/conciliacion/${id}`); }} />}
    </>
  );
}
