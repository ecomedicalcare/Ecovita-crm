import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icono } from '@/kit';
import { api } from '@/lib/api';
import { urlLogoPublico } from '@/lib/archivos';
import { telonAbrir } from '@/lib/telon';
import '../../certificados/validar/validar.css';

/**
 * Validación pública del QR del Reporte de salud (M6; no existe en el CRM PHP), sin sesión y con la piel de las demás
 * validaciones: confirma que el reporte es auténtico, si está vigente o anulado, la empresa, la fecha, el médico y el
 * resultado agregado. Nunca muestra nombres de trabajadores ni datos clínicos.
 */
interface ValidarRs {
  estado: 'vigente' | 'anulado'; codigo: string; fecha: string; empresa: string; total: number; indice: { valor: number; nivel: string } | null;
  medico: { nombre: string; exequatur: string } | null; centro: { nombre: string; logo: string; rnc: string; telefono: string; direccion: string };
}
const I = ({ n }: { n: string }) => <Icono n={n} className="vc-i" />;

export default function PaginaValidarRs() {
  const [sp] = useSearchParams(), token = sp.get('token') ?? '';
  const [r, setR] = useState<ValidarRs | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { void telonAbrir('.vc-head'); }, []);
  useEffect(() => {
    api<ValidarRs>(`/api/publico/reporte-salud?token=${encodeURIComponent(token)}`, { cache: 'no-store' }).then(setR).catch((e: Error) => setErr(e.message || 'No se pudo validar el reporte.'));
  }, [token]);
  useEffect(() => { document.title = `Validación de reporte de salud — ${r?.centro.nombre ?? 'Ecomedicc'}`; }, [r]);
  const ok = r?.estado === 'vigente', ce = r?.centro, logo = ce?.logo ? urlLogoPublico(ce.logo) : null;
  return (
    <div className="vc-raiz">
      <main className="vc-wrap">
        <header className="vc-card vc-head">
          {logo && <img src={logo} alt={ce?.nombre} className="vc-head__logo" />}
          <div className="vc-head__name">{ce?.nombre ?? 'Ecomedicc'}</div>
          <div className="vc-head__sub">Sistema de verificación de reportes de salud ocupacional</div>
          {ce && <div className="vc-head__meta">{ce.rnc && <span>RNC {ce.rnc}</span>}{ce.telefono && <span><I n="phone" /> {ce.telefono}</span>}{ce.direccion && <span><I n="map-pin" /> {ce.direccion}</span>}</div>}
        </header>
        {err ? <section className="vc-card" role="alert"><div className="vc-error"><div className="vc-seal"><I n="search-x" /></div><h1>No se pudo verificar el reporte</h1><p>{err}</p></div></section>
          : !r ? <section className="vc-card"><div className="vc-error"><div className="vc-seal"><I n="shield-check" /></div><p>Verificando…</p></div></section>
            : <article className="vc-card">
              <div className={`vc-estado vc-estado--${ok ? 'ok' : 'danger'}`}><div className="vc-seal"><I n={ok ? 'shield-check' : 'ban'} /></div>
                <div><div className="vc-estado__t">{ok ? 'Reporte de salud válido' : 'Reporte anulado'}</div>
                  <div className="vc-estado__s">{ok ? 'Es auténtico y fue emitido por el centro médico.' : 'Fue invalidado por el centro médico y no tiene valor.'}</div></div></div>
              <div className="vc-id"><span className="vc-num">{r.codigo}</span><span className="vc-tag"><I n="chart-column" /> Reporte de salud</span></div>
              <section className="vc-sec"><h2 className="vc-sec__t"><I n="building-2" /> Reporte</h2>
                <dl className="vc-grid"><div><dt>Empresa</dt><dd>{r.empresa}</dd></div><div><dt>Emitido</dt><dd>{r.fecha}</dd></div>
                  <div><dt>Personas evaluadas</dt><dd>{r.total}</dd></div>{r.indice && <div><dt>Índice de salud</dt><dd>{r.indice.valor} · {r.indice.nivel}</dd></div>}</dl></section>
              {r.medico && <section className="vc-sec"><h2 className="vc-sec__t"><I n="pen-line" /> Firma</h2>
                <dl className="vc-grid"><div><dt>Médico responsable</dt><dd>{r.medico.nombre}</dd></div><div><dt>Exequátur</dt><dd className="vc-code">{r.medico.exequatur || '—'}</dd></div></dl></section>}
              <div className="vc-aviso vc-in"><I n="lock" /><div>Por confidencialidad, esta página solo confirma el reporte: no muestra datos de ningún trabajador.</div></div>
            </article>}
        <footer className="vc-foot"><p>Verificación provista por <strong>{ce?.nombre ?? 'Ecomedicc'}</strong> · Sistema de Gestión Médica — República Dominicana</p></footer>
      </main>
    </div>
  );
}
