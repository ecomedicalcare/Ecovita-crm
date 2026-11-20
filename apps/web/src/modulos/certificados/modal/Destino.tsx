import { PAISES_DESTINO } from '@ecovita/shared';
import { Icono, Interruptor } from '@/kit';
import { HojaSellada } from '../SelloApostilla';
import type { FormCert } from './estado';

/**
 * País de destino y apostilla (pedido de Carlos, 19-nov-2026). Al marcar «Se va a apostillar» la vista previa recibe el
 * sello: así se ve cómo quedará el certificado cuando vuelva del MIREX. Va en todos los tipos (también escolar o laboral
 * para estudiar o trabajar fuera); en «Viaje» se muestra con el título del viaje.
 */
export function Destino({ f, poner, numero }: { f: FormCert; poner: (c: Partial<FormCert>) => void; numero?: string }) {
  const viaje = f.tipo === 'viaje';
  return (
    <div className="sw3-section">
      <div className="sw3-legend"><Icono n={viaje ? 'plane' : 'globe'} /> {viaje ? 'Destino del viaje y apostilla' : 'Uso en el extranjero'} <small className="sw3-opc">(opcional)</small></div>
      <div className="ap-sec">
        <div className="ap-sec__campos">
          <div className="sw3-fgroup">
            <label htmlFor="cert-destino">País de destino</label>
            <input id="cert-destino" className="ck-input" list="cert-paises" maxLength={80} placeholder="Ej.: España" value={f.destino} onChange={(e) => poner({ destino: e.target.value })} />
            <datalist id="cert-paises">{PAISES_DESTINO.map((p) => <option key={p} value={p} />)}</datalist>
          </div>
          <label className={`ap-sec__switch${f.apostillar ? ' is-on' : ''}`}>
            <Interruptor checked={f.apostillar} onChange={(e) => poner({ apostillar: e.target.checked })} aria-label="El certificado se va a apostillar" />
            <span><b>Se va a apostillar</b>
              <p className="ap-sec__ayuda">Se legaliza en el MIREX para que valga en {f.destino.trim() || 'el extranjero'}. Al volver, sube el documento apostillado desde el detalle y envíalo al paciente.</p></span>
          </label>
        </div>
        <HojaSellada estado={f.apostillar ? 'pendiente' : null} numero={numero || 'CERT-…'} destino={f.destino.trim() || null} />
      </div>
    </div>
  );
}
