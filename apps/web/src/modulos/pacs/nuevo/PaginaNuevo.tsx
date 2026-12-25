import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MODALIDAD_PACS } from '@ecovita/shared';
import { Boton, BotonEnlace, Vacio, toast } from '@/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { BarraAcciones } from '../comun/BarraAcciones';
import { CabeceraEstudio, Migas } from '../comun/Bloques';
import { sigla } from '../comun/piezas';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { FORM0, OTRO, aEnvio, type FormNuevo, type Poner } from './estado';
import { PasoPaciente } from './Paciente';
import { PasoEstudio } from './Estudio';
import { PasoPrioridad } from './Prioridad';
import { Resumen } from './Resumen';

/**
 * Nuevo estudio de imagen: 1 paciente (preseleccionado desde otra pantalla),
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
    if (!f.tipo || (f.tipo === OTRO && !f.manual.trim())) { toast('warn', 'Indica el tipo de estudio.'); document.querySelector<HTMLElement>('#pxTipo button')?.focus(); return; }
    setOcupado(true);
    try {
      const r = await api.enviar<{ id: number; numero: string; msg: string }>('crear', aEnvio(f) as unknown as Record<string, unknown>);
      toast('ok', r.msg);
      ir(api.rutas.ver(r.id), { replace: true });
    } catch (x) { toast('error', (x as Error).message); setOcupado(false); }
  };

  if (!op) return <div className="ck-page ck-apilado" aria-busy="true"><Skeleton className="h-8 w-48" /><Skeleton className="h-32" /><Skeleton className="h-96" /></div>;
  if (!op.perm.crear) return <div className="ck-page"><Vacio icono="lock" titulo="No tienes permiso para crear estudios." /></div>;
  const m = MODALIDAD_PACS[f.modalidad];
  return (
    <div className="ck-page ck-apilado">
      <Migas tramos={[{ t: 'PACS', a: api.rutas.lista, icono: 'monitor' }, { t: 'Nuevo estudio' }]} />
      <CabeceraEstudio icono={m.ico} sigla={sigla(f.modalidad)} numero={`${f.modalidad}-${new Date().getFullYear()}-······`} titulo="Nuevo estudio de imagen"
        datos={<span>Completa el paciente, el estudio y la prioridad. Los campos con <b className="text-destructive-texto">*</b> son obligatorios.</span>} />
      <form className="grid items-start gap-6 lg:grid-cols-3" onSubmit={crear} noValidate autoComplete="off">
        <Resumen f={f} />
        <div className="grid min-w-0 gap-6 lg:order-first lg:col-span-2">
          <PasoPaciente p={f.paciente} poner={(p) => poner({ paciente: p })} />
          <PasoEstudio f={f} poner={poner} op={op} />
          <PasoPrioridad f={f} poner={poner} />
        </div>
        <BarraAcciones etiqueta="Acciones del nuevo estudio" celular={[{ ico: 'x', txt: 'Cancelar', href: api.rutas.lista }]}>
          <BotonEnlace variante="ghost" href={api.rutas.lista}>Cancelar</BotonEnlace>
          <Boton variante="primary" icono="save" type="submit" ocupado={ocupado}>Crear estudio</Boton>
        </BarraAcciones>
      </form>
    </div>
  );
}
