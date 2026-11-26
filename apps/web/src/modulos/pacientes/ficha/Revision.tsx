import { useState } from 'react';
import type { FichaPaciente } from '@ecovita/shared';
import { Icono, toast } from '@/kit';
import { invalidar } from '@/lib/consulta';
import { completar } from '../api';
import { mascaraCedula, mascaraTel } from '../form/util';
import '@/kit/estilos/modulos/pacientes-ficha.css';

/**
 * «Completa el expediente» (pac_render_revision · completar_datos): si faltan datos de contacto o identificación se
 * escriben aquí y se guardan sin abrir el formulario. Se puede ocultar por esta sesión.
 */
const CAMPOS: Record<string, [string, string, string, string, string?]> = {
  telefono: ['phone', 'Teléfono', 'tel', '809-000-0000', 'telefono'],
  nacimiento: ['calendar-days', 'Fecha de nacimiento', 'date', '', 'fechaNacimiento'],
  documento: ['id-card', 'Cédula', 'text', '000-0000000-0', 'cedula'],
  email: ['mail', 'Correo', 'email', 'correo@ejemplo.com', 'email'],
  direccion: ['map-pin', 'Dirección', 'text', 'Calle, sector, ciudad', 'direccion'],
};
const clave = (id: number) => `ecoPacRev${id}`;

export function Revision({ p }: { p: FichaPaciente }) {
  const [oculto, setOculto] = useState(() => { try { return !!sessionStorage.getItem(clave(p.id)); } catch { return false; } });
  const [v, setV] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState(false);
  const f = p.faltan.filter((x) => x.k !== 'hc' && CAMPOS[x.k] && !(x.k === 'documento' && p.sinDocumento));
  if (oculto || !f.length) return null;
  const ocultar = () => { setOculto(true); try { sessionStorage.setItem(clave(p.id), '1'); } catch { /* sin almacenamiento */ } };
  const guardar = async () => {
    if (!Object.values(v).some((x) => x.trim())) return toast('error', 'Escribe al menos un dato.');
    setOcupado(true);
    try {
      const r = await completar(p.id, v);
      if (!r.success) return toast('error', r.error);
      toast('ok', r.mensaje);
      setV({});
      invalidar(`/api/pacientes/${p.id}/ficha`);
      invalidar('/api/pacientes');
    } catch {
      toast('error', 'No se pudo conectar con el servidor.');
    } finally {
      setOcupado(false);
    }
  };
  const hoy = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  return (
    <section className="pv-rev" aria-label="Datos que faltan">
      <div className="pv-rev__head">
        <span className="pv-rev__ico"><Icono n="sparkles" /></span>
        <div><b>Completa el expediente</b><small>Faltan {f.length} dato{f.length === 1 ? '' : 's'}: escríbelos aquí y guarda, sin abrir el formulario.</small></div>
        <button type="button" className="pv-rev__x" title="Ocultar por ahora" aria-label="Ocultar" onClick={ocultar}><Icono n="x" /></button>
      </div>
      <form className="pv-rev__form" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        {f.map((x) => {
          const [ico, lbl, tipo, ph, k] = CAMPOS[x.k]!;
          const masc = x.k === 'telefono' ? mascaraTel : x.k === 'documento' ? mascaraCedula : (s: string) => s;
          return (
            <label key={x.k} className="pv-rev__f"><span><Icono n={ico} /> {lbl}</span>
              <input className="pv-rev__in" type={tipo} placeholder={ph} max={tipo === 'date' ? hoy : undefined} maxLength={x.k === 'direccion' ? 500 : 120}
                value={v[k!] ?? ''} onChange={(e) => setV((a) => ({ ...a, [k!]: masc(e.target.value) }))} />
            </label>
          );
        })}
        <button type="submit" className="pv-hbtn pv-hbtn--solid pv-rev__ok" disabled={ocupado}><Icono n="check" /> Guardar</button>
      </form>
    </section>
  );
}
