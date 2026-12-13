import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { OpcionesMedicos, VistaMedicos } from '@ecovita/shared';
import { AccionesCabecera, Boton, FranjaResumen, Icono, PestanasGoo, Vacio } from '@/kit';
import { useConsulta, useVista } from '@/lib/consulta';
import { CLAVE_RESUMEN, FILTROS_DIR, claveLista, listar, resumen } from './api';
import { Especialidades } from './Especialidades';
import type { PedidoForm } from './FormMedico';
import { HoyEnConsulta, PulsoMedicos, cifrasMedicos } from './PulsoMedicos';
import { Tarjeta } from './Tarjeta';
import '@/kit/estilos/modulos/medicos.css';

/** Directorio (medicos.php › directorio): encabezado, pulso, filtros, vistas y tarjetas. */
const VISTAS: [VistaMedicos, string, string, string][] = [
  ['activos', 'Activos', 'circle-check', 'var(--ck-acc)'], ['sin_firma', 'Sin firma o sello', 'signature', '#d97706'],
  ['inactivos', 'Inactivos', 'eye-off', '#94a3b8'], ['todos', 'Todos', 'users-round', '#64748b'],
];

export function Directorio({ op, abrirForm }: { op: OpcionesMedicos; abrirForm: (p: PedidoForm) => void }) {
  const ir = useNavigate();
  const [f, setF] = useVista('medicos', FILTROS_DIR);
  const [q, setQ] = useState(f.q);
  const [esp, setEsp] = useState(false);
  const buscar = useRef<HTMLInputElement>(null);
  const { datos: d, error, recargar } = useConsulta(claveLista(f), () => listar(f), { mantener: true });
  const { datos: pulso, recargar: rePulso } = useConsulta(CLAVE_RESUMEN, resumen, { cadaMs: 90_000 });
  useEffect(() => {
    const t = window.setTimeout(() => setF((x) => (x.q === q.trim() ? x : { ...x, q: q.trim() })), 280);
    return () => window.clearTimeout(t);
  }, [q, setF]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === '/' && !/input|textarea|select/i.test((document.activeElement as HTMLElement | null)?.tagName ?? '')) (e.preventDefault(), buscar.current?.focus());
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, []);
  const sinFirma = () => setF((x) => ({ ...x, vista: 'sin_firma' }));
  const cambio = () => void Promise.all([recargar(), rePulso()]);

  const grid = error && !d ? <Vacio error icono="wifi-off" titulo={error} />
    : !d ? <div className="md-grid" aria-busy="true">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="md-card md-card--skel ck-card" />)}</div>
      : d.rows.length ? <div className="md-grid">{d.rows.map((m, i) => <Tarjeta key={m.id} m={m} i={i} perm={op.perm} editar={() => abrirForm({ id: m.id })} cambio={cambio} />)}</div>
        : <Vacio icono="stethoscope" titulo={f.q ? 'Sin resultados' : 'No hay médicos en esta vista'} detalle={f.q ? 'Prueba con otro nombre o especialidad.' : undefined} />;

  return (
    <div className="ck-page ck-apilado md-page">
      <header className="ck-header">
        <div>
          <h1 className="ck-title"><span className="ck-title__ico"><Icono n="stethoscope" /></span> Médicos</h1>
          <p className="ck-sub">El cuerpo médico del centro: quién atiende hoy, a cuántos pacientes, y qué firmas o documentos faltan.</p>
        </div>
        <AccionesCabecera celular={[
          op.mio ? { ico: 'sun', txt: 'Mi consultorio', fn: () => ir(`/medicos/${op.mio!.id}`) }
            : op.autoperfil && { ico: 'user-round-plus', txt: 'Crear mi perfil de médico', fn: () => abrirForm({ id: null, propio: true }) },
          op.perm.especialidades && { ico: 'layers', txt: 'Especialidades', fn: () => setEsp(true) }]}>
          {op.mio ? <Boton icono="sun" onClick={() => ir(`/medicos/${op.mio!.id}`)}>Mi consultorio</Boton>
            : op.autoperfil && <Boton icono="user-round-plus" onClick={() => abrirForm({ id: null, propio: true })}>Crear mi perfil de médico</Boton>}
          {op.perm.especialidades && <Boton icono="layers" onClick={() => setEsp(true)}>Especialidades</Boton>}
          {op.perm.crearOtros && <Boton variante="primary" icono="plus" onClick={() => abrirForm({ id: null })}>Nuevo médico</Boton>}
        </AccionesCabecera>
      </header>
      <FranjaResumen tarjetas titulo="Pulso del cuerpo médico" cifras={cifrasMedicos(pulso, sinFirma)} cabecera={<HoyEnConsulta d={pulso} />}
        pestanas={<PestanasGoo etiqueta="Vistas del directorio" activa={f.vista} onCambiar={(v) => setF((x) => ({ ...x, vista: v as VistaMedicos }))}
        pestanas={VISTAS.map(([v, l, ico, color]) => ({ valor: v, etiqueta: l, icono: ico, color, contador: d?.conteos[v], aviso: v === 'sin_firma' && d?.conteos.sin_firma ? 'warn' : undefined }))} />}
        meta={<span className="ck-live"><span className="ck-live__dot" /><span>En vivo</span></span>}>
        {(cerrar) => <PulsoMedicos d={pulso} verSinFirma={() => { cerrar(); sinFirma(); }} />}
      </FranjaResumen>
      <section className="ck-apilado">
      <div className="ck-card ck-filters md-filtros">
        <label className="ck-search"><Icono n="search" />
          <input ref={buscar} type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, cédula, exequátur, CMD o especialidad…" aria-label="Buscar médico" autoComplete="off" />
          <kbd className="ck-kbd">/</kbd></label>
        <select className="ck-select" value={f.esp || ''} aria-label="Especialidad" onChange={(e) => setF((x) => ({ ...x, esp: Number(e.target.value) || 0 }))}>
          <option value="">Todas las especialidades</option>
          {op.especialidades.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
        </select>
      </div>
      <div className="md-dir" aria-label="Médicos">{grid}</div>
      </section>
      {op.perm.especialidades && <Especialidades abierto={esp} onCerrar={() => setEsp(false)} />}
    </div>
  );
}
