import { useSearchParams } from 'react-router-dom';
import { Icono, PestanasGoo } from '@/kit';
import { Facturas } from './Facturas';
import { Reporte606 } from './Reporte606';
import '../tesoreria/tesoreria.css';
import './compras.css';

/**
 * Finanzas › Compras (fin-7c1): facturas de proveedor (con retenciones y pagos parciales desde caja o banco) y el Formato
 * 606 de la DGII (compras + gastos con NCF). Pestaña en ?tab=.
 */
const TABS = [['facturas', 'Facturas de proveedor', 'file-text'], ['606', 'Formato 606', 'file-spreadsheet']] as const;

export default function PaginaCompras() {
  const [sp, setSp] = useSearchParams(), tab = TABS.some(([k]) => k === sp.get('tab')) ? sp.get('tab')! : 'facturas';
  return (
    <div className="ck-page ck-apilado cp-page">
      <header className="ck-header"><div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="shopping-cart" /></span> Compras</h1>
        <p className="ck-sub">Facturas de tus proveedores, lo que les debes, sus pagos y el 606 para la DGII.</p></div></header>
      <PestanasGoo etiqueta="Secciones de Compras" activa={tab} onCambiar={(v) => setSp(v === 'facturas' ? {} : { tab: v }, { replace: true })}
        pestanas={TABS.map(([v, e, i]) => ({ valor: v, etiqueta: e, icono: i }))} />
      {tab === 'facturas' ? <Facturas /> : <Reporte606 />}
    </div>
  );
}
