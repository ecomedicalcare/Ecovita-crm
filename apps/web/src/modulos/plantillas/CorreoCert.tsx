import { useEffect, useRef, useState } from 'react';
import { CORREO_CERT_DEFECTO, VARIABLES_CORREO_CERT, correoCertHtml, rellenar, type PlantillaCorreoCert, type VarsCorreoCert, rutaValidar } from '@ecovita/shared';
import { Alternar, Boton, Icono, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_CORREO, correoPlantilla, guardarCorreo } from '../certificados/api';
import { HojaSellada } from '../certificados/SelloApostilla';
import './plantillas-3.css';
import { EnlaceCorreos } from './correos/EnlaceCorreos';

/**
 * Plantillas › Certificados › Correo al paciente (pedido de Carlos, 19-nov-2026): el correo del certificado y el de la
 * apostilla, con variables y la vista previa tal como le llega al paciente. En la apostilla, la hoja recibe el sello.
 */
type Cual = 'cert' | 'apostilla';
const EJEMPLO: VarsCorreoCert = { paciente: 'María Pérez', numero: 'CERT-2026-0142', tipo: 'Viaje', fecha: '19/11/2026', destino: 'España', centro: 'Clínica Demo',
  enlace: `${location.origin}${rutaValidar('certificado', 'ejemplo')}` };
const CAMPOS: Record<Cual, [keyof PlantillaCorreoCert, keyof PlantillaCorreoCert]> = { cert: ['asunto', 'cuerpo'], apostilla: ['ap_asunto', 'ap_cuerpo'] };

export function CorreoCert() {
  const { datos } = useConsulta(CLAVE_CORREO, correoPlantilla, { mantener: true });
  const [p, setP] = useState<PlantillaCorreoCert | null>(null);
  const [cual, setCual] = useState<Cual>('cert');
  const [ocupado, setOcupado] = useState(false);
  const [vez, setVez] = useState(0);
  const ult = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);
  useEffect(() => { if (datos && !p) setP(datos); }, [datos, p]);
  if (!p) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  const [ka, kc] = CAMPOS[cual], cambios = !!datos && (Object.keys(p) as (keyof PlantillaCorreoCert)[]).some((k) => p[k] !== datos[k]);
  const poner = (k: keyof PlantillaCorreoCert, v: string) => setP({ ...p, [k]: v });
  const insertar = (v: string) => {
    const el = ult.current, k = el?.name === ka ? ka : kc, t = p[k], a = el?.selectionStart ?? t.length, z = el?.selectionEnd ?? a;
    poner(k, t.slice(0, a) + v + t.slice(z));
    if (el) requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = a + v.length; });
  };
  const guardar = async () => {
    setOcupado(true);
    try { const r = await guardarCorreo(p); setP(r.plantilla); toast('ok', r.msg); }
    catch (e) { toast('error', (e as Error).message); }
    finally { setOcupado(false); }
  };
  return (
    <section className="pl-sec pl-correo">
      <header className="pl-sec__cab"><h2>Correo al paciente</h2>
        <p>El mensaje que acompaña al certificado y el que se envía cuando vuelve apostillado del MIREX. Toca una variable para ponerla donde está el cursor.</p>
        <EnlaceCorreos correo={cual === 'apostilla' ? 'apostilla' : 'certificado'} /></header>
      <div className="pl-correo__grid">
        <div className="ck-card pl-correo__ed">
          <Alternar etiqueta="Correo" valor={cual} onCambiar={(v) => setCual(v as Cual)}
            opciones={[{ valor: 'cert', etiqueta: 'Certificado', icono: 'scroll-text' }, { valor: 'apostilla', etiqueta: 'Apostillado', icono: 'stamp' }]} />
          <label className="ck-field"><span className="ck-lbl">Asunto</span>
            <input name={ka} className="ck-input" maxLength={160} value={p[ka]} onFocus={(e) => { ult.current = e.currentTarget; }} onChange={(e) => poner(ka, e.target.value)} /></label>
          <label className="ck-field"><span className="ck-lbl">Mensaje</span>
            <textarea name={kc} className="ck-textarea scroll-sutil" rows={8} maxLength={3000} value={p[kc]} onFocus={(e) => { ult.current = e.currentTarget; }} onChange={(e) => poner(kc, e.target.value)} /></label>
          <div className="pl-vars" role="group" aria-label="Insertar variable"><span>Insertar:</span>
            {VARIABLES_CORREO_CERT.map(([v, d]) => <button key={v} type="button" title={d} onMouseDown={(e) => e.preventDefault()} onClick={() => insertar(v)}>{v}</button>)}
          </div>
          <div className="pl-correo__acts">
            <Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={() => setP({ ...p, [ka]: CORREO_CERT_DEFECTO[ka], [kc]: CORREO_CERT_DEFECTO[kc] })}>El de siempre</Boton>
            <Boton variante="primary" tamano="sm" icono="save" ocupado={ocupado} disabled={!cambios} onClick={() => void guardar()}>Guardar correos</Boton>
          </div>
        </div>
        <div className="pl-correo__prev">
          <div className="pl-correo__cab">
            <span><Icono n="mail" /> <b>{rellenar(p[ka], EJEMPLO)}</b></span>
            {cual === 'apostilla' && <Boton variante="ghost" tamano="sm" icono="stamp" onClick={() => setVez((x) => x + 1)}>Sellar de nuevo</Boton>}
          </div>
          {cual === 'apostilla' && <div className="pl-correo__sello" aria-label="Así se sella el certificado con la apostilla">
            <HojaSellada key={vez} estado="listo" numero={EJEMPLO.numero} destino={EJEMPLO.destino} fecha={EJEMPLO.fecha} />
            <p><b>Así se sella</b> el certificado cuando vuelve del MIREX. En el correo, la miniatura recibe el mismo sello (con animación en los clientes que la admiten).</p>
          </div>}
          <iframe key={`${cual}-${vez}`} className="pl-correo__marco" title="Vista previa del correo" sandbox="" srcDoc={correoCertHtml(p[kc], EJEMPLO, cual === 'apostilla')} />
        </div>
      </div>
    </section>
  );
}
