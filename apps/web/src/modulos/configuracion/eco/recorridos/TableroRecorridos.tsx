import { useEffect, useState } from 'react';
import type { ClaveRecorrido, GeneralRecorridos } from '@ecovita/shared';
import { Boton, Interruptor } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Vacio } from '@/components/ecognia/Vacio';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { invalidar, useConsulta } from '@/lib/consulta';
import { marcarVisto } from '@/marco/eco/api';
import { useNombreEco } from '@/marco/eco/identidad';
import * as api from '../api';
import { hacer } from '../comun';
import { ListaRecorridos } from './ListaRecorridos';
import { ModalPersona } from './ModalPersona';
import { ModalRecorrido } from './ModalRecorrido';
import { Personas } from './Personas';

/** eco-11 (Carlos, 26-dic-2026: «que usuario culmino su recorrido») · Configuraciones › Asistente IA › Recorridos. */
export function TableroRecorridos({ onGlobito }: { onGlobito: () => void }) {
  const nombre = useNombreEco(), { datos: d, error, recargar } = useConsulta(api.CLAVE_RECORRIDOS, api.panelRecorridos);
  const [persona, setPersona] = useState<number | null>(null), [edita, setEdita] = useState<ClaveRecorrido | null>(null), [ocupado, setOcupado] = useState(false);
  // eco-15: verlos aquí apaga sus avisos en la campanita
  const listo = !!d;
  useEffect(() => { if (listo) void marcarVisto({ tipo: 'opiniones' }).then(() => invalidar('/api/marco')).catch(() => undefined); }, [listo]);
  if (!d) return error ? <Vacio caso="error" titulo="No se pudieron cargar los recorridos" detalle={error} onReintentar={recargar} /> : <div className="flex flex-col gap-6" aria-busy="true"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>;
  const { bienvenida, sugerir } = d.ajustes, quien = d.personas.find((p) => p.id === persona);
  const poner = async (x: Partial<GeneralRecorridos>) => { setOcupado(true); await hacer(api.guardarGeneral({ bienvenida, sugerir, ...x })); setOcupado(false); };
  return (
    <div className="flex flex-col gap-6">
      <Personas d={d} onVer={setPersona} />
      <ListaRecorridos d={d} onEditar={setEdita} />
      <Card className="gap-4 p-6 max-sm:p-4">
        <h3 className="m-0 text-base font-semibold">Cómo los ofrece {nombre}</h3>
        <div className="flex flex-col gap-2 pointer-coarse:*:min-h-12">
          <Interruptor checked={bienvenida} disabled={ocupado} onChange={(e) => void poner({ bienvenida: e.target.checked })} etiqueta="Dar la bienvenida la primera vez que alguien entra" />
          <Interruptor checked={sugerir} disabled={ocupado} onChange={(e) => void poner({ sugerir: e.target.checked })} etiqueta="Sugerir en el globito los que cada quien no ha visto" />
        </div>
        {d.sinGlobo && Object.keys(d.ajustes.obligatorios).length > 0 && (
          <Aviso icono="bell-off" accion={<Boton tamano="sm" className="pointer-coarse:min-h-12" onClick={onGlobito}>Ir a Globito</Boton>}>El globito está en «Nunca», así que los obligatorios solo se ven al abrir la lista de recorridos.</Aviso>
        )}
        <p className="m-0 text-sm text-muted-foreground">Los obligatorios se recuerdan en el globito hasta que la persona los termina, aunque apagues las sugerencias. Quien apagó los avisos de {nombre} no ve la bienvenida ni los recordatorios.</p>
      </Card>
      {quien && <ModalPersona p={quien} onCerrar={() => setPersona(null)} />}
      {edita && <ModalRecorrido clave={edita} ajustes={d.ajustes} onCerrar={() => setEdita(null)} />}
    </div>
  );
}
