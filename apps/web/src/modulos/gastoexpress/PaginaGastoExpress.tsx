import { useRef } from 'react';
import { Boton, BotonEnlace, BotonIcono, CabeceraPagina, Cargando, Icono, ListaBarras, Pagina, Tarjeta, confeti, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { NOTA, RENGLONES, SUB, TITULO } from '../tesoreria/clases';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { hayDictado } from './captura';
import { CapaEscaneo, ModalTexto, ModalVoz } from './Capturas';
import { HojaGasto } from './HojaGasto';
import { Reglas } from './Reglas';
import { useFlujo } from './useFlujo';
import '@/estilos/modulos-propios.css';

/**
 * Gasto Express (fin-7b2): lo gastado este mes contra el anterior, tres formas de registrar un
 * gasto (foto del comprobante o PDF, dictar, escribir), los últimos gastos, este mes por concepto y las reglas. La foto se
 * guarda privada y sin GPS; el gasto pagado descuenta su caja o banco y hace su asiento como en Tesorería.
 */
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short' });
const VIA: Record<string, [string, string]> = { foto: ['camera', 'Foto'], voz: ['mic', 'Dictado'], texto: ['keyboard', 'Escrito'], ecognia: ['receipt', 'Tesorería'], manual: ['receipt', 'Manual'] };

export default function PaginaGastoExpress() {
  const { datos: r, error, recargar } = useConsulta(api.CLAVE, api.resumen, { mantener: true });
  const camara = useRef<HTMLInputElement>(null), galeria = useRef<HTMLInputElement>(null);
  const fl = useFlujo((numero, mensaje) => { toast('ok', `${numero}: ${mensaje}`); confeti(); void recargar(); });
  const elegir = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void fl.foto(f); };
  const dif = r && r.mes.ant > 0 ? Math.round(((r.mes.t - r.mes.ant) / r.mes.ant) * 100) : null;
  const ia = r ? (r.ia_foto || r.ia_texto ? `IA: ${r.ia_foto === 'gemini' || r.ia_texto === 'gemini' ? 'Gemini' : 'Claude'} · ${Math.max(0, r.tope - r.usadas_hoy)} lecturas hoy` : 'Sin IA: se lee en tu teléfono') : '';
  const { capa } = fl;
  const CTA = 'flex min-h-12 cursor-pointer items-center gap-4 text-left transition duration-200 hover:border-primary active:scale-98 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring animable:hover:-translate-y-0.5';
  return (
    <Pagina>
      <CabeceraPagina icono="zap" titulo="Gasto Express" sub="Registra un gasto con una foto, tu voz o una línea, y se clasifica solo."
        acciones={<BotonEnlace href="/tesoreria?tab=gastos" icono="list">Todos los gastos</BotonEnlace>} />
      {error && !r ? <Tarjeta><Vacio caso="error" titulo="No se pudo cargar Gasto Express" detalle={String(error)} onReintentar={recargar} /></Tarjeta> : <>
        <Tarjeta aria-label="Gastado este mes" clase="grid gap-2">
          <small className="text-xs font-bold tracking-wide text-muted-foreground uppercase">Gastado este mes</small>
          <b className="text-4xl leading-tight font-extrabold tabular-nums">{r ? api.dinero(r.mes.t) : '—'}</b>
          <div className="flex min-h-6 flex-wrap gap-2">
            {dif !== null && <Insignia tono={dif > 0 ? 'aviso' : 'ok'} icono={dif > 0 ? 'trending-up' : 'trending-down'}>{dif > 0 ? '+' : ''}{dif}% que a esta altura del mes pasado</Insignia>}
            {r && <Insignia>{r.mes.n} gasto{r.mes.n === 1 ? '' : 's'}</Insignia>}
            {ia && <Insignia icono="sparkles">{ia}</Insignia>}
          </div>
          {r && !r.diario_listo && <Aviso tono="aviso">Falta elegir el diario de gastos en Configuraciones › Contabilidad: los gastos se guardan, pero sin asiento.</Aviso>}
        </Tarjeta>
        {/* Mientras carga se ve ya el bloque de captura (sin saltos al llegar los datos); sin permiso se quita */}
        {(!r || r.puede_crear) && <section className="grid grid-cols-1 gap-4 xs:grid-cols-2 md:grid-cols-gx-captura" aria-label="Registrar un gasto">
          <Tarjeta como="button" type="button" clase={cn(CTA, 'xs:col-span-2 md:col-span-1')} onClick={() => camara.current?.click()}>
            <span className="grid size-12 flex-none place-items-center rounded-lg gx-boton-vivo [&>svg]:size-5"><Icono n="camera" /></span><span className="grid min-w-0 gap-1"><b>Foto del comprobante</b><small className={SUB}>Factura, recibo o voucher · también PDF</small></span></Tarjeta>
          <Tarjeta como="button" type="button" clase={CTA} onClick={() => fl.setCapa(hayDictado() ? 'voz' : 'texto')}>
            <CajaIcono icono="mic" tamano="lg" /><span className="grid min-w-0 gap-1"><b>Dictar</b><small className={cn(SUB, 'max-xs:hidden')}>«Gasté 1,500 en gasolina»</small></span></Tarjeta>
          <Tarjeta como="button" type="button" clase={CTA} onClick={() => fl.setCapa('texto')}>
            <CajaIcono icono="keyboard" tamano="lg" /><span className="grid min-w-0 gap-1"><b>Escribir</b><small className={cn(SUB, 'max-xs:hidden')}>Una línea basta</small></span></Tarjeta>
          <p className={cn(NOTA, 'col-span-full flex-wrap items-center')}><Icono n="shield-check" /> La foto se guarda sin la ubicación GPS y solo la ve quien tiene permiso.
            <Boton variante="ghost" tamano="sm" icono="image" onClick={() => galeria.current?.click()}>Elegir de la galería</Boton><Boton variante="ghost" tamano="sm" icono="pencil" onClick={fl.manual}>Llenar a mano</Boton></p>
          <input ref={camara} type="file" accept="image/*,application/pdf" capture="environment" hidden onChange={elegir} />
          <input ref={galeria} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" hidden onChange={elegir} />
        </section>}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Tarjeta aria-labelledby="gx-ult-t" apilada clase="min-w-0">
            <h2 className={TITULO} id="gx-ult-t"><Icono n="history" /> Últimos gastos</h2>
            {!r ? <Cargando /> : !r.ultimos.length ? <p className={NOTA}>Aún no hay gastos. Toma la foto del primero.</p>
              : <ul className={RENGLONES}>{r.ultimos.map((g) => { const [ic, t] = VIA[g.via] ?? VIA.manual!; return (
                <li key={g.id} className="flex min-w-0 flex-wrap items-center gap-2 rounded-lg border border-border p-2">
                  <span title={t}><CajaIcono icono={ic} /></span>
                  <span className="grid min-w-0 flex-1 basis-40"><b className="truncate">{g.proveedor || g.concepto || 'Gasto'}</b><small className={cn(SUB, 'truncate')}>{g.numero} · {fd(g.fecha)}{g.concepto && g.proveedor ? ` · ${g.concepto}` : ''}</small></span>
                  <span className="grid text-right max-xs:basis-full max-xs:text-left"><b className="whitespace-nowrap tabular-nums">{api.dinero(g.total)}</b><small className={g.estado === 'pendiente' ? 'text-xs text-aviso-texto' : SUB}>{g.estado === 'pagado' ? (g.contab ? 'Pagado · contabilizado' : 'Pagado') : g.estado === 'anulado' ? 'Anulado' : 'Por pagar'}</small></span>
                  {g.foto && <BotonIcono icono="image" etiqueta={`Ver el comprobante de ${g.numero}`} onClick={() => void api.verComprobante(g.id).catch((e: Error) => toast('warn', e.message))} />}
                </li>); })}</ul>}
          </Tarjeta>
          <Tarjeta aria-labelledby="gx-con-t" apilada clase="min-w-0">
            <h2 className={TITULO} id="gx-con-t"><Icono n="chart-bar" /> Este mes por concepto</h2>
            {!r ? <Cargando n={2} /> : <ListaBarras etiqueta="Gastado este mes por concepto" vacio="Sin gastos este mes." filas={r.por_concepto.map((x) => ({ clave: x.k, etiqueta: x.k, n: x.t, texto: api.dinero(x.t) }))} />}
          </Tarjeta>
          {r && <Reglas conceptos={r.conceptos} puede={r.puede_reglas} />}
        </div>
      </>}
      {capa === 'voz' && <ModalVoz onCerrar={() => fl.cerrar()} onListo={(t) => void fl.texto(t, 'voz')} />}
      {capa === 'texto' && <ModalTexto onCerrar={() => fl.cerrar()} onListo={(t) => void fl.texto(t, 'texto')} />}
      {capa && typeof capa === 'object' && 'escaneo' in capa && <CapaEscaneo paso={capa.escaneo} miniatura={fl.mini} pdf={fl.pdf} avance={fl.avance} onCancelar={() => fl.cerrar()} />}
      {capa && typeof capa === 'object' && 'hoja' in capa && r && <HojaGasto r={r} lectura={capa.hoja} via={capa.via} miniatura={fl.mini} onCerrar={fl.terminar}
        onOtraFoto={capa.via === 'foto' ? () => { fl.cerrar(); camara.current?.click(); } : undefined} />}
    </Pagina>
  );
}
