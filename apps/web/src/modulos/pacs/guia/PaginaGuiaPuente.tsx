import { useEffect, useState } from 'react';
import type { DatosPuentes } from '@ecovita/shared';
import { Alternar, Boton, BotonEnlace, Icono } from '@/kit';
import { Progress } from '@/components/ui/progress';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { ModalCodigo } from '../../configuracion/secciones/PacsPuenteCodigo';
import { Migas } from '../comun/Bloques';
import { rutas } from '../api';
import { AYUDA, PASOS_EQUIPO } from './pasos-equipo';
import { PASOS_INSTALAR, ZIP, type Ctx, type So } from './pasos-instalar';
import { Paso } from './piezas';

/**
 * pacs-d4 · Guía del puente (Carlos 23-dic-2026): «una guía paso a paso de cómo configurar todo esto tanto en Windows
 * como en Mac… para que el usuario lo descargue o lo lea en vivo y vaya haciendo cada cosa». Se lee en el celular
 * mientras se trabaja en la computadora: cada paso se marca «Listo» (se recuerda en este navegador), el estado del puente
 * y de los equipos se ve en vivo, y se imprime o se guarda en PDF con «Imprimir».
 */
const URL_PUENTES = '/api/pacs/puente_listar';
const PASOS = [...PASOS_INSTALAR, ...PASOS_EQUIPO];
const LLAVE_SO = 'ecognia:guia-puente:so';
/** La computadora elegida la última vez; si no, la del navegador (en el celular se elige a mano). */
function soInicial(): So {
  try { const v = localStorage.getItem(LLAVE_SO); if (v === 'windows' || v === 'mac') return v; } catch { /* sin almacenamiento */ }
  return /Macintosh|Mac OS X/i.test(navigator.userAgent) && !/iPhone|iPad/i.test(navigator.userAgent) ? 'mac' : 'windows';
}
const llave = (so: So) => `ecognia:guia-puente:${so}`;

function leerHechos(so: So): string[] {
  try { const v: unknown = JSON.parse(localStorage.getItem(llave(so)) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []; }
  catch { return []; }
}

export default function PaginaGuiaPuente() {
  const [so, setSo] = useState<So>(soInicial);
  const [hechos, setHechos] = useState<string[]>(() => leerHechos(so));
  const [codigo, setCodigo] = useState(false);
  const { datos } = useConsulta<DatosPuentes>(URL_PUENTES, () => api<DatosPuentes>(URL_PUENTES), { cadaMs: 15_000 });
  useEffect(() => { setHechos(leerHechos(so)); try { localStorage.setItem(LLAVE_SO, so); } catch { /* sin almacenamiento */ } }, [so]);
  const marcar = (id: string, v: boolean) => {
    const n = v ? [...new Set([...hechos, id])] : hechos.filter((x) => x !== id);
    setHechos(n);
    try { localStorage.setItem(llave(so), JSON.stringify(n)); } catch { /* sin almacenamiento: solo dura esta visita */ }
  };
  const ctx: Ctx = { so, origen: window.location.origin, datos, abrirCodigo: () => setCodigo(true) };
  const listos = PASOS.filter((p) => hechos.includes(p.id)).length;
  const siguiente = PASOS.find((p) => !hechos.includes(p.id));

  return (
    <div className="ck-page ck-apilado">
      <Migas tramos={[{ t: 'PACS', a: rutas.lista, icono: 'monitor' }, { t: 'Guía del puente' }]} />
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="book-open" /></span> Guía del puente con los equipos</h1>
          <p className="ck-sub">Paso a paso para que las imágenes del ecógrafo lleguen solas al estudio del paciente. Ábrela en el celular y ve
            marcando cada paso mientras trabajas en la computadora.</p></div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <Boton variante="ghost" icono="printer" onClick={() => window.print()}>Imprimir o guardar en PDF</Boton>
          <BotonEnlace variante="soft" icono="download" href={ZIP} download>Descargar el instalador</BotonEnlace>
        </div>
      </header>
      <section className="ck-card grid gap-4 p-4 sm:p-6 print:hidden" aria-label="Computadora y avance">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Alternar etiqueta="Computadora donde va el puente" valor={so} onCambiar={(v) => setSo(v as So)}
            opciones={[{ valor: 'windows', etiqueta: 'Windows', icono: 'monitor' }, { valor: 'mac', etiqueta: 'Mac', icono: 'apple' }]} />
          <p className="m-0 text-sm text-muted-foreground" aria-live="polite"><b className="text-foreground">{listos} de {PASOS.length}</b> pasos listos
            {siguiente ? <> · sigue: <a className="text-primary underline-offset-4 hover:underline" href={`#paso-${siguiente.id}`}>{siguiente.titulo}</a></> : ' · ¡todo listo!'}</p>
        </div>
        <Progress value={Math.round((listos / PASOS.length) * 100)} aria-label="Avance de la guía" />
      </section>
      <p className="m-0 hidden text-sm print:block">Guía para {so === 'windows' ? 'Windows' : 'Mac'} · Ecognia {ctx.origen}</p>
      {PASOS.map((p, i) => (
        <Paso key={`${so}-${p.id}`} n={i + 1} id={p.id} titulo={p.titulo} icono={p.icono} listo={hechos.includes(p.id)} onListo={(v) => marcar(p.id, v)}>
          {p.cuerpo(ctx)}
        </Paso>
      ))}
      <article id={`paso-${AYUDA.id}`} aria-labelledby="paso-ayuda-t" className="ck-card grid min-w-0 gap-4 p-4 sm:p-6">
        <h2 id="paso-ayuda-t" className="m-0 flex items-center gap-2 text-base font-semibold"><span className="grid size-8 flex-none place-items-center rounded-full bg-muted text-muted-foreground" aria-hidden><Icono n={AYUDA.icono} /></span> {AYUDA.titulo}</h2>
        {AYUDA.cuerpo(ctx)}
      </article>
      <ModalCodigo abierto={codigo} onCerrar={() => setCodigo(false)} />
    </div>
  );
}
