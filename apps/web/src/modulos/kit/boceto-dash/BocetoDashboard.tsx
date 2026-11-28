import { useState, type ReactNode } from 'react';
import { PestanasGoo } from '@/kit';
import { Accesos, ColaUrgente, FraseEstado } from './Ahora';
import { Cabecera } from './Cabecera';
import { Principal, Pulso, TarjetaCalor } from './Cuerpo';
import { Explorar, TusModulos } from './Modulos';
import { PanelUsuario } from './PanelUsuario';
import './boceto.css';
import './boceto-2.css';

/**
 * Bocetos del Dashboard (dash-0, docs/plan-dashboard.md) con piezas reales del kit y datos FICTICIOS, para que Carlos
 * los apruebe antes de construir. Vive en /kit (solo superadmin) y se retira cuando dash-3 tenga la pantalla real.
 * El orden de las secciones sale del perfil, como includes/dash-perfil.php del CRM.
 */
const ORDEN: Record<string, string[]> = {
  general: ['pulso', 'principal', 'calor', 'explora', 'modulos'],
  medico: ['principal', 'modulos', 'calor', 'pulso', 'explora'],
  contabilidad: ['pulso', 'principal', 'explora', 'modulos', 'calor'],
  recepcion: ['principal', 'calor', 'pulso', 'modulos', 'explora'],
  enfermeria: ['principal', 'modulos', 'calor', 'pulso', 'explora'],
};
const PRIMERO: Record<string, string[]> = {
  medico: ['PACS', 'Notas de evolución', 'Certificados', 'Pacientes'],
  recepcion: ['Pacientes', 'Certificados'],
  enfermeria: ['Notas de evolución', 'Pacientes', 'PACS'],
};

function Panel({ perfil, onPerfil }: { perfil: string; onPerfil: (p: string) => void }) {
  const [privado, setPrivado] = useState(false);
  const sec: Record<string, ReactNode> = {
    pulso: <Pulso perfil={perfil} privado={privado} />,
    principal: <Principal perfil={perfil} privado={privado} />,
    calor: <TarjetaCalor />,
    explora: <Explorar privado={privado} />,
    modulos: <TusModulos primero={PRIMERO[perfil] ?? []} />,
  };
  return (
    <div className="bd-panel">
      <Cabecera perfil={perfil} onPerfil={onPerfil} privado={privado} onPrivado={() => setPrivado((p) => !p)} />
      <FraseEstado perfil={perfil} />
      <ColaUrgente perfil={perfil} />
      <Accesos perfil={perfil} />
      {(ORDEN[perfil] ?? ORDEN.general!).map((k) => <div key={k} className="bd-bloque">{sec[k]}</div>)}
    </div>
  );
}

export function BocetoDashboard() {
  const [vista, setVista] = useState('panel');
  const [perfil, setPerfil] = useState('general');
  return (
    <div className="bd-boceto">
      <p className="bd-aviso">Boceto para aprobar (dash-0). Datos ficticios; los botones no navegan.</p>
      <PestanasGoo etiqueta="Bocetos del Dashboard" activa={vista} onCambiar={(v) => {
        setVista(v);
        if (v === 'consulta') setPerfil('medico');
        if (v === 'panel') setPerfil('general');
      }} pestanas={[
        { valor: 'panel', etiqueta: 'Vista general', icono: 'layout-dashboard' },
        { valor: 'consulta', etiqueta: 'Mi consulta', icono: 'stethoscope' },
        { valor: 'usuario', etiqueta: 'Gestionar usuario', icono: 'user-cog' },
      ]} paneles={{
        panel: <Panel perfil={perfil} onPerfil={setPerfil} />,
        consulta: <Panel perfil={perfil} onPerfil={setPerfil} />,
        usuario: <PanelUsuario />,
      }} />
    </div>
  );
}
