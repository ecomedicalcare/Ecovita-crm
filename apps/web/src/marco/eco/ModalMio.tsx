import { useState } from 'react';
import { EQUIPOS_ECO, type EquipoEco, type MiEco, type PersonalEco, type SitioEco } from '@ecovita/shared';
import { Boton, Interruptor, Modal, Seleccion, toast } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { Skeleton } from '@/components/ui/skeleton';
import { invalidar, useConsulta } from '@/lib/consulta';
import * as api from './api';
import { useNombreEco } from './identidad';

const EQUIPO: Record<EquipoEco, string> = { computadora: 'En la computadora', tablet: 'En la tablet', celular: 'En el celular' };
const SITIO: Record<SitioEco, string> = { abajo: 'Abajo a la derecha', cabecera: 'En la cabecera', ambos: 'En los dos lados', oculto: 'Oculta' };

/** eco-12 (Carlos, 26-dic-2026) · Lo que cada persona cambia de Eco para sí misma, si la clínica lo permite. */
export function ModalMio({ onCerrar, onMemoria }: { onCerrar: () => void; /** eco-21 · Lo que Eco recuerda de esta persona; falta si no puede usar la IA de pago. */ onMemoria?: () => void }) {
  const nombre = useNombreEco(), { datos, error, recargar } = useConsulta(api.CLAVE_MIO, api.mio);
  const [cambio, setCambio] = useState<Partial<PersonalEco>>({}), [ocupado, setOcupado] = useState(false), [fallo, setFallo] = useState('');
  const guardar = async (d: MiEco) => {
    setOcupado(true); setFallo('');
    try { toast('ok', (await api.guardarMio({ ...d.mio, ...cambio })).mensaje); invalidar('/api/eco/'); onCerrar(); } catch (e) { setFallo((e as Error).message); setOcupado(false); }
  };
  const m = datos && { ...datos.mio, ...cambio };
  const mover = (e: EquipoEco, v: string) => { const { [e]: _, ...sitio } = m!.sitio; setCambio((c) => ({ ...c, sitio: v ? { ...sitio, [e]: v as SitioEco } : sitio })); };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`${nombre} a tu manera`} icono="sliders-horizontal" tamano="sm" onSubmit={(e) => { e.preventDefault(); if (datos) void guardar(datos); }}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" ocupado={ocupado} disabled={!datos} onClick={() => datos && void guardar(datos)}>Guardar</Boton></>}>
      {!datos || !m ? (error ? <Vacio caso="error" titulo="No se pudieron cargar tus ajustes" detalle={error} onReintentar={recargar} /> : <Skeleton className="h-64" />) : (
        <div className="flex flex-col gap-6">
          <p className="m-0 text-sm text-muted-foreground">Solo cambia para ti, en todos tus equipos.</p>
          <div className="flex flex-col gap-2 pointer-coarse:*:min-h-12">
            <Interruptor checked={m.sin_voz} onChange={(e) => setCambio((c) => ({ ...c, sin_voz: e.target.checked }))} etiqueta="Silenciar la voz" />
            {datos.globo && <Interruptor checked={m.sin_globo} onChange={(e) => setCambio((c) => ({ ...c, sin_globo: e.target.checked }))} etiqueta="Ocultar el globito" />}
          </div>
          <div className="flex flex-col gap-4">
            <h3 className="m-0 text-base font-semibold">Dónde ves la esfera</h3>
            {EQUIPOS_ECO.map((e) => (
              <Seleccion key={e} etiqueta={EQUIPO[e]} valor={m.sitio[e] ?? ''} onCambiar={(v) => mover(e, v)}
                opciones={[{ valor: '', etiqueta: `Como la clínica: ${SITIO[datos.clinica[e]].toLowerCase()}` }, ...Object.entries(SITIO).map(([valor, etiqueta]) => ({ valor, etiqueta }))]} />
            ))}
            <p className="m-0 text-xs text-muted-foreground">Si la ocultas, {nombre} sigue en el menú de tu cuenta y en Ctrl+K.</p>
          </div>
          {onMemoria && (
            <div className="flex flex-col items-start gap-2">
              <h3 className="m-0 text-base font-semibold">Lo que recuerdo de ti</h3>
              <Boton icono="brain" className="max-sm:w-full pointer-coarse:min-h-12" onClick={onMemoria}>Ver o cambiar</Boton>
            </div>
          )}
          {fallo && <p role="alert" className="m-0 text-sm text-destructive">{fallo}</p>}
        </div>
      )}
    </Modal>
  );
}
