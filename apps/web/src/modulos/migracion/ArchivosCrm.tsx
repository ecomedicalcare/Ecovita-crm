import { useRef, useState } from 'react';
import { Boton, Icono, confirmar, nf, toast } from '@/kit';
import { api, descargarArchivo } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { Seccion } from '../pacientes/Seccion';

/**
 * des-1 · Archivos del CRM viejo → carpeta propia de Ecognia (docs/plan-desvincular-crm.md). Copia por lotes hasta que no
 * queda nada, desde la carpeta uploads/ copiada por FTP a «_crm» (sirve para todo) o descargando del CRM (solo lo público).
 * No cambia todavía lo que ven las pantallas: eso es des-2.
 */
const B = '/api/migracion/archivos';
interface FuenteEstado { clave: string; titulo: string; sub: string; existe: boolean; total: number; pendientes: number; copiados: number; faltantes: number; rechazados: number }
interface Estado { fuentes: FuenteEstado[]; archivosUnicos: number; megas: number; carpeta: string; web: boolean }
interface Lote { copiados: number; reusados: number; faltantes: number; rechazados: number; quedan: boolean }

export function ArchivosCrm() {
  const { datos: d, recargar } = useConsulta(B, () => api<Estado>(B));
  const [corriendo, setCorriendo] = useState<string | null>(null), [avance, setAvance] = useState<Lote | null>(null), [todas, setTodas] = useState(false);
  const parar = useRef(false);
  const pend = d?.fuentes.reduce((t, f) => t + f.pendientes, 0) ?? 0;
  const sinCopiar = d?.fuentes.reduce((t, f) => t + f.faltantes + f.rechazados, 0) ?? 0;

  const copiar = async (fuente: 'carpeta' | 'web') => {
    const txt = fuente === 'carpeta' ? `Se leen los archivos de ${d?.carpeta ?? '_crm'} (la carpeta uploads/ del CRM copiada por FTP).`
      : 'Se descargan del CRM. Lo clínico (PACS, médico-legales, certificados, recetas, gastos) está cerrado a la web y quedará como faltante.';
    if (!(await confirmar({ title: '¿Copiar los archivos del CRM?', text: `${txt} Nada del CRM se cambia ni se borra, y las pantallas siguen igual hasta des-2.`, icon: 'question', confirmButtonText: 'Copiar' })).isConfirmed) return;
    setCorriendo(fuente); parar.current = false;
    const t: Lote = { copiados: 0, reusados: 0, faltantes: 0, rechazados: 0, quedan: true };
    try {
      while (t.quedan && !parar.current) {
        const r = await api<Lote>(B, { method: 'POST', body: JSON.stringify({ accion: 'copiar', fuente }) });
        t.copiados += r.copiados; t.reusados += r.reusados; t.faltantes += r.faltantes; t.rechazados += r.rechazados; t.quedan = r.quedan;
        setAvance({ ...t });
        if (!r.copiados && !r.reusados && !r.faltantes && !r.rechazados) break;
      }
      toast(t.faltantes || t.rechazados ? 'warn' : 'ok', `Listo: ${nf(t.copiados)} copiados, ${nf(t.reusados)} repetidos, ${nf(t.faltantes)} faltantes, ${nf(t.rechazados)} rechazados.`);
    } catch (e) {
      toast('error', (e as Error).message);
    } finally {
      setCorriendo(null);
      await recargar();
    }
  };
  const reintentar = async () => {
    try { const r = await api<{ enCola: number }>(B, { method: 'POST', body: JSON.stringify({ accion: 'reintentar' }) }); toast('ok', `${nf(r.enCola)} archivos vuelven a la cola.`); }
    catch (e) { toast('error', (e as Error).message); }
    await recargar();
  };

  if (!d) return null;
  const conAlgo = d.fuentes.filter((f) => f.total || f.copiados || f.faltantes || f.rechazados), filas = todas ? d.fuentes : conAlgo;
  return (
    <Seccion ico="folder-open" titulo="Archivos del CRM"
      extra={<div className="ck-sec__end mg-arch__acc">
        {corriendo ? <Boton tamano="sm" variante="ghost" icono="circle-stop" onClick={() => { parar.current = true; }}>Detener</Boton> : <>
          <Boton tamano="sm" variante="primary" icono="folder-open" disabled={!pend} onClick={() => void copiar('carpeta')}>Copiar desde la carpeta</Boton>
          {d.web && <Boton tamano="sm" variante="soft" icono="download" disabled={!pend} onClick={() => void copiar('web')}>Descargar del CRM</Boton>}
          {sinCopiar > 0 && <Boton tamano="sm" variante="ghost" icono="rotate-ccw" onClick={() => void reintentar()}>Reintentar faltantes</Boton>}
          {sinCopiar > 0 && <Boton tamano="sm" variante="ghost" icono="file-down" onClick={() => void descargarArchivo(`${B}?csv=faltantes`, 'archivos-sin-copiar.csv')}>CSV de faltantes</Boton>}
        </>}
      </div>}>
      <p className="mg-ult mg-arch__nota"><Icono n="info" /> Copia fotos, firmas, sellos, logos, estudios, PDF e imágenes de PACS a la carpeta propia de Ecognia. Para lo clínico,
        copia por FTP la carpeta <code>uploads</code> del CRM dentro de <code>{d.carpeta}</code>. Ya hay {nf(d.archivosUnicos)} archivos distintos copiados ({nf(d.megas)} MB).</p>
      {avance && <p className="mg-ult is-ok"><Icono n={corriendo ? 'loader' : 'circle-check'} /> {corriendo ? 'Copiando…' : 'Última corrida:'} {nf(avance.copiados)} copiados · {nf(avance.reusados)} repetidos · {nf(avance.faltantes)} faltantes · {nf(avance.rechazados)} rechazados</p>}
      <div className="ck-card ck-tablecard">
        <div className="ck-tablewrap">
          <table className="ck-table mg-tabla">
            <thead><tr><th>Qué</th><th>Carpeta</th><th className="c-num">Con archivo</th><th className="c-num">Copiados</th><th className="c-num">Por copiar</th><th className="c-num">Sin copiar</th></tr></thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.clave} className="ck-row">
                  <td className="c-main"><b>{f.titulo}</b></td>
                  <td data-label="Carpeta"><code>{f.sub}/</code></td>
                  <td className="c-num" data-label="Con archivo">{f.existe ? nf(f.total) : <span className="ck-muted">Sin tabla</span>}</td>
                  <td className="c-num" data-label="Copiados">{nf(f.copiados)}</td>
                  <td className="c-num" data-label="Por copiar">{nf(f.pendientes)}</td>
                  <td className="c-num" data-label="Sin copiar">{f.faltantes + f.rechazados ? <b className="mg-mal">{nf(f.faltantes + f.rechazados)}</b> : '0'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filas.length && <p className="mg-ult mg-arch__nota"><Icono n="circle-check" /> No hay archivos del CRM en la base.</p>}
        </div>
      </div>
      {conAlgo.length < d.fuentes.length && <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm" onClick={() => setTodas(!todas)}>
        {todas ? 'Ver solo las que tienen archivos' : `Ver las ${d.fuentes.length} fuentes`}</button>}
    </Seccion>
  );
}
