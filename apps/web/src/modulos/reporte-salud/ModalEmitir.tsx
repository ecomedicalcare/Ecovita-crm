import { useEffect, useState } from 'react';
import type { DatosRs, FiltrosRs } from '@ecovita/shared';
import { Apilado, Boton, BotonIcono, CampoArea, Icono, Modal, Rotulo, Seleccion, toast } from '@/kit';
import { APOYO } from './clases';
import { invalidar } from '@/lib/consulta';
import { emitir, type OpcionesRs } from './api';
import { descargarPdfRs } from './pdf/descargar';

/**
 * «Emitir reporte» (M5 + M6, reporte-salud-2): el médico revisa y edita las recomendaciones (agrega, quita, reescribe),
 * elige quién firma y emite. Queda guardado con código y QR de verificación, y se descarga el PDF firmado. Lo emitido se
 * puede enviar a la empresa (M10) o anular. En modo «Para la empresa» se emite lo anonimizado.
 */
export function ModalEmitir({ abierto, f, d, op, onCerrar, onEmitido }: {
  abierto: boolean; f: FiltrosRs; d: DatosRs; op: OpcionesRs; onCerrar: () => void; onEmitido: (id: number) => void;
}) {
  const [recs, setRecs] = useState<string[]>([]);
  const [medico, setMedico] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (abierto) setRecs(d.recomendaciones); }, [abierto, d.recomendaciones]);
  const poner = (i: number, v: string) => setRecs((a) => a.map((x, k) => (k === i ? v : x)));
  const listo = recs.map((x) => x.trim()).filter(Boolean);
  const emitirlo = async () => {
    setOcupado(true);
    try {
      const r = await emitir(f, medico, listo);
      invalidar('/api/reporte-salud/emitidos');
      await descargarPdfRs(f, r.id);
      toast('ok', `${r.mensaje} Se descargó el PDF firmado.`);
      onEmitido(r.id);
    } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Emitir reporte de salud" icono="file-badge" tamano="lg"
      subtitulo={f.modo === 'empresa' ? 'Para la empresa: anonimizado según la autorización de cada paciente.' : 'Interno: con nombres y diagnósticos. No es para la empresa.'}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="file-check-2" ocupado={ocupado} disabled={!listo.length} onClick={() => void emitirlo()}>Emitir y descargar</Boton></>}>
      <Apilado>
        <Seleccion etiqueta="Médico responsable que firma" valor={String(medico)} onCambiar={(v) => setMedico(Number(v) || 0)}
          ayuda="Sale su firma y su sello (los de su ficha en Médicos) y el QR de verificación."
          opciones={[{ valor: '0', etiqueta: 'Sin firma de médico' }, ...op.medicos.map((m) => ({ valor: String(m.id), etiqueta: `${m.sexo === 'F' ? 'Dra.' : 'Dr.'} ${m.nombre}` }))]} />
        <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
          <legend className="pb-2"><Rotulo>Recomendaciones para la empresa</Rotulo></legend>
          <ol className="m-0 grid list-none gap-2 p-0">
            {recs.map((r, i) => (
              <li key={i} className="flex items-start gap-2">
                <CampoArea className="min-w-0 flex-1" rows={2} maxLength={600} contador="cerca" value={r} aria-label={`Recomendación ${i + 1}`} onChange={(e) => poner(i, e.target.value)} />
                <BotonIcono icono="x" etiqueta={`Quitar la recomendación ${i + 1}`} onClick={() => setRecs((a) => a.filter((_, k) => k !== i))} />
              </li>))}
          </ol>
          {recs.length < 12 && <Boton tamano="sm" icono="plus" className="self-start" onClick={() => setRecs((a) => [...a, ''])}>Agregar recomendación</Boton>}
          <p className={APOYO}>Las automáticas salen de la prevalencia del filtro; revísalas con criterio clínico. Quedan guardadas con el reporte.</p>
        </fieldset>
        <p className={APOYO}><Icono n="info" /> {d.total} persona(s) evaluada(s) · índice {d.indice ? `${d.indice.valor} (${d.indice.nivel})` : '—'}. Al emitir se fija este resultado con su código.</p>
      </Apilado>
    </Modal>
  );
}
