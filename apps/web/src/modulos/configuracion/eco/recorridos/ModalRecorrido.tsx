import { useState } from 'react';
import { NOMBRE_PUBLICO, PASOS_RECORRIDO, PUBLICOS_GLOBO, TEXTO_RECORRIDO, conNombre, introRecorrido, type AjustesRecorridos, type ClaveRecorrido, type ParaRecorrido } from '@ecovita/shared';
import { Boton, CampoArea, Interruptor, Modal, toast } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { useNombreEco } from '@/marco/eco/identidad';
import * as api from '../api';
import { tituloDe } from './comun';

/** Un recorrido: encendido, para quién es obligatorio y lo que explica cada paso. */
export function ModalRecorrido({ clave, ajustes, onCerrar }: { clave: ClaveRecorrido; ajustes: AjustesRecorridos; onCerrar: () => void }) {
  const nombre = useNombreEco(), suyos = ajustes.textos[clave] ?? {};
  // Cada explicación con la original al lado, para volver a ella y para guardar solo lo que cambió
  const lugares = [{ k: 'intro', titulo: 'Al empezar', de: introRecorrido(clave) }, ...PASOS_RECORRIDO[clave].map(([, t, x], i) => ({ k: t, titulo: `${i + 1}. ${conNombre(t, nombre)}`, de: x }))].map((l) => ({ ...l, de: conNombre(l.de, nombre) }));
  const [encendido, setEncendido] = useState(!ajustes.apagados.includes(clave)), [para, setPara] = useState<ParaRecorrido[]>(ajustes.obligatorios[clave] ?? []);
  const [textos, setTextos] = useState<Record<string, string>>(() => Object.fromEntries(lugares.map((l) => [l.k, suyos[l.k] ?? l.de])));
  const [error, setError] = useState(''), [ocupado, setOcupado] = useState(false), todos = para.includes('todos');
  const guardar = async () => {
    setOcupado(true); setError('');
    const cambiados = Object.fromEntries(lugares.map((l) => [l.k, textos[l.k]!.trim(), l.de] as const).filter(([, t, de]) => t && t !== de).map(([k, t]) => [k, t]));
    try { toast('ok', await api.guardarRecorrido({ clave, encendido, obligatorio: para, textos: cambiados })); onCerrar(); } catch (e) { setError((e as Error).message); setOcupado(false); }
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Recorrido: ${tituloDe(clave)}`} icono="compass" onSubmit={(e) => { e.preventDefault(); void guardar(); }}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <div className="pointer-coarse:*:min-h-12"><Interruptor checked={encendido} onChange={(e) => setEncendido(e.target.checked)} etiqueta="Encendido" /></div>
          {!encendido && <p className="m-0 text-sm text-muted-foreground">Nadie lo verá en la lista ni en el globito, y no cuenta en el avance. Lo ya terminado se conserva.</p>}
        </div>
        <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0" disabled={!encendido}>
          <legend className="mb-2 p-0 text-sm font-medium">Obligatorio para</legend>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 max-xs:grid-cols-1">
            <Casilla amplia className="pointer-coarse:min-h-12 pointer-coarse:items-center" etiqueta="Todos" checked={todos} onCheckedChange={(si) => setPara(si === true ? ['todos'] : [])} />
            {PUBLICOS_GLOBO.map((p) => <Casilla key={p} amplia className="pointer-coarse:min-h-12 pointer-coarse:items-center" disabled={todos} etiqueta={NOMBRE_PUBLICO[p]} checked={todos || para.includes(p)} onCheckedChange={(si) => setPara((l) => (si === true ? [...l, p] : l.filter((x) => x !== p)))} />)}
          </div>
          <p className="m-0 text-xs text-muted-foreground">{nombre} se lo recuerda hasta que lo termine, solo a quien tenga permiso para abrir el módulo.</p>
        </fieldset>
        <fieldset className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0">
          <legend className="mb-2 p-0 text-sm font-medium">Lo que explica</legend>
          {lugares.map((l) => (
            <div key={l.k} className="flex flex-col items-start gap-2">
              <CampoArea className="w-full" claseEntrada="min-h-16" contador="cerca" rows={2} etiqueta={l.titulo} ayuda={textos[l.k]!.trim() ? undefined : 'Vacía, se usa la original.'} maxLength={TEXTO_RECORRIDO} value={textos[l.k]} onChange={(e) => setTextos((x) => ({ ...x, [l.k]: e.target.value }))} />
              {textos[l.k]!.trim() !== l.de && <Boton variante="ghost" tamano="sm" icono="undo-2" className="pointer-coarse:min-h-12" aria-label={`Volver al original en «${l.titulo}»`} onClick={() => setTextos((x) => ({ ...x, [l.k]: l.de }))}>Volver al original</Boton>}
            </div>
          ))}
        </fieldset>
        {error && <p role="alert" className="m-0 text-sm text-destructive">{error}</p>}
      </div>
    </Modal>
  );
}
