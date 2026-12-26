import { useEffect, useRef, useState } from 'react';
import { CORREO_CERT_DEFECTO, VARIABLES_CORREO_CERT, correoCertHtml, rellenar, type PlantillaCorreoCert, type VarsCorreoCert, rutaValidar } from '@ecovita/shared';
import { Alternar, Boton, Campo, Cargando, Icono, Tarjeta, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_CORREO, correoPlantilla, guardarCorreo } from '../certificados/api';
import { HojaSellada } from '../certificados/SelloApostilla';
import { SEC, SEC_CAB, VARS } from './clases';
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
  if (!p) return <Cargando n={2} />;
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
    <section className={SEC}>
      <header className={SEC_CAB}><h2>Correo al paciente</h2>
        <p>El mensaje que acompaña al certificado y el que se envía cuando vuelve apostillado del MIREX. Toca una variable para ponerla donde está el cursor.</p>
        <EnlaceCorreos correo={cual === 'apostilla' ? 'apostilla' : 'certificado'} /></header>
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
        <Tarjeta clase="flex min-w-0 flex-col gap-4 p-4">
          <Alternar etiqueta="Correo" valor={cual} onCambiar={(v) => setCual(v as Cual)}
            className="self-start" opciones={[{ valor: 'cert', etiqueta: 'Certificado', icono: 'scroll-text' }, { valor: 'apostilla', etiqueta: 'Apostillado', icono: 'stamp' }]} />
          <Campo etiqueta="Asunto" name={ka} maxLength={160} value={p[ka]} onFocus={(e) => { ult.current = e.currentTarget; }} onChange={(e) => poner(ka, e.target.value)} />
          <label className="flex min-w-0 flex-col gap-2"><span className="text-xs font-bold tracking-wide">Mensaje</span>
            <textarea name={kc} className="scroll-sutil min-h-24 w-full resize-y rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground outline-none hover:border-primary/40 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20" rows={8} maxLength={3000} value={p[kc]} onFocus={(e) => { ult.current = e.currentTarget; }} onChange={(e) => poner(kc, e.target.value)} /></label>
          <div className={VARS} role="group" aria-label="Insertar variable"><span>Insertar:</span>
            {VARIABLES_CORREO_CERT.map(([v, d]) => <button key={v} type="button" title={d} onMouseDown={(e) => e.preventDefault()} onClick={() => insertar(v)}>{v}</button>)}
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t border-dashed border-border pt-4">
            <Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={() => setP({ ...p, [ka]: CORREO_CERT_DEFECTO[ka], [kc]: CORREO_CERT_DEFECTO[kc] })}>El de siempre</Boton>
            <Boton variante="soft" tamano="sm" icono="save" ocupado={ocupado} disabled={!cambios} onClick={() => void guardar()}>Guardar correos</Boton>
          </div>
        </Tarjeta>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm text-muted-foreground [&>span]:inline-flex [&>span]:min-w-0 [&>span]:items-center [&>span]:gap-2 [&_b]:text-foreground [&_b]:wrap-anywhere">
            <span><Icono n="mail" /> <b>{rellenar(p[ka], EJEMPLO)}</b></span>
            {cual === 'apostilla' && <Boton variante="ghost" tamano="sm" icono="stamp" onClick={() => setVez((x) => x + 1)}>Sellar de nuevo</Boton>}
          </div>
          {cual === 'apostilla' && <div className="flex items-center gap-4 rounded-lg bg-muted p-4 max-sm:flex-col max-sm:text-center [&>p]:m-0 [&>p]:text-sm [&>p]:leading-normal [&>p]:text-muted-foreground [&_p_b]:text-foreground" aria-label="Así se sella el certificado con la apostilla">
            <HojaSellada key={vez} estado="listo" numero={EJEMPLO.numero} destino={EJEMPLO.destino} fecha={EJEMPLO.fecha} />
            <p><b>Así se sella</b> el certificado cuando vuelve del MIREX. En el correo, la miniatura recibe el mismo sello (con animación en los clientes que la admiten).</p>
          </div>}
          <iframe key={`${cual}-${vez}`} className="h-152 w-full rounded-lg border border-border bg-muted max-sm:h-140" title="Vista previa del correo" sandbox="" srcDoc={correoCertHtml(p[kc], EJEMPLO, cual === 'apostilla')} />
        </div>
      </div>
    </section>
  );
}
