import type { ReactNode } from 'react';
import { Boton, Campo } from '@/kit';

/** La clave de ElevenLabs (nunca vuelve a la pantalla). La misma sirve para la voz y para el micrófono. */
export interface ClaveDe { clave: string; setClave: (c: string) => void; guardada: boolean; quitada: boolean; onQuitar: (si: boolean) => void }

export function ClaveEleven({ clave, setClave, guardada, quitada, onQuitar, error, children }: ClaveDe & { error?: string | null; /** Otro botón, antes de «Quitar la clave». */ children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Campo etiqueta="Clave de ElevenLabs" type="password" autoComplete="new-password" spellCheck={false} value={clave} maxLength={200} placeholder={guardada ? 'Guardada' : quitada ? 'Sin clave' : 'sk_…'} error={error || null}
        ayuda={`${guardada ? 'Escribe otra para cambiarla. ' : quitada ? 'La clave se quitará al guardar. ' : ''}Se guarda cifrada y no vuelve a verse. El plan gratis de ElevenLabs no permite uso comercial.`} onChange={(e) => setClave(e.target.value)} />
      <div className="flex flex-wrap gap-2 empty:hidden">
        {children}
        {guardada && <Boton tamano="sm" variante="ghost" icono="trash-2" className="pointer-coarse:min-h-12" onClick={() => onQuitar(true)}>Quitar la clave</Boton>}
        {quitada && !clave && <Boton tamano="sm" variante="ghost" icono="rotate-ccw" className="pointer-coarse:min-h-12" onClick={() => onQuitar(false)}>Deshacer</Boton>}
      </div>
    </div>
  );
}
