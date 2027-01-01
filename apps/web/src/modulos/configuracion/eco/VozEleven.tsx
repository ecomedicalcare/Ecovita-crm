import { useEffect, useState } from 'react';
import { ECO_VOZ, MODELOS_ELEVEN, type AjustesVozEco, type VozEleven as Voz } from '@ecovita/shared';
import { Boton, CampoNumero, Interruptor, Seleccion } from '@/kit';
import * as api from './api';
import { ClaveEleven, type ClaveDe } from './ClaveEleven';

/** eco-9 · Lo de ElevenLabs: la clave, la voz de esta personalidad, el modelo y el tope del mes. */
interface P extends ClaveDe { a: AjustesVozEco; poner: (x: Partial<AjustesVozEco>) => void; conClave: boolean }
const GRUPO = { f: 'Mujer', m: 'Hombre' } as const;

export function VozEleven({ a, poner, clave, setClave, conClave, guardada, quitada, onQuitar }: P) {
  const [voces, setVoces] = useState<Voz[] | null>(null), [ocupado, setOcupado] = useState(false), [error, setError] = useState('');
  const elegida = a.eleven[a.personaje], modelo = MODELOS_ELEVEN.find((m) => m.id === a.modelo)!;
  const buscar = async () => {
    setOcupado(true); setError('');
    try { setVoces(await api.voces(clave)); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  };
  useEffect(() => { if (guardada) void buscar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const lista = [...(voces ?? [])].sort((x, y) => (x.genero ?? 'z').localeCompare(y.genero ?? 'z'));
  const opciones = lista.map((v) => ({ valor: v.id, etiqueta: v.detalle ? `${v.nombre} · ${v.detalle}` : v.nombre, grupo: v.genero ? GRUPO[v.genero] : 'Otras' }));
  if (elegida && !lista.some((v) => v.id === elegida.id)) opciones.unshift({ valor: elegida.id, etiqueta: elegida.nombre, grupo: 'Elegida' });
  return (
    <div className="grid grid-cols-2 gap-6 max-sm:grid-cols-1">
      <div className="col-span-full">
        <ClaveEleven clave={clave} setClave={(c) => { setClave(c); setError(''); }} guardada={guardada} quitada={quitada} onQuitar={(si) => { onQuitar(si); if (si) setVoces(null); }} error={error}>
          <Boton tamano="sm" icono="refresh-cw" className="pointer-coarse:min-h-12" ocupado={ocupado} disabled={!conClave} onClick={() => void buscar()}>Traer mis voces</Boton>
        </ClaveEleven>
      </div>
      <Seleccion etiqueta={`Voz de ${a.nombre || 'esta personalidad'}`} valor={elegida?.id ?? ''} deshabilitada={!opciones.length} placeholder={voces && !voces.length ? 'Tu cuenta no tiene voces' : 'Elige una voz'} opciones={opciones}
        ayuda="Cada personalidad recuerda la suya." onCambiar={(id) => { const v = lista.find((x) => x.id === id); if (v) poner({ eleven: { ...a.eleven, [a.personaje]: { id, nombre: v.nombre } } }); }} />
      <Seleccion etiqueta="Modelo" valor={a.modelo} onCambiar={(v) => poner({ modelo: v as AjustesVozEco['modelo'] })} ayuda={`${modelo.nota}. Unos US$${modelo.usd.toFixed(2)} por cada mil letras.`} opciones={MODELOS_ELEVEN.map((m) => ({ valor: m.id, etiqueta: m.nombre }))} />
      <CampoNumero etiqueta="Tope de letras al mes" valor={String(a.tope)} min={ECO_VOZ.tope.min} max={ECO_VOZ.tope.max} onCambiar={(v) => poner({ tope: Math.min(ECO_VOZ.tope.max, Math.max(0, Math.round(Number(v) || 0))) })}
        ayuda={`Hasta US$${((a.tope / 1000) * modelo.usd).toFixed(2)} al mes. Al llegar, sigue la voz gratuita.`} />
      <div className="flex flex-col gap-2">
        <Interruptor checked={a.montos} onChange={(e) => poner({ montos: e.target.checked })} etiqueta="Dejar que lea montos en pesos" />
        <p className="m-0 text-sm text-muted-foreground">Apagado, el dinero lo dice la voz gratuita. A ElevenLabs nunca van nombres, cédulas ni teléfonos.</p>
      </div>
    </div>
  );
}
