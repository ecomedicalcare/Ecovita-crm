import { useState } from 'react';
import { APTITUD_EVAL, ESTADOS_EMPLEADO, type EmpresaEval, type ExtraEval, type FormEval, type PortalCertificado, type ValoresEval } from '@ecovita/shared';
import { BotonIcono, Celda, Filas, Icono, Paginacion, Vacio, fecha, nf, toast } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { useConsulta } from '@/lib/consulta';
import { Dato } from '../empresas/ficha/Salud';
import { certificado, claveEmpleados, empleados } from './api';

const TONO_EST: Record<string, string> = { neutro: '', info: 'info', aviso: 'warn', ok: 'ok', peligro: 'danger' };
const APT_CORTA: Record<string, string> = { apto: 'Apto', apto_restricciones: 'Con restricciones', pendiente: 'Pendiente', no_apto: 'No apto' };

/** El certificado se arma en el navegador con la misma pieza del CRM (documentoAptitud), solo con lo que manda el portal. */
async function bajarCertificado(id: number) {
  const [c, { bytesPdf, nombrePdf }, { guardar }] = await Promise.all([certificado(id), import('../evaluaciones/pdf/archivo'), import('../docmed/pdf/bytes')]);
  const d = aDoc(c);
  guardar(new Blob([(await bytesPdf(d, 'aptitud')) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), nombrePdf(d, 'aptitud'));
}
const aDoc = (c: PortalCertificado) => ({
  f: c.f as unknown as FormEval, v: c.v as unknown as ValoresEval, ex: c.ex as unknown as ExtraEval, motivo: c.motivo, unidad: 'kg' as const,
  empresa: c.empresa as unknown as EmpresaEval, dias: c.dias, ctx: c.ctx, previa: false,
});

/**
 * Empleados en el portal (empresas-7, plan-empresas §10 y §9): estado de atención, aptitud, restricciones y vigencia de
 * cada uno, sin ningún dato clínico, y su certificado de aptitud cuando está firmado.
 */
export function EmpleadosPortal() {
  const [q, setQ] = useState(''), [estado, setEstado] = useState(''), [area, setArea] = useState(''), [p, setP] = useState(1), [bajando, setBajando] = useState(0);
  const s = new URLSearchParams(Object.entries({ q: q.trim(), estado, area, p: p > 1 ? String(p) : '' }).filter(([, v]) => v));
  const { datos: l, error } = useConsulta(claveEmpleados(s), () => empleados(s), { mantener: true });
  const bajar = async (id: number) => {
    setBajando(id);
    try { await bajarCertificado(id); } catch (x) { toast('error', (x as Error).message); } finally { setBajando(0); }
  };
  const hay = !!(q || estado || area), k = l?.kpi;
  return (
    <div className="ck-apilado">
      {k && <section className="ck-card grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 lg:grid-cols-6" aria-label="Resumen de la nómina">
        <Dato n={nf(k.registrados)} t="Empleados" />
        <Dato n={k.cobertura == null ? '—' : `${k.cobertura} %`} t="Con evaluación al día" />
        <Dato n={nf(k.aptos)} t="Aptos" tono="text-ok-texto" />
        <Dato n={nf(k.restricciones)} t="Con restricciones" tono="text-aviso-texto" />
        <Dato n={nf(k.vencidos)} t="Vencidos" tono={k.vencidos ? 'text-destructive-texto' : ''} />
        <Dato n={nf(k.por_vencer_30)} t="Vencen en 30 días" />
      </section>}
      <section className="ck-card ck-lista">
        <div className="ck-lista__tools">
          <div className="ck-search min-w-0 flex-1 basis-56"><Icono n="search" />
            <input type="search" className="ck-input" placeholder="Empleado, documento, cargo o área…" value={q} onChange={(x) => { setQ(x.target.value); setP(1); }} aria-label="Buscar empleado" /></div>
          {!!l?.areas.length && <select className="ck-select min-w-0 max-xs:w-full" aria-label="Área" value={area} onChange={(x) => { setArea(x.target.value); setP(1); }}>
            <option value="">Todas las áreas</option>{l.areas.map((a) => <option key={a}>{a}</option>)}</select>}
        </div>
        <div className="flex flex-wrap gap-1.5 px-1" role="group" aria-label="Estado de atención">
          <Chip seleccionado={!estado} contador={k?.registrados} onClick={() => { setEstado(''); setP(1); }}>Todos</Chip>
          {ESTADOS_EMPLEADO.map(([c, t]) => <Chip key={c} seleccionado={estado === c} contador={k?.por_estado[c]} onClick={() => { setEstado(estado === c ? '' : c); setP(1); }}>{t}</Chip>)}
        </div>
        {error ? <Vacio error icono="circle-x" titulo="No se pudieron cargar los empleados" detalle={String(error)} />
          : !l ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
          : !l.filas.length ? <Vacio icono={hay ? 'search-x' : 'hard-hat'} titulo={hay ? 'Nadie con ese filtro' : 'Sin empleados todavía'}
              detalle={hay ? 'Cambia la búsqueda o quita los filtros.' : 'Envía tu nómina en la pestaña «Nómina» y la clínica la carga.'} />
          : <>
            <Filas etiqueta="Empleados" cols="minmax(13rem, 2fr) minmax(9rem, 1.1fr) minmax(7rem, .8fr) minmax(9rem, 1fr) minmax(7rem, .8fr) 4.5rem"
              cabeceras={['Empleado', 'Cargo y área', 'Estado', 'Aptitud', 'Vigencia']}>
              {l.filas.map((e) => { const est = ESTADOS_EMPLEADO.find(([c]) => c === e.estado)!, a = APTITUD_EVAL.find(([c]) => c === e.aptitud);
                return (
                  <div key={e.id} role="row" className="ck-fila">
                    <div className="ck-fila__main ck-rec" role="cell"><div className="ck-rec__t"><span className="ck-rec__name">{e.nombre}</span>
                      <span className="ck-rec__sub"><span className="ck-code">{e.documento || '—'}</span></span></div></div>
                    <Celda etiqueta="Cargo y área"><b className="font-semibold">{e.cargo || '—'}</b>{e.area && <small>{e.area}</small>}</Celda>
                    <Celda etiqueta="Estado"><span className={`ck-tag ck-tag--${TONO_EST[est[2]]}`}>{est[1]}</span>{e.ultima && <small>{fecha(e.ultima)}</small>}</Celda>
                    <Celda etiqueta="Aptitud">{a ? <span className={`ck-tag ck-tag--${a[2]}`}>{APT_CORTA[a[0]]}</span> : '—'}
                      {e.restricciones && <small className="wrap-anywhere">{e.restricciones}</small>}</Celda>
                    <Celda etiqueta="Vigencia"><span className="tabular-nums">{e.vence ? fecha(e.vence) : '—'}</span></Celda>
                    <div className="ck-fila__acts" role="cell">
                      {e.certificado && <BotonIcono icono={bajando === e.certificado ? 'loader' : 'download'} etiqueta={`Descargar el certificado de aptitud de ${e.nombre}`}
                        onClick={() => void bajar(e.certificado!)} />}
                    </div>
                  </div>); })}
            </Filas>
            {l.total > l.porPagina && <Paginacion pagina={p} paginas={Math.ceil(l.total / l.porPagina)} total={l.total} desde={(p - 1) * l.porPagina + 1}
              hasta={Math.min(p * l.porPagina, l.total)} onIr={setP} />}
          </>}
      </section>
    </div>
  );
}
