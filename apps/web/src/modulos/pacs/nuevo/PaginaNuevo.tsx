import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Boton, Icono, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { FORM0, OTRO, aEnvio, type FormNuevo, type Poner } from './estado';
import { PasoPaciente } from './Paciente';
import { PasoEstudio } from './Estudio';
import { PasoPrioridad } from './Prioridad';
import { Resumen } from './Resumen';
import '../pacs.css';
import './nuevo.css';

/**
 * Nuevo estudio de imagen (pacs.php?modo=nuevo[&paciente_id=N]): 1 paciente (preseleccionado desde otra pantalla),
 * 2 estudio, 3 prioridad y notas, con el resumen en vivo y la barra fija. Valida con avisos claros (paciente primero).
 * Al crear abre el visor del estudio (hasta pacs-2, en el CRM) y vuelve a la lista.
 */
export default function PaginaNuevo() {
  const [sp] = useSearchParams(), ir = useNavigate();
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones);
  const [f, setF] = useState<FormNuevo>(FORM0), [ocupado, setOcupado] = useState(false);
  const poner: Poner = (c) => setF((x) => ({ ...x, ...c }));
  useEffect(() => { const pid = Number(sp.get('paciente_id')); if (pid) void api.pacientePorId(pid).then((p) => p && poner({ paciente: p })); }, [sp]);

  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.paciente) { toast('warn', 'Selecciona el paciente.'); document.getElementById('pxBuscaPac')?.focus(); return; }
    if (!f.tipo || (f.tipo === OTRO && !f.manual.trim())) { toast('warn', 'Indica el tipo de estudio.'); document.getElementById('pxTipo')?.focus(); return; }
    setOcupado(true);
    try {
      const r = await api.enviar<{ id: number; numero: string; msg: string }>('crear', aEnvio(f) as unknown as Record<string, unknown>);
      toast('ok', r.msg, { accion: { txt: 'Abrir visor', fn: () => api.abrir(api.rutas.ver(r.id)) } });
      ir(`${api.rutas.lista}?q=${encodeURIComponent(r.numero)}&vista=estudio`);
    } catch (x) { toast('error', (x as Error).message); setOcupado(false); }
  };

  if (!op) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  if (!op.perm.crear) return <div className="ck-page"><div className="ck-empty"><div className="ck-empty__ico"><Icono n="lock" /></div><div className="ck-empty__t">No tienes permiso para crear estudios.</div></div></div>;
  return (
    <div className="ck-page px-page px-newpage" style={{ ['--ck-acc' as string]: '#0891b2', ['--ck-acc2' as string]: '#67e8f9' }}>
      <header className="ck-header">
        <div><nav className="px-crumb" aria-label="Ruta"><Link to={api.rutas.lista}><Icono n="monitor" /> PACS</Link><Icono n="chevron-right" /><span>Nuevo estudio</span></nav>
          <h1 className="ck-title"><span className="ck-title__ico"><Icono n="file-plus-2" /></span> Nuevo estudio de imagen</h1></div>
      </header>
      <form className="px-new" onSubmit={crear} noValidate autoComplete="off">
        <div className="px-new__main ck-apilado">
          <PasoPaciente p={f.paciente} poner={(p) => poner({ paciente: p })} />
          <PasoEstudio f={f} poner={poner} op={op} />
          <PasoPrioridad f={f} poner={poner} />
        </div>
        <Resumen f={f} />
        <div className="px-bar">
          <div className="px-bar__info"><Icono n="info" /> Campos con <span className="req">*</span> obligatorios</div>
          <div className="px-bar__acts">
            <Link className="ck-btn ck-btn--ghost" to={api.rutas.lista}>Cancelar</Link>
            <Boton variante="primary" icono="save" type="submit" ocupado={ocupado}>Crear estudio</Boton>
          </div>
        </div>
      </form>
    </div>
  );
}
