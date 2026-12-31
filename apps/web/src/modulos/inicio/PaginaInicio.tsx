import { Pagina, Apilado, CabeceraPagina, useYaAbierto } from '@/kit';
import { lazy, Suspense, useState, type ReactNode } from 'react';
import { perfilDeRol, type DatosDash, type SeccionDash, type TarjetaMedico, type TarjetaRecepcion } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Accesos, ColaUrgente, FraseEstado } from './Ahora';
import { Cabecera } from './Cabecera';
import { Calor, Principal, Pulso } from './Cuerpo';
import { exportarCsv } from './csv';
import { registrarSalida } from './salida';
import { compartirInstantanea } from './instantanea';
import { Esqueleto, FalloBloque, ReintentarCtx, SinInformacion } from './Estados';
import { Explorar } from './Explorar';
import { TusModulos } from './Modulos';
import { AlAcercarse } from './AlAcercarse';
import { BloqueEcf } from './Ecf';
import { ordenDe, usePanel } from './usePanel';
import { useEntrada } from './useEntrada';
import { DIAG, PAGINA, PANEL } from './clases';

// Los paneles del médico (con-5) y de Recepción (con-7) bajan solo para quien los usa
const PanelMedico = lazy(() => import('./medico/PanelMedico').then((m) => ({ default: m.PanelMedico })));
const PanelRecepcion = lazy(() => import('./recepcion/PanelRecepcion').then((m) => ({ default: m.PanelRecepcion })));
// Los dos modales del menú ⋯ bajan aparte, la primera vez que se abren (M4, 24-dic-2026)
const ModalTv = lazy(() => import('./tv/ModalTv').then((m) => ({ default: m.ModalTv })));
const ModalMiPanel = lazy(() => import('./MiPanel').then((m) => ({ default: m.ModalMiPanel })));

/**
 * Dashboard (dash-3 · docs/plan-dashboard.md · ficha docs/modulos/dashboard.md): «el panel que te conoce».
 * Tres capas: Ahora (cabecera fija, frase de estado, lo urgente, accesos) → Cómo vamos (pulso, principal, calor, módulos)
 * → Explorar. El orden de las secciones sale del perfil; qué se ve lo deciden los permisos,
 * que la API ya aplicó. Sin «Ver el panel principal», solo el saludo y los accesos.
 */
export function PaginaInicio() {
  const { usuario, puede } = useAuth();
  if (!puede('puede_ver_dashboard')) return <Bienvenida nombre={usuario?.nombreCompleto ?? ''} rol={usuario?.rol ?? ''} />;
  return <Panel uid={usuario?.id ?? 0} nombreUsuario={usuario?.nombreCompleto ?? ''} />;
}

function Panel({ uid, nombreUsuario }: { uid: number; nombreUsuario: string }) {
  const { f, setF, privado, alternarPrivado, auto, alternarAuto, datos: d, error, cargando, actualizando, recargar } = usePanel();
  const [personalizar, setPersonalizar] = useState(false), [tv, setTv] = useState(false);
  const yaTv = useYaAbierto(tv), yaPersonalizar = useYaAbierto(personalizar), entrada = useEntrada(!cargando && !!d);
  const cab = (
    <Cabecera d={d} f={f} setF={setF} privado={privado} onPrivado={alternarPrivado} auto={auto} onAuto={alternarAuto} actualizando={actualizando}
      onActualizar={() => void recargar()} onCsv={() => d && void registrarSalida(d).then(() => exportarCsv(d, privado))} onPersonalizar={() => setPersonalizar(true)}
      onInstantanea={() => d && void compartirInstantanea(d, nombreUsuario)} onTv={() => setTv(true)} />
  );
  if (cargando) return <Pagina clase={PAGINA}>{cab}<Esqueleto /></Pagina>;
  if (!d) return <Pagina clase={PAGINA}>{cab}<FalloBloque titulo="El panel" error={error ?? 'Sin conexión. Revisa tu internet y toca «Reintentar».'} onReintentar={() => void recargar()} /></Pagina>;

  const onMios = (m: boolean) => setF({ ...f, mios: m ? '' : '0' });
  const nada = !d.agenda && !d.finanzas && !d.modulos && !d.ecf;
  const sec: Record<Exclude<SeccionDash, TarjetaMedico | TarjetaRecepcion>, ReactNode> = {
    pulso: <Pulso d={d} privado={privado} />,
    ecf: <BloqueEcf d={d} privado={privado} />,
    principal: <Principal d={d} privado={privado} uid={uid} />,
    calor: <Calor d={d} uid={uid} />,
    explora: <Explorar d={d} privado={privado} />,
    modulos: <TusModulos d={d} privado={privado} />,
  };
  return (
    <Pagina clase={PAGINA}>
      {cab}
      <ReintentarCtx.Provider value={() => void recargar()}>
      <Apilado data-panel-dash data-entrada={entrada} clase={PANEL}>
        {d.medico ? (
          <>
            <Accesos d={d} />
            <Suspense fallback={<Esqueleto />}><PanelMedico d={d} m={d.medico} privado={privado} onMios={onMios} /></Suspense>
          </>
        ) : d.recepcion ? (
          <>
            <Accesos d={d} />
            <Suspense fallback={<Esqueleto />}><PanelRecepcion d={d} r={d.recepcion} privado={privado} /></Suspense>
          </>
        ) : nada ? <SinInformacion /> : (
          <>
            <FraseEstado d={d} privado={privado} />
            <ColaUrgente d={d} />
            <Accesos d={d} />
            {/* Los dos primeros bloques se arman enseguida; los de abajo, al acercarse (R2) */}
            {ordenDe(d).map((k, i) => i < 2 ? <div key={k} className="max-w-full min-w-0 empty:hidden">{sec[k as keyof typeof sec]}</div>
              : <AlAcercarse key={k}>{sec[k as keyof typeof sec]}</AlAcercarse>)}
          </>
        )}
        <Suspense fallback={null}>
          {yaTv && <ModalTv abierto={tv} onCerrar={() => setTv(false)} />}
          {yaPersonalizar && <ModalMiPanel d={d} abierto={personalizar} onCerrar={() => setPersonalizar(false)} onGuardado={() => void recargar()} />}
        </Suspense>
        {d.diagnostico && <details className={DIAG}><summary>{d.diagnostico.length === 1 ? '1 dato no disponible' : `${d.diagnostico.length} datos no disponibles`}</summary><ul>{d.diagnostico.map((x) => <li key={x}>{x}</li>)}</ul></details>}
      </Apilado>
      </ReintentarCtx.Provider>
    </Pagina>
  );
}

function Bienvenida({ nombre, rol }: { nombre: string; rol: string }) {
  const h = new Date().getHours(), saludo = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  const d = { perfil: { id: perfilDeRol(rol), propio: perfilDeRol(rol), ver_como: false } } as DatosDash;
  return (
    <Pagina clase={PAGINA}>
      <CabeceraPagina icono="house" titulo={`${saludo}, ${nombre.trim().split(/\s+/)[0] || 'de nuevo'}`}
        sub="Estos son tus accesos. Para ver el panel con los números del día, pídele a tu administrador el permiso «Ver el panel principal»." />
      <Accesos d={d} />
    </Pagina>
  );
}
