import { useState } from 'react';
import { ajustesBandejaSchema, type PanelBandeja } from '@ecovita/shared';
import { Boton, BotonEnlace, CampoArea, CampoNumero, Interruptor, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Vacio } from '@/components/ecognia/Vacio';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorApi } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { usd } from './comun';

const lineas = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean);

function Formulario({ d }: { d: PanelBandeja }) {
  const [limite, setLimite] = useState(String(d.limite)), [tags, setTags] = useState(d.etiquetas.join('\n')), [ia, setIa] = useState({ sugerir: d.sugerir, resumir: d.resumir });
  const [e, setE] = useState<Record<string, string>>({}), [ocupado, setOcupado] = useState(false);
  const sucio = limite !== String(d.limite) || lineas(tags).join('\n') !== d.etiquetas.join('\n') || ia.sugerir !== d.sugerir || ia.resumir !== d.resumir;
  const guardar = async () => {
    const v = ajustesBandejaSchema.safeParse({ ...ia, limite: limite === '' ? Number.NaN : Number(limite), etiquetas: lineas(tags) });
    if (!v.success) return setE(Object.fromEntries(v.error.issues.map((i) => [String(i.path[0]), i.path[0] === 'limite' && limite === '' ? 'Escribe un número.' : i.message])));
    setOcupado(true); setE({});
    try { toast('ok', await api.guardarBandeja(v.data)); }
    catch (err) { const campo = err instanceof ErrorApi ? (err.codigo ?? '') : ''; setE({ [['limite', 'etiquetas'].includes(campo) ? campo : 'general']: (err as Error).message }); }
    finally { setOcupado(false); }
  };
  return (
    <form data-cfg-sucio={sucio ? '' : undefined} className="flex flex-col gap-6" noValidate onSubmit={(ev) => { ev.preventDefault(); void guardar(); }}>
      <div className="flex flex-col gap-2"><h3 className="m-0 text-base font-semibold">Bandeja de Conversaciones</h3><p className="m-0 text-sm text-muted-foreground">Cómo trabaja el personal cuando contesta a los pacientes.</p></div>
      <CampoNumero etiqueta="Avisar cuando espere más de (minutos)" valor={limite} onCambiar={setLimite} min={1} max={1440} error={e.limite} ayuda="La espera se pone en rojo al pasar de ese tiempo." />
      <CampoArea etiqueta="Etiquetas" rows={5} value={tags} error={e.etiquetas} onChange={(ev) => setTags(ev.target.value)} ayuda="Una por línea, hasta 12. Sirven para filtrar y contar de qué escriben." />
      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-2 pointer-coarse:*:min-h-12">
          <Interruptor checked={ia.sugerir} disabled={!d.con_ia && !ia.sugerir} onChange={(ev) => setIa({ ...ia, sugerir: ev.target.checked })} etiqueta="La IA sugiere respuestas" />
          <Interruptor checked={ia.resumir} disabled={!d.con_ia && !ia.resumir} onChange={(ev) => setIa({ ...ia, resumir: ev.target.checked })} etiqueta="La IA resume la conversación al tomarla" />
        </div>
        {d.con_ia ? <p className="m-0 text-sm text-muted-foreground">Al usarlas, los mensajes de esa conversación salen hacia el proveedor de la IA con los nombres, cédulas, teléfonos y correos tapados. Lo demás que escriba el paciente, como una dirección o de qué se queja, sí sale. Lo sugerido nunca se envía solo. Este mes van {usd(d.gastado)} de {usd(d.tope)}.</p>
          : <Aviso tono="info" titulo="Falta la clave de una IA" accion={<BotonEnlace tamano="sm" href="/configuracion/inteligencia?s=ia">Abrir IA y claves</BotonEnlace>}>Sin ella no se pueden encender las sugerencias ni los resúmenes.</Aviso>}
      </div>
      {e.general && <Aviso tono="peligro" titulo="No se guardó">{e.general}</Aviso>}
      <Boton type="submit" variante="primary" className="self-start max-sm:w-full pointer-coarse:min-h-12" ocupado={ocupado}>Guardar bandeja</Boton>
    </form>
  );
}

/** Ronda 3 · Comunicación › Canales: el tiempo de aviso, las etiquetas y la ayuda de la IA (apagada de fábrica). */
export function Bandeja() {
  const { datos: d, error, recargar } = useConsulta(api.CLAVE_BANDEJA, api.panelBandeja);
  return <Card className="gap-6 p-6 max-sm:p-4" role="region" aria-label="Bandeja de Conversaciones">{d ? <Formulario d={d} /> : error ? <Vacio caso="error" titulo="No se pudo cargar la bandeja" detalle={error} onReintentar={() => void recargar()} /> : <Skeleton className="h-64" />}</Card>;
}
