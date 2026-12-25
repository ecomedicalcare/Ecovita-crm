import { useCallback, useEffect, useState } from 'react';
import { proveedorIa, type MedicionIaPacs } from '@ecovita/shared';
import { Boton, Icono, MiniMedidor, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { api } from '@/lib/api';
import { Tarjeta } from '../empresa/piezas';

/**
 * ia-inf-4 (plan-informe-pacs §C4): «Medir con el banco de casos». Pasa los 30 casos ficticios por el proveedor y el
 * modelo guardados y muestra cuántos aprueba y por qué falla cada uno (medida inventada, lado, sección vacía…), para
 * comparar antes de cambiar de modelo. Corre en el servidor; aquí se consulta el avance cada 3 s.
 */
const fecha = (t: string | null) => (t ? t.slice(8, 10) + '/' + t.slice(5, 7) + ' ' + t.slice(11) : '');
const pct = (m: MedicionIaPacs) => (m.total ? Math.round((m.aprobados / m.total) * 100) : 0);

export function MedicionBanco({ bloqueado }: { bloqueado: string }) {
  const [lista, setLista] = useState<MedicionIaPacs[] | null>(null), [ocupado, setOcupado] = useState(false);
  const cargar = useCallback(() => api<MedicionIaPacs[]>('/api/pacs/ia_mediciones', { cache: 'no-store' }).then(setLista).catch(() => setLista([])), []);
  const corriendo = lista?.[0]?.estado === 'corriendo';
  useEffect(() => { void cargar(); }, [cargar]);
  useEffect(() => { if (!corriendo) return; const t = window.setInterval(() => void cargar(), 3000); return () => window.clearInterval(t); }, [corriendo, cargar]);
  const medir = async () => {
    setOcupado(true);
    try { const r = await api<{ msg: string }>('/api/pacs/ia_medir', { method: 'POST', body: '{}' }); toast('info', r.msg); await cargar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const ult = lista?.[0], antes = lista?.slice(1) ?? [];
  const fallos = ult?.resultados.filter((r) => !r.ok) ?? [];
  return (
    <Tarjeta icono="flask-conical" tinte="amber" titulo="Medir con el banco de casos" desc="30 casos ficticios, 15 tipos de estudio normales y con hallazgo; antes de cambiar de modelo">
      <p className="m-0 flex items-start gap-2 text-xs text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-3.5 [&>svg]:flex-none"><Icono n="info" />
        <span>Gasta 30 consultas del proveedor (no las del día de los médicos) y tarda unos minutos. Aprueba un caso si no inventa medidas, respeta el lado, llena las secciones y dice lo que el caso pide.</span></p>
      {bloqueado && <p className="m-0 text-xs text-muted-foreground">{bloqueado}</p>}
      <Boton className="self-start" variante="soft" icono="flask-conical" ocupado={ocupado} disabled={!!bloqueado || corriendo} onClick={() => void medir()}>{corriendo ? 'Midiendo…' : 'Medir ahora'}</Boton>
      {ult && (
        <section className="grid gap-4 rounded-xl border border-border p-4" aria-label="Última medición">
          <header className="flex flex-wrap items-center gap-4">
            <b className="text-2xl tabular-nums">{ult.aprobados}<span className="text-base font-normal text-muted-foreground"> de {ult.total}</span></b>
            <span className="grid min-w-40 flex-1 gap-1">
              <small className="text-xs text-muted-foreground">{proveedorIa(ult.proveedor).t} · {ult.modelo} · {fecha(ult.creado)}</small>
              <MiniMedidor valor={corriendo ? ult.hechos : ult.aprobados} total={ult.total} />
            </span>
            {ult.estado === 'corriendo' ? <Insignia tono="info" punto>Midiendo {ult.hechos} de {ult.total}</Insignia>
              : ult.estado === 'error' ? <Insignia tono="peligro">Interrumpida en {ult.hechos} de {ult.total}</Insignia>
                : <Insignia tono={pct(ult) >= 90 ? 'ok' : pct(ult) >= 70 ? 'aviso' : 'peligro'}>{pct(ult)} % aprobado</Insignia>}
          </header>
          {fallos.length > 0 && <ul className="m-0 grid list-none gap-2 p-0" aria-label="Casos que fallaron">
            {fallos.map((r) => (
              <li key={r.id} className="grid gap-1 rounded-lg bg-muted p-2 pl-4 text-sm">
                <span className="flex flex-wrap items-center gap-2"><b>{r.tipo}</b><Insignia tono="neutro">{r.clase === 'normal' ? 'Normal' : 'Con hallazgo'}</Insignia></span>
                <small className="text-xs text-muted-foreground">{r.error ? `Error del proveedor: ${r.error}` : r.fallas.map((f) => f.detalle).join(' · ')}</small>
              </li>))}
          </ul>}
          {ult.estado === 'lista' && !fallos.length && <p className="m-0 flex items-center gap-2 text-sm text-ok-texto [&>svg]:size-4"><Icono n="badge-check" />Aprobó los {ult.total} casos.</p>}
        </section>
      )}
      {antes.length > 0 && <ul className="m-0 grid list-none gap-1 p-0 text-xs text-muted-foreground" aria-label="Mediciones anteriores">
        {antes.map((m) => <li key={m.id} className="flex flex-wrap gap-2"><span className="tabular-nums">{fecha(m.creado)}</span><span>{proveedorIa(m.proveedor).t} · {m.modelo}</span>
          <b className="ml-auto text-foreground tabular-nums">{m.estado === 'lista' ? `${m.aprobados} de ${m.total}` : 'Interrumpida'}</b></li>)}
      </ul>}
    </Tarjeta>
  );
}
