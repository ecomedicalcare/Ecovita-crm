import type { MedicoNota } from '@ecovita/shared';
import { Cargando, Seleccion, iniciales } from '@/kit';
import { NotaCampo, Pares } from '@/components/ecognia/Bloques';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { INICIALES } from '../clases';
import * as api from './api';

/** El médico que firma: sus datos, su firma y su sello, como saldrán en el PDF; avisa si faltan (F3). */
export function TarjetaMedico({ id }: { id: number }) {
  const k = api.claveMedico(id), { datos: m, error } = useConsulta(k, () => api.medico(k), { activa: id > 0, frescoMs: 60_000 });
  if (id && error) return <NotaCampo tono="peligro">{error}</NotaCampo>;
  if (id && !m) return <Cargando n={2} />;
  if (!m) return null;
  const kv = [['Exequátur', m.exequatur], ['CMD', m.cmd], ['Cédula', m.cedula]].filter((x) => x[1]).map(([clave, valor]) => ({ clave, valor }));
  const falta = !m.firma && !m.sello ? 'firma ni sello cargados' : !m.firma ? 'firma cargada' : !m.sello ? 'sello cargado' : '';
  const Caja = ({ src, t }: { src: string | null; t: string }) => (
    <figure className="m-0 grid gap-1 text-center">
      {/* Con imagen, fondo blanco también en oscuro: la firma es tinta oscura y así sale en el papel */}
      <div className={cn('grid h-20 place-items-center overflow-hidden rounded-md border border-border p-2', src ? 'bg-white' : 'bg-muted')}>
        {src ? <img className="max-h-full max-w-full object-contain" src={src} alt={`${t} de ${m.nombre}`} /> : <span className="text-xs text-muted-foreground">Sin {t.toLowerCase()}</span>}</div>
      <figcaption className="text-xs text-muted-foreground">{t}</figcaption></figure>);
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4">
      <div className="flex min-w-0 items-center gap-2"><span className={INICIALES} aria-hidden="true">{iniciales(m.nombre)}</span>
        <div className="grid min-w-0"><b className="font-semibold break-words">{m.titulo} {m.nombre}</b><small className="text-xs text-muted-foreground">{[m.especialidad, m.subespecialidad].filter(Boolean).join(' · ')}</small></div></div>
      {kv.length > 0 && <Pares items={kv} />}
      <div className="grid grid-cols-2 gap-4"><Caja src={m.firma} t="Firma" /><Caja src={m.sello} t="Sello" /></div>
      {falta && <NotaCampo tono="aviso">No tiene {falta}. Se cargan en Médicos.</NotaCampo>}
    </div>
  );
}

export function Medico({ medicos, valor, set }: { medicos: MedicoNota[]; valor: number; set: (id: number) => void }) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 @2xl:grid-cols-2 @2xl:gap-8">
      <Seleccion etiqueta="Seleccionar médico" obligatorio ayuda="Sus datos, su firma y su sello salen en el PDF." valor={valor ? String(valor) : undefined} placeholder="Elige el médico" onCambiar={(v) => set(Number(v) || 0)}
        opciones={medicos.map((x) => ({ valor: String(x.id), etiqueta: `${x.titulo} ${x.nombre}${x.especialidad ? ` · ${x.especialidad}` : ''}` }))} />
      <TarjetaMedico id={valor} />
    </div>
  );
}
