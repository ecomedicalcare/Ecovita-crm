import { useState } from 'react';
import { esSuperAdmin, llenarPlantilla, type DetalleConversacion, type PlantillaChat } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Boton, BotonEnlace, Campo, Seleccion, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { BurbujaChat } from '@/components/ecognia/BurbujaChat';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

const clave = (p: PlantillaChat) => `${p.nombre}|${p.idioma}`;
const titulo = (p: PlantillaChat) => { const t = p.nombre.replace(/_/g, ' '); return t[0]!.toUpperCase() + t.slice(1); };
/** Lo que se sabe del costo sin inventar una cifra: Meta lo cobra según la categoría y lo cambia. */
const COSTO: Record<PlantillaChat['categoria'], string> = {
  UTILITY: 'Meta lo cobra como aviso de servicio, más barato que la publicidad.', MARKETING: 'Meta lo cobra como publicidad, su tarifa más alta.', AUTHENTICATION: 'Meta lo cobra como código de verificación.' };

/** Ronda 3 · Pasadas las 24 horas: un mensaje aprobado por Meta, con sus espacios llenos y la vista de cómo lo lee el paciente. */
export function Plantillas({ d }: { d: DetalleConversacion }) {
  const { datos, error, recargar } = useConsulta(api.CLAVE_PLANTILLAS, api.plantillas, { frescoMs: 300_000 });
  const { usuario } = useAuth();
  const [cual, setCual] = useState(''), [v, setV] = useState<string[]>([]), [ocupado, setOcupado] = useState(false), [fallo, setFallo] = useState('');
  if (!datos) return error ? <Aviso tono="peligro" titulo="No se pudieron leer las plantillas de Meta" accion={<Boton tamano="sm" onClick={() => void recargar()}>Intentar de nuevo</Boton>}>{error}</Aviso> : <Skeleton className="h-12" />;
  if (datos.falta_cuenta || !datos.plantillas.length)
    return <Aviso tono="info" titulo={datos.falta_cuenta ? 'Falta un dato para escribirle' : 'No hay plantillas aprobadas'} accion={esSuperAdmin(usuario?.rol) && <BotonEnlace tamano="sm" href="/comunicacion?s=canales">Abrir Canales</BotonEnlace>}>
      {datos.falta_cuenta ? 'El superadministrador pone el identificador de la cuenta de WhatsApp Business en Comunicación, Canales.' : 'Se crean en WhatsApp Manager, de Meta. Cuando Meta las aprueba, aparecen aquí.'}
    </Aviso>;
  const p = datos.plantillas.find((x) => clave(x) === cual), falta = !p || p.campos.some((_, i) => !v[i]?.trim());
  const elegir = (k: string) => {
    const n = datos.plantillas.find((x) => clave(x) === k);
    setCual(k); setFallo('');
    // El primer espacio casi siempre es el nombre: se propone y se puede cambiar
    setV(n?.campos.map((c, i) => (i === 0 && /^(1|nombre|name|paciente)$/i.test(c) ? (d.paciente && !d.paciente.otros ? d.paciente.nombre : d.nombre).split(' ')[0] ?? '' : '')) ?? []);
  };
  const mandar = async () => {
    if (!p || falta || ocupado) return;
    setOcupado(true); setFallo('');
    try { toast('ok', await api.enviar('plantilla', { id: d.id, nombre: p.nombre, idioma: p.idioma, campos: p.campos.map((_, i) => v[i]!.trim()) })); elegir(''); }
    catch (e) { setFallo((e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); void mandar(); }}>
      <Seleccion etiqueta="Mensaje aprobado por Meta" valor={cual} onCambiar={elegir} placeholder="Elige un mensaje"
        opciones={datos.plantillas.map((x) => ({ valor: clave(x), etiqueta: `${titulo(x)}${x.idioma.startsWith('es') ? '' : ` (${x.idioma})`}` }))} />
      {p && <>
        {!!p.campos.length && <div className="grid gap-4 sm:grid-cols-2">{p.campos.map((c, i) => <Campo key={c} etiqueta={/^\d+$/.test(c) ? `Espacio ${c}` : c.replace(/_/g, ' ').replace(/^./, (x) => x.toUpperCase())} maxLength={300} value={v[i] ?? ''} onChange={(e) => { const n = [...v]; n[i] = e.target.value; setV(n); }} />)}</div>}
        <div className="flex flex-col gap-1" role="group" aria-label="Así lo lee el paciente"><span className="text-xs text-muted-foreground">Así lo lee el paciente</span><BurbujaChat propio>{llenarPlantilla(p, v)}</BurbujaChat></div>
        <p className="m-0 text-xs text-muted-foreground">{COSTO[p.categoria]}</p>
      </>}
      {fallo && <p role="alert" className="m-0 text-sm text-destructive-texto">{fallo}</p>}
      {p && <Boton type="submit" variante="primary" icono="send" className="self-end max-sm:w-full pointer-coarse:min-h-12" ocupado={ocupado} disabled={falta}>Enviar mensaje</Boton>}
    </form>
  );
}
