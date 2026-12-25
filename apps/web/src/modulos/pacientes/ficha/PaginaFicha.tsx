import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import type { DatosFicha } from '@ecovita/shared';
import { Boton, BotonEnlace, Cargando, Pagina, PestanasGoo, Vacio, type PestanaGoo } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import { claveFicha, ficha } from '../api';
import { Hero } from './Hero';
import { LineaVida } from './LineaVida';
import { Citas, Documentos, Estudios, Evaluaciones, Indicaciones, Notas } from './Listas';
import { Certificados, Facturacion, Hc } from './Otras';
import { Resumen } from './Resumen';
import { Revision } from './Revision';
import { diasA } from './piezas';
import '@/estilos/modulos-propios.css';

/**
 * Ficha del paciente = pacientes.php?modo=ver: cabecera, «Completa el expediente» y las pestañas (?tab=) con sus conteos y
 * avisos: saldo (facturación), certificado vencido o por vencer, estudios pendientes, sin historia clínica.
 */
const TABS: [string, string, string][] = [
  ['resumen', 'layout-dashboard', 'Resumen'], ['historial', 'history', 'Línea de vida'], ['citas', 'calendar', 'Citas'], ['hc', 'clipboard-list', 'Historia clínica'],
  ['evaluaciones', 'stethoscope', 'Evaluaciones'], ['notas_evolucion', 'file-pen-line', 'Notas de evolución'], ['certificados', 'scroll-text', 'Certificados'],
  ['indicaciones', 'notebook-pen', 'Indicaciones'], ['estudios', 'microscope', 'PACS Imágenes'], ['facturacion', 'credit-card', 'Facturación'], ['documentos_legales', 'file-signature', 'Doc. legales'],
];

function conteos(d: DatosFicha) {
  const completadas = d.citas.filter((c) => c.estado === 'completada').length;
  const n: Record<string, number> = {
    resumen: 0, citas: d.citas.length, hc: d.paciente.hc ? 1 : 0, evaluaciones: d.evals.length, notas_evolucion: d.notas?.length ?? 0, certificados: d.certs.length,
    indicaciones: d.inds?.length ?? 0, estudios: d.estudios.length, facturacion: d.facturas.length, documentos_legales: d.docs?.length ?? 0,
  };
  n.historial = completadas + d.evals.length + d.certs.length + d.recetas.length + n.indicaciones! + d.estudios.length + n.notas_evolucion! + n.documentos_legales!;
  let porVencer = false;
  let vencido = false;
  d.certs.filter((c) => c.estado === 'activo' && c.vence).forEach((c) => { const x = diasA(c.vence)!; if (x < 0) vencido = true; else if (x < 15) porVencer = true; });
  const aviso: Record<string, 'warn' | 'danger' | undefined> = {
    facturacion: d.saldo > 0 ? 'danger' : undefined, certificados: vencido ? 'danger' : porVencer ? 'warn' : undefined,
    estudios: d.estudios.some((e) => ['solicitado', 'en_proceso'].includes(e.estado)) ? 'warn' : undefined, hc: d.paciente.hc ? undefined : 'warn',
  };
  return { n, aviso };
}

export function PaginaFicha() {
  const id = Number(useParams().id) || 0;
  const [params] = useSearchParams();
  const { puede: tiene } = useAuth();
  const { datos: d, error, recargar } = useConsulta(claveFicha(id), () => ficha(id), { mantener: false });
  const [tab, setTab] = useState(params.get('tab') ?? 'resumen');
  const puede = {
    editar: tiene('puede_editar_pacientes'), eval: tiene('puede_crear_certificados'), cert: tiene('puede_ver_certificados'), editarCert: tiene('puede_editar_certificados'),
    hc: tiene('puede_ver_historia_clinica'), crearHc: tiene('puede_crear_historia_clinica'), pacs: tiene('puede_crear_pacs'), facturas: tiene('puede_crear_facturas'),
    crearDocs: tiene('puede_crear_documentos_legales'), crearEval: tiene('puede_crear_evaluaciones'), crearInd: tiene('puede_crear_indicaciones'),
  };
  if (error && !d) return <Vacio error icono="user-x" titulo={error} extra={<div className="flex flex-wrap justify-center gap-2">
    <Boton variante="soft" icono="refresh-cw" onClick={() => void recargar()}>Reintentar</Boton><BotonEnlace variante="ghost" href="/pacientes">Volver a Pacientes</BotonEnlace></div>} />;
  if (!d || d.paciente.id !== id) return <Cargando />;
  const { n, aviso } = conteos(d);
  const visibles = TABS.filter(([k]) => !(k === 'notas_evolucion' && d.notas === null) && !(k === 'indicaciones' && d.inds === null) && !(k === 'documentos_legales' && d.docs === null));
  const pestanas: PestanaGoo[] = visibles.map(([k, ico, t]) => ({ valor: k, etiqueta: t, icono: ico, color: 'var(--ck-acc)', contador: k === 'resumen' ? undefined : n[k], aviso: aviso[k] }));
  const activa = visibles.some(([k]) => k === tab) ? tab : 'resumen';
  const panel = (k: string, el: React.ReactNode) => (
    <section className="ficha-panel relative min-h-60 min-w-0 border border-border bg-card px-3.5 pt-4 pb-5 shadow-card sm:px-5.5 sm:pt-5 sm:pb-6" role="tabpanel" aria-label={TABS.find((t) => t[0] === k)?.[2]}>{el}</section>
  );
  return (
    <Pagina clase="min-h-0 p-0">
      <Hero d={d} puede={puede} />
      {puede.editar && <Revision p={d.paciente} />}
      <PestanasGoo pestanas={pestanas} activa={activa} onCambiar={setTab} url="tab" pegajosa etiqueta="Secciones del expediente"
        paneles={{
          resumen: panel('resumen', <Resumen d={d} puede={{ editar: puede.editar, eval: puede.eval, cert: puede.cert, hc: puede.hc }} />),
          historial: panel('historial', <LineaVida d={d} />),
          citas: panel('citas', <Citas d={d} id={id} />),
          hc: panel('hc', <Hc d={d} id={id} crear={puede.crearHc} />),
          evaluaciones: panel('evaluaciones', <Evaluaciones d={d} id={id} crear={puede.eval} />),
          notas_evolucion: panel('notas_evolucion', <Notas d={d} id={id} crear={puede.crearEval} />),
          certificados: panel('certificados', <Certificados d={d} id={id} crear={puede.cert} editar={puede.editarCert} />),
          indicaciones: panel('indicaciones', <Indicaciones d={d} id={id} crear={puede.crearInd} />),
          estudios: panel('estudios', <Estudios d={d} id={id} crear={puede.pacs} />),
          facturacion: panel('facturacion', <Facturacion d={d} id={id} crear={puede.facturas} />),
          documentos_legales: panel('documentos_legales', <Documentos d={d} id={id} crear={puede.crearDocs} />),
        }}
      />
    </Pagina>
  );
}
