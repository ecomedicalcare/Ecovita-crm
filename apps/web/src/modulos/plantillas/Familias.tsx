import { useNavigate } from 'react-router-dom';
import type { ResumenPlantillas } from '@ecovita/shared';
import { Boton, Icono, nf } from '@/kit';

/**
 * Plantillas de Certificados y de Médico-legales: ya migradas en su módulo (certificados-plantillas-admin.php y
 * documentos_legales_plantillas.php). Aquí se ven con su resumen y se abren con un toque, cada una con su permiso.
 */
type Fam = 'certificados' | 'legales';
const INFO: Record<Fam, { ico: string; t: string; d: string; ruta: string; boton: string; puntos: string[] }> = {
  certificados: {
    ico: 'scroll-text', t: 'Plantillas de certificados', ruta: '/certificados/plantillas', boton: 'Abrir plantillas de certificados',
    d: 'El texto que se carga solo en el cuerpo del certificado al elegir cada tipo. Cada idioma (español e inglés) tiene su propio juego de 6 plantillas.',
    puntos: ['Marcadores que se llenan con el paciente ([NOMBRE], [CEDULA]…)', 'Vista previa con la hoja del certificado', 'Restaurar el texto del sistema'],
  },
  legales: {
    ico: 'file-signature', t: 'Plantillas médico-legales', ruta: '/medico-legales/plantillas', boton: 'Abrir plantillas médico-legales',
    d: 'Consentimientos y documentos que el paciente lee y firma: texto con formato, puntos a confirmar, versión y si es obligatorio.',
    puntos: ['Editor con formato y variables del paciente', 'Puntos que el paciente confirma antes de firmar', 'Probar el sellado y la vista del PDF'],
  },
};

export function SeccionFamilia({ fam, r }: { fam: Fam; r: ResumenPlantillas | undefined }) {
  const ir = useNavigate();
  const i = INFO[fam];
  const dato = fam === 'certificados'
    ? r?.certificados && `${nf(r.certificados.personalizadas)} de ${r.certificados.total} plantillas guardadas`
    : r?.legales && `${nf(r.legales.activas)} activa${r.legales.activas === 1 ? '' : 's'} de ${nf(r.legales.total)}`;
  return (
    <section className="pl-sec">
      <header className="pl-sec__cab"><h2>{i.t}</h2><p>{i.d}</p></header>
      <div className="ck-card pl-fam">
        <span className="pl-fam__ico"><Icono n={i.ico} /></span>
        <div className="pl-fam__t">
          <b>{dato ?? '…'}</b>
          <ul>{i.puntos.map((p) => <li key={p}><Icono n="check" /> {p}</li>)}</ul>
        </div>
        <Boton variante="primary" icono="arrow-right" onClick={() => ir(i.ruta)}>{i.boton}</Boton>
      </div>
    </section>
  );
}
