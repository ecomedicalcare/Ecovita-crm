import { useEffect, useState } from 'react';
import { chequeoClinica, type ImagenClinica, type SeccionCfg } from '@ecovita/shared';
import { Boton, Icono, Vacio } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { Horarios } from '../horarios/Horarios';
import { LogoClinica, SeccionDatos, nombreDe, type Imgs } from './Datos';
import { SeccionFirma } from './Firma';
import { SeccionIdentidad } from './Identidad';
import { useBorradorCl } from './useBorradorCl';
import './empresa.css';

/**
 * Mi empresa (pestañas Clínica y Horarios del CRM). Datos y logos y Firma y sello comparten el borrador y la barra de
 * guardar (en el CRM eran un solo formulario); arriba, «De un vistazo» de la pestaña Clínica: la clínica, el perfil
 * completo y el último cambio. Horarios y feriados vive en horarios/.
 */
export function Empresa({ s }: { s: SeccionCfg }) {
  return s.clave === 'horarios' ? <Horarios /> : <Clinica s={s} />;
}

function Clinica({ s }: { s: SeccionCfg }) {
  const { datos: d, error, recargar } = useConsulta(api.CLAVE_CLINICA, api.clinica, { mantener: true });
  const b = useBorradorCl(d, recargar);
  const [img, setImgs] = useState<Imgs | null>(null);
  useEffect(() => { if (d) setImgs(d.imagenes); }, [d]);
  const setImg = (k: ImagenClinica, v: string | null) => setImgs((x) => (x ? { ...x, [k]: v } : x));
  // Ctrl/⌘ S guarda (como enviar el formulario del CRM)
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && b.cambios.length) { e.preventDefault(); void b.guardar(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [b]);

  if (error && !d) return <Vacio icono="triangle-alert" error titulo="No se pudo cargar" detalle={String(error)} />;
  if (!d || !b.aj || !img) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;

  const ch = chequeoClinica(b.aj, img), pct = Math.round((ch.filter(([, ok]) => ok).length / ch.length) * 100), faltan = ch.filter(([, ok]) => !ok).map(([t]) => t);
  const a = b.aj;
  return (
    <>
      <section className="cfg-hero" aria-label="De un vistazo">
        <div className="cfg-hero__main"><span className="cfg-hero__logo"><LogoClinica b={b} img={img} /></span>
          <div><small>Clínica</small><b>{nombreDe(b)}</b><span>RNC {a.clinic_rnc} · {a.clinic_especialidad}</span></div></div>
        <div className="cfg-hero__perfil">
          <span className="cfg-anillo" style={{ ['--p' as string]: pct }} role="img" aria-label={`Perfil ${pct} % completo`}><i>{pct}%</i></span>
          <div><small>Perfil completo</small>
            <span>{faltan.length ? <>Falta: <b>{faltan.slice(0, 3).join(' · ')}</b>{faltan.length > 3 && ` y ${faltan.length - 3} más`}</> : <><b>Todo completo.</b> Membrete, correos y pantalla de turnos con todos los datos.</>}</span></div>
        </div>
        <div><small>Así se presenta la clínica</small>
          <div className="cfg-chips"><span><Icono n="file-text" /> PDF</span><span><Icono n="mail" /> Correos</span><span><Icono n="monitor" /> Pantalla de turnos</span></div>
          <span>{d.ultimo ? `Último cambio: ${d.ultimo.fecha}${d.ultimo.por ? ` · ${d.ultimo.por}` : ''}` : 'Sin cambios registrados'}</span></div>
      </section>
      {s.clave === 'datos' ? <SeccionDatos b={b} img={img} setImg={setImg} /> : s.clave === 'identidad' ? <SeccionIdentidad b={b} img={img} setImg={setImg} /> : <SeccionFirma b={b} img={img} setImg={setImg} />}
      {b.cambios.length > 0 && (
        <div className="ck-barra-fija cfg-guardar" role="region" aria-label="Cambios sin guardar">
          <span><i className="cfg-guardar__punto" /> {b.cambios.length === 1 ? '1 cambio sin guardar' : `${b.cambios.length} cambios sin guardar`}</span>
          <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={b.descartar} disabled={b.guardando}>Descartar</Boton>
          <Boton variante="primary" tamano="sm" icono="save" ocupado={b.guardando} onClick={() => void b.guardar()}>Guardar datos de clínica</Boton>
        </div>)}
    </>
  );
}
