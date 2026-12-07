import { Icono } from '@/kit';
import { useState, type ReactNode } from 'react';
import { perfilDeRol, type DatosDash, type SeccionDash } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Accesos, ColaUrgente, FraseEstado } from './Ahora';
import { Cabecera } from './Cabecera';
import { Calor, Principal, Pulso } from './Cuerpo';
import { exportarCsv } from './csv';
import { compartirInstantanea } from './instantanea';
import { ModalTv } from './tv/ModalTv';
import { Esqueleto, FalloBloque, ReintentarCtx, SinInformacion } from './Estados';
import { Explorar } from './Explorar';
import { TusModulos } from './Modulos';
import { BloqueEcf } from './Ecf';
import { ModalMiPanel, ordenDe } from './MiPanel';
import { usePanel } from './usePanel';
import { DIAG, PAGINA, PANEL } from './clases';

/**
 * Dashboard (dash-3 · docs/plan-dashboard.md · ficha docs/modulos/dashboard.md): «el panel que te conoce».
 * Tres capas: Ahora (cabecera fija, frase de estado, lo urgente, accesos) → Cómo vamos (pulso, principal, calor, módulos)
 * → Explorar. El orden de las secciones sale del perfil (includes/dash-perfil.php); qué se ve lo deciden los permisos,
 * que la API ya aplicó. Sin «Ver dashboard», solo el saludo y los accesos (el PHP mandaba a la Agenda).
 */
export function PaginaInicio() {
  const { usuario, puede } = useAuth();
  if (!puede('puede_ver_dashboard')) return <Bienvenida nombre={usuario?.nombreCompleto ?? ''} rol={usuario?.rol ?? ''} />;
  return <Panel uid={usuario?.id ?? 0} nombreUsuario={usuario?.nombreCompleto ?? ''} />;
}

function Panel({ uid, nombreUsuario }: { uid: number; nombreUsuario: string }) {
  const { f, setF, privado, alternarPrivado, auto, alternarAuto, datos: d, error, cargando, actualizando, recargar } = usePanel();
  const [personalizar, setPersonalizar] = useState(false), [tv, setTv] = useState(false);
  const cab = (
    <Cabecera d={d} f={f} setF={setF} privado={privado} onPrivado={alternarPrivado} auto={auto} onAuto={alternarAuto} actualizando={actualizando}
      onActualizar={() => void recargar()} onCsv={() => d && void exportarCsv(d, privado)} onPersonalizar={() => setPersonalizar(true)}
      onInstantanea={() => d && void compartirInstantanea(d, nombreUsuario)} onTv={() => setTv(true)} />
  );
  if (cargando) return <div className={`ck-page ${PAGINA}`}>{cab}<Esqueleto /></div>;
  if (!d) return <div className={`ck-page ${PAGINA}`}>{cab}<FalloBloque titulo="El panel" error={error ?? 'Sin conexión.'} onReintentar={() => void recargar()} /></div>;

  const nada = !d.agenda && !d.finanzas && !d.modulos && !d.ecf;
  const sec: Record<SeccionDash, ReactNode> = {
    pulso: <Pulso d={d} privado={privado} />,
    ecf: <BloqueEcf d={d} privado={privado} />,
    principal: <Principal d={d} privado={privado} uid={uid} onMios={(m) => setF({ ...f, mios: m ? '' : '0' })} />,
    calor: <Calor d={d} uid={uid} />,
    explora: <Explorar d={d} privado={privado} />,
    modulos: <TusModulos d={d} privado={privado} />,
  };
  return (
    <div className={`ck-page ${PAGINA}`}>
      {cab}
      <ReintentarCtx.Provider value={() => void recargar()}>
      <div data-panel-dash className={`ck-apilado ${PANEL}`}>
        {nada ? <SinInformacion /> : (
          <>
            <FraseEstado d={d} privado={privado} />
            <ColaUrgente d={d} />
            <Accesos d={d} />
            {ordenDe(d).map((k) => <div key={k} className="max-w-full min-w-0">{sec[k]}</div>)}
          </>
        )}
        <ModalTv abierto={tv} onCerrar={() => setTv(false)} />
        <ModalMiPanel d={d} abierto={personalizar} onCerrar={() => setPersonalizar(false)} onGuardado={() => void recargar()} />
        {d.diagnostico && <details className={DIAG}><summary>{d.diagnostico.length} dato(s) no disponible(s)</summary><ul>{d.diagnostico.map((x) => <li key={x}>{x}</li>)}</ul></details>}
      </div>
      </ReintentarCtx.Provider>
    </div>
  );
}

function Bienvenida({ nombre, rol }: { nombre: string; rol: string }) {
  const h = new Date().getHours(), saludo = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  const d = { perfil: { id: perfilDeRol(rol), propio: perfilDeRol(rol), ver_como: false } } as DatosDash;
  return (
    <div className={`ck-page ${PAGINA}`}>
      <header className="ck-header">
        <h1 className="ck-title"><span className="ck-title__ico" aria-hidden="true"><Icono n="layout-dashboard" /></span> {saludo}, {nombre.trim().split(/\s+/)[0] || 'de nuevo'}</h1>
      </header>
      <p className="ck-sub">Estos son tus accesos. Para ver el panel con los números del día, pide el permiso «Ver dashboard».</p>
      <Accesos d={d} />
    </div>
  );
}
