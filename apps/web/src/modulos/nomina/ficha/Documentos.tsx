import { useRef, useState } from 'react';
import { TIPOS_DOC_EMPLEADO, nombreDe, type FichaEmpleado } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, confirmar, nf, toast } from '@/kit';
import { apiBlob, descargarArchivo } from '@/lib/api';
import { quitarDocumento, rutaDocumento, subirDocumento } from '../api';
import { APOYO, CAMPOS, TITULO } from '../clases';
import { dia } from '../textos';
import { Campo } from './FormDatos';

/**
 * Expediente privado del empleado (nom-1, plan §0.6): contrato, cédula, títulos, certificados y amonestaciones. Se suben a
 * la carpeta privada y se ven solo con la sesión (nunca un enlace público); cada vista o descarga queda en la bitácora.
 */
const MAX = 5 * 1024 * 1024;
const VISIBLES: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
const LI = 'flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-dashed border-border py-2 last:border-b-0';
const peso = (b: number) => (b > 1048576 ? `${nf(b / 1048576, 1)} MB` : `${nf(Math.max(1, Math.round(b / 1024)))} KB`);

const aBase64 = (file: File) => new Promise<string>((ok, mal) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(',')[1] ?? '');
  r.onerror = () => mal(new Error('No se pudo leer el archivo.'));
  r.readAsDataURL(file);
});

export function Documentos({ f, editar }: { f: FichaEmpleado; editar: boolean }) {
  const [tipo, setTipo] = useState('contrato');
  const [nombre, setNombre] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const archivo = useRef<HTMLInputElement>(null);
  const subir = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX) { toast('error', 'El archivo pasa de 5 MB.'); return; }
    setOcupado(true);
    try {
      const r = await subirDocumento({ empleado_id: f.datos.id, tipo, nombre: nombre.trim() || file.name.replace(/\.[^.]+$/, ''), b64: await aBase64(file) });
      toast('ok', r.mensaje); setNombre('');
    } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); if (archivo.current) archivo.current.value = ''; }
  };
  // La vista previa solo abre PDF e imágenes con su tipo fijo: un blob: hereda el origen del CRM y pierde el sandbox de la API.
  const ver = async (id: number, ext: string) => {
    const tipoFijo = VISIBLES[ext.toLowerCase()];
    if (!tipoFijo) { toast('info', 'Este tipo de archivo no se abre aquí: descárgalo.'); return; }
    try { const u = URL.createObjectURL(new Blob([await apiBlob(rutaDocumento(id))], { type: tipoFijo })); window.open(u, '_blank', 'noopener'); window.setTimeout(() => URL.revokeObjectURL(u), 60_000); }
    catch (e) { toast('error', (e as Error).message); }
  };
  const quitar = async (id: number, n: string) => {
    if (!(await confirmar({ title: `¿Quitar «${n}»?`, icon: 'warning', confirmButtonText: 'Quitar' })).isConfirmed) return;
    try { toast('ok', (await quitarDocumento(id)).mensaje); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <div className="ck-apilado">
      {editar && (
        <section className="ck-apilado" aria-label="Subir documento">
          <h3 className={TITULO}><Icono n="upload" /> Subir documento</h3>
          <div className={CAMPOS}>
            <Campo etiqueta="Tipo"><select className="ck-select w-full" value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {TIPOS_DOC_EMPLEADO.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Campo>
            <Campo etiqueta="Nombre"><input className="ck-input" maxLength={120} placeholder="Si lo dejas vacío, se usa el del archivo" value={nombre} onChange={(e) => setNombre(e.target.value)} /></Campo>
          </div>
          <input ref={archivo} type="file" className="sr-only" accept="application/pdf,image/png,image/jpeg,image/webp" aria-label="Archivo del documento"
            onChange={(e) => void subir(e.target.files?.[0])} />
          <Boton icono="paperclip" className="self-start" ocupado={ocupado} onClick={() => archivo.current?.click()}>Elegir archivo</Boton>
          <p className={APOYO}>PDF, PNG, JPG o WEBP de hasta 5 MB. Se guardan en privado: solo los ve quien tiene acceso a la nómina.</p>
        </section>
      )}
      {f.documentos.length ? <ul className="m-0 list-none p-0">{f.documentos.map((d) => (
        <li key={d.id} className={LI}>
          <span className="flex min-w-0 items-center gap-2"><Icono n={d.ext === 'pdf' ? 'file-text' : 'image'} />
            <span className="min-w-0"><b>{d.nombre}</b> · {nombreDe(TIPOS_DOC_EMPLEADO, d.tipo)}<small className="block text-muted-foreground">
              {dia(d.fecha)} · {peso(d.bytes)}{d.por && ` · ${d.por}`}</small></span></span>
          <span className="flex gap-1">
            <BotonIcono icono="eye" etiqueta={`Ver ${d.nombre}`} onClick={() => void ver(d.id, d.ext)} />
            <BotonIcono icono="download" etiqueta={`Descargar ${d.nombre}`} onClick={() => void descargarArchivo(rutaDocumento(d.id, true), `${d.nombre}.${d.ext}`).catch((e: Error) => toast('error', e.message))} />
            {editar && <BotonIcono icono="trash-2" etiqueta={`Quitar ${d.nombre}`} onClick={() => void quitar(d.id, d.nombre)} />}
          </span>
        </li>))}</ul> : <p className={APOYO}>Sin documentos en el expediente.</p>}
    </div>
  );
}
