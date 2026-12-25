import { useState } from 'react';
import type { FichaPaciente } from '@ecovita/shared';
import { Boton, BotonIcono, Campo, Fecha, Icono, toast } from '@/kit';
import { invalidar } from '@/lib/consulta';
import { completar } from '../api';
import { mascaraCedula, mascaraTel } from '../form/util';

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
    <section className="bg-ficha-revision rounded-3xl border border-aviso/30 px-4 py-3.5 shadow-card animable:animate-pac-entra" aria-label="Datos que faltan">
      <div className="mb-3 flex items-center gap-3">
        <span className="bg-ficha-ambar grid size-9.5 flex-none place-items-center rounded-xl text-white"><Icono n="sparkles" /></span>
        <div className="grid flex-1"><b className="text-base text-foreground">Completa el expediente</b><small className="text-xs text-muted-foreground">Faltan {f.length} dato{f.length === 1 ? '' : 's'}: escríbelos aquí y guarda, sin abrir el formulario.</small></div>
        <BotonIcono icono="x" etiqueta="Ocultar por ahora" onClick={ocultar} />
      </div>
      <form className="grid grid-cols-auto-revision items-end gap-2.5" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        {f.map((x) => {
          const [ico, lbl, tipo, ph, k] = CAMPOS[x.k]!;
          const masc = x.k === 'telefono' ? mascaraTel : x.k === 'documento' ? mascaraCedula : (s: string) => s;
          const etiqueta = <span className="inline-flex items-center gap-1.5"><Icono n={ico} /> {lbl}</span>;
          if (tipo === 'date') return <Fecha key={x.k} etiqueta={etiqueta} nacimiento max={hoy} valor={v[k!] ?? ''} onCambiar={(f2) => setV((a) => ({ ...a, [k!]: f2 }))} />;
          return (
            <Campo key={x.k} etiqueta={etiqueta} type={tipo} placeholder={ph} maxLength={x.k === 'direccion' ? 500 : 120}
              value={v[k!] ?? ''} onChange={(e) => setV((a) => ({ ...a, [k!]: masc(e.target.value) }))} />
          );
        })}
        <Boton type="submit" variante="primary" icono="check" ocupado={ocupado} className="justify-center">Guardar</Boton>
      </form>
    </section>
  );
}
