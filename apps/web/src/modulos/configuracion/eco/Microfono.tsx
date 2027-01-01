import { ECO_OIDO, type AjustesVozEco, type PanelVozEco } from '@ecovita/shared';
import { Alternar, CampoNumero, Interruptor } from '@/kit';
import { Card } from '@/components/ui/card';
import { ClaveEleven, type ClaveDe } from './ClaveEleven';

/** Hablarle por voz (Carlos, 1-ene-2027): con ElevenLabs o con el dictado del navegador, sin descargar nada. */
const APAGADO = 'm-0 text-sm text-muted-foreground';
const FALLA: Record<string, string> = {
  voz_clave: 'ElevenLabs no aceptó la clave. Revisa que permita convertir voz en texto.',
  voz_saldo: 'A la cuenta de ElevenLabs no le queda saldo.',
  voz_ocupada: 'ElevenLabs estaba ocupado.',
  voz_conexion: 'No hubo conexión con ElevenLabs.',
};

export function Microfono({ a, poner, uso, conClave, clave }: { a: AjustesVozEco; poner: (x: Partial<AjustesVozEco>) => void; uso: PanelVozEco['oido']; conClave: boolean; /** Sin ella, la clave se pide en «Voz». */ clave: ClaveDe | null }) {
  const nube = a.oido_motor === 'elevenlabs';
  return (
    <Card className="gap-6 p-6 max-sm:p-4">
      <div className="flex flex-col gap-2">
        <h3 className="m-0 text-base font-semibold">Hablarle por voz</h3>
        <div className="pointer-coarse:*:min-h-12"><Interruptor checked={a.oido} onChange={(e) => poner({ oido: e.target.checked })} etiqueta="Mostrar el micrófono" /></div>
        <p className={APAGADO}>No se descarga nada y Ecognia no guarda el audio.</p>
      </div>
      {a.oido && (
        <div className="flex flex-col gap-2">
          <h4 className="m-0 text-sm font-semibold">Quién entiende lo que se dice</h4>
          <Alternar className="self-start" etiqueta="Quién entiende lo que se dice" valor={a.oido_motor} onCambiar={(v) => poner({ oido_motor: v as AjustesVozEco['oido_motor'] })}
            opciones={[{ valor: 'elevenlabs', etiqueta: 'ElevenLabs' }, { valor: 'gratis', etiqueta: 'Solo gratis' }]} />
          <p className={APAGADO}>{!nube ? 'El dictado que ya trae cada navegador, sin costo. El audio lo entiende Google o Apple. En Firefox no hay, así que ahí no se ve el micrófono.'
            : conClave ? 'El audio va a ElevenLabs. Si falla o llega al tope, sigue el dictado gratis del navegador, que usa Google o Apple.'
              : 'Falta la clave de ElevenLabs. Mientras tanto se usa el dictado gratis del navegador, que usa Google o Apple.'}</p>
        </div>
      )}
      {a.oido && nube && (
        <>
          {clave && <ClaveEleven {...clave} />}
          <div className="flex flex-col gap-2">
            <CampoNumero etiqueta="Tope de minutos al mes" valor={String(a.oido_tope)} min={0} max={ECO_OIDO.tope.max} onCambiar={(v) => poner({ oido_tope: Math.min(ECO_OIDO.tope.max, Math.max(0, Math.round(Number(v) || 0))) })}
              ayuda={`Hasta US$${(a.oido_tope * ECO_OIDO.usdMinuto).toFixed(2)} al mes. Van ${uso.minutos.toLocaleString('es-DO')} este mes.`} />
            {conClave && uso.falla && <p role="status" className="m-0 text-sm text-destructive">La última vez no funcionó. {FALLA[uso.falla] ?? 'ElevenLabs respondió con un error.'}</p>}
          </div>
          <p className={APAGADO}>Lo que se dice puede llevar nombres de pacientes. En tu cuenta de ElevenLabs, apaga el uso de tus datos para entrenar sus modelos.</p>
        </>
      )}
    </Card>
  );
}
