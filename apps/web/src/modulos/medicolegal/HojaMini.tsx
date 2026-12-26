import { Link } from 'react-router-dom';
import type { DetalleDl } from '@ecovita/shared';
import { Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { urlDoc } from './eventos';
import { dmy, tit } from './util';

/**
 * Hoja en miniatura del panel: membrete, título, extracto, firmas y el sello del estado (verificado, revocado, anulado o
 * por firmar). Es papel: blanca también en oscuro. Abre el documento.
 */
const SELLO = { ok: 'border-ok text-ok-texto', rev: 'border-revocado text-revocado', anu: 'border-destructive text-destructive-texto', pen: 'border-aviso text-aviso-texto' } as const;

function Firma({ rol, img, nom }: { rol: string; img?: string; nom: string }) {
  return (
    <span className="flex min-w-0 flex-col items-center text-center">
      {img ? <img src={img} alt="" className="h-8 w-full border-b border-hoja-dl-suave object-contain" /> : <i className="block h-8 w-full border-b border-hoja-dl-suave" />}
      <b className="mt-1 max-w-full truncate text-xs font-bold">{nom || '—'}</b>
      <small className="text-xs tracking-wide text-hoja-dl-suave uppercase">{rol}</small>
    </span>
  );
}

export function HojaMini({ d }: { d: DetalleDl }) {
  const s = ({ firmado: d.integro === false ? ['NO COINCIDE', 'anu'] : ['VERIFICADO', 'ok'], revocado: ['REVOCADO', 'rev'], anulado: ['ANULADO', 'anu'], pendiente: ['POR FIRMAR', 'pen'] } as const)[d.estado_ef] ?? ['', 'ok'];
  return (
    <Link className="group relative flex flex-col gap-2 overflow-hidden rounded-lg border border-hoja-dl-linea bg-hoja-dl p-4 text-hoja-dl-texto no-underline shadow-hoja-dl transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      to={urlDoc(d.id)} title="Abrir el documento">
      <span className="flex items-center justify-between gap-2 border-b-2 border-hoja-dl-membrete pb-2">
        <b className="truncate text-xs font-extrabold">{d.clinica || 'Documento oficial'}</b><span className="font-mono text-xs font-semibold text-hoja-dl-membrete">{d.codigo}</span></span>
      <b className="self-center text-center text-sm font-extrabold tracking-wide">{d.tipo_doc.toLocaleUpperCase('es')}</b>
      {d.extracto ? <p className="m-0 line-clamp-3 text-xs leading-relaxed text-hoja-dl-suave">{d.extracto}</p>
        : <p className="m-0 flex flex-col gap-2 [&>i]:block [&>i]:h-1 [&>i]:rounded-sm [&>i]:bg-hoja-dl-linea [&>i:last-child]:w-3/5"><i /><i /><i /></p>}
      <span className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {d.firmante_tipo === 'representante' ? <Firma rol="Representante" img={d.firma_pac} nom={d.firmante_nombre} />
          : <Firma rol="Paciente" img={d.firma_pac} nom={d.estado === 'pendiente' ? d.pac_completo : d.firmado_como || d.pac_completo} />}
        {d.testigo_nombre && <Firma rol="Testigo" img={d.firma_tes} nom={d.testigo_nombre} />}
        <Firma rol="Médico" nom={d.medico_nombre ? `${tit(d.medico_sexo)} ${d.medico_nombre}` : ''} />
        <Firma rol={d.director.cargo || 'Director médico'} nom={d.director.nombre} />
      </span>
      {s[0] && <span className={cn('absolute top-14 right-4 flex -rotate-9 flex-col items-center rounded-md border-2 bg-hoja-dl/80 px-2 py-1 text-xs font-black tracking-widest animable:animate-sello-dl max-sm:static max-sm:self-end max-sm:-rotate-5', SELLO[s[1] as keyof typeof SELLO])}>
        {s[0]}{d.fecha_firma && d.estado !== 'pendiente' && <small className="text-xs font-bold tracking-normal">{dmy(d.fecha_firma)}</small>}</span>}
      <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-hoja-dl-texto/72 px-2 py-0.5 text-xs font-bold text-hoja-dl opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 [&>svg]:size-3"><Icono n="maximize" /> Abrir</span>
    </Link>
  );
}
