import { useSearchParams } from 'react-router-dom';
import { CabeceraPagina, Pagina, PestanasGoo } from '@/kit';
import { Facturas } from './Facturas';
import { Reporte606 } from './Reporte606';
import '@/estilos/modulos-propios.css';

/**
 * Finanzas › Compras (fin-7c1): facturas de proveedor (con retenciones y pagos parciales desde caja o banco) y el Formato
 * 606 de la DGII (compras + gastos con NCF). Pestaña en ?tab=.
 */
const TABS = [['facturas', 'Facturas de proveedor', 'file-text'], ['606', 'Formato 606', 'file-spreadsheet']] as const;

export default function PaginaCompras() {
  const [sp, setSp] = useSearchParams(), tab = TABS.some(([k]) => k === sp.get('tab')) ? sp.get('tab')! : 'facturas';
  return (
    <Pagina>
      <CabeceraPagina icono="shopping-cart" titulo="Compras" sub="Facturas de tus proveedores, lo que les debes, sus pagos y el 606 para la DGII." />
      <PestanasGoo etiqueta="Secciones de Compras" activa={tab} onCambiar={(v) => setSp(v === 'facturas' ? {} : { tab: v }, { replace: true })}
        pestanas={TABS.map(([v, e, i]) => ({ valor: v, etiqueta: e, icono: i }))} />
      {tab === 'facturas' ? <Facturas /> : <Reporte606 />}
    </Pagina>
  );
}
