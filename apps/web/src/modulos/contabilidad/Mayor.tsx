import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { CuentaCtb } from '@ecovita/shared';
import { Autocompletar, BarraLista, Boton, Cargando, Celda, CampoControl, CeldaTitulo, Fecha, Fila, Lista, Tabla, TarjetasCifra, toast } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { SUB } from '../tesoreria/clases';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Contabilidad › Mayor (fin-8a): eliges una cuenta (o un grupo, que suma sus subcuentas) y el rango;
 * saldo inicial, cada movimiento con su saldo corrido según la naturaleza, totales y saldo final; cada línea abre su
 * asiento. CSV a la bitácora. URL: ?cuenta ?desde ?hasta.
 */
const COLS = '9rem minmax(14rem, 2fr) 9rem 9rem 10rem';

export function Mayor() {
  const [sp, setSp] = useSearchParams(), ir = useNavigate(), cuenta = Number(sp.get('cuenta')) || 0;
  const hasta = sp.get('hasta') ?? api.hoy(), desde = sp.get('desde') ?? `${hasta.slice(0, 7)}-01`;
  const cuentas = useConsulta('/api/contabilidad/cuentas', api.cuentas).datos?.items ?? [];
  const [txt, setTxt] = useState(''), [oc, setOc] = useState(false);
  const k = api.claveMayor(cuenta, desde, hasta), { datos: m, error } = useConsulta(k, () => api.mayor(k), { mantener: true, activa: cuenta > 0 });
  const poner = (c: Record<string, string | number>) => { const n = new URLSearchParams(sp); n.set('tab', 'mayor'); for (const [a, v] of Object.entries(c)) n.set(a, String(v)); setSp(n, { replace: true }); };
  const csv = async () => { setOc(true); try { await api.bajarMayor(cuenta, desde, hasta); } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); } };
  const elegida = cuentas.find((c) => c.id === cuenta);
  const rojo = (v: number) => cn(v < 0 && 'text-destructive-texto');
  return (
    <>
      {m && cuenta > 0 && <TarjetasCifra etiqueta="Saldos" cifras={[
        { icono: 'flag', etiqueta: 'Saldo inicial', valor: api.dinero(m.inicial), alerta: m.inicial < 0 }, { icono: 'plus', etiqueta: 'Debe', valor: api.dinero(m.debe) },
        { icono: 'minus', etiqueta: 'Haber', valor: api.dinero(m.haber) }, { icono: 'sigma', etiqueta: 'Saldo final', valor: api.dinero(m.final), alerta: m.final < 0 }]} />}
      <Lista etiqueta="Mayor de una cuenta">
        <BarraLista etiqueta="Cuenta y fechas">
          <div className="min-w-0 flex-1 basis-72"><CampoControl etiqueta="Cuenta">
            <Autocompletar<CuentaCtb> texto={txt || (elegida ? `${elegida.codigo} — ${elegida.nombre}` : '')} onTexto={setTxt} minimo={1} placeholder="Código o nombre de la cuenta" aria-label="Cuenta"
              buscar={async (q) => cuentas.filter((c) => `${c.codigo} ${c.nombre}`.toLowerCase().includes(q.toLowerCase())).slice(0, 12)}
              pintar={(c) => <span className="grid"><b>{c.codigo} — {c.nombre}</b><small className={SUB}>{c.movimiento ? c.tipo : `grupo · ${c.tipo}`}</small></span>} elegir={(c) => { setTxt(''); poner({ cuenta: c.id }); }} /></CampoControl></div>
          <Fecha className="w-full sm:w-48" etiqueta="Desde" max={hasta} valor={desde} onCambiar={(v) => v && poner({ desde: v })} />
          <Fecha className="w-full sm:w-48" etiqueta="Hasta" min={desde} valor={hasta} onCambiar={(v) => v && poner({ hasta: v })} />
          <Boton variante="ghost" icono="download" ocupado={oc} disabled={!m} onClick={() => void csv()}>Exportar CSV</Boton>
        </BarraLista>
        {!cuenta ? <Vacio icono="library" titulo="Elige una cuenta" detalle="Verás todos sus movimientos con el saldo día por día. Un grupo (p. ej. «Bancos») suma todas sus subcuentas." />
          : error && !m ? <Vacio caso="error" titulo="No se pudo cargar el mayor" detalle={String(error)} />
            : !m ? <Cargando clase="p-4" /> : !m.movs.length ? <Vacio titulo="Sin movimientos en estas fechas" detalle={`Saldo de ${api.dinero(m.final)} al ${api.fd(m.hasta)}.`} />
              : <Tabla etiqueta={`Mayor de ${m.cuenta.nombre}`} cols={COLS} acciones={false} cabeceras={['Fecha', 'Asiento', { texto: 'Debe', num: true }, { texto: 'Haber', num: true }, { texto: 'Saldo', num: true }]}>
                {m.movs.map((x, i) => <Fila key={`${x.asiento_id}-${i}`} onAbrir={() => ir(`/contabilidad?tab=asientos&ver=${x.asiento_id}`)}>
                  <CeldaTitulo><b>{api.fd(x.fecha)}</b></CeldaTitulo>
                  <Celda etiqueta="Asiento"><button type="button" className="ck-link text-left font-bold" onClick={() => ir(`/contabilidad?tab=asientos&ver=${x.asiento_id}`)}>{x.numero}</button><small className={SUB}>{x.descripcion}</small></Celda>
                  <Celda etiqueta="Debe" num><span>{x.debe ? api.dinero(x.debe) : '—'}</span></Celda>
                  <Celda etiqueta="Haber" num><span>{x.haber ? api.dinero(x.haber) : '—'}</span></Celda>
                  <Celda etiqueta="Saldo" num><b className={rojo(x.saldo)}>{api.dinero(x.saldo)}</b></Celda>
                </Fila>)}
              </Tabla>}
      </Lista>
    </>
  );
}
