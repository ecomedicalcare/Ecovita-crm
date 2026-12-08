import { Link } from 'react-router-dom';
import { Icono, Interruptor } from '@/kit';
import { Fila, Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion } from './useSeccion';
import { Campo } from '../hub/Campos';
import './pacs.css';

/**
 * Configuración › Maestros › Contactos (cfg-maestros, Carlos 28-nov-2026): lo que se propone al crear un cliente o
 * proveedor y las reglas al guardarlo. Lo leen el formulario de Contactos y la API (`maestros/contactosEscribir.ts`).
 * Con la facturación electrónica activa, cada NCF sale como su e-CF (B01 → E31, B02 → E32…).
 */
const NCF_RNC: [string, string][] = [['B01', 'B01 · Crédito fiscal'], ['B02', 'B02 · Consumo'], ['B14', 'B14 · Regímenes especiales'], ['B15', 'B15 · Gubernamental'],
  ['E31', 'E31 · Crédito fiscal electrónico'], ['E32', 'E32 · Consumo electrónico'], ['E44', 'E44 · Regímenes especiales electrónico'], ['E45', 'E45 · Gubernamental electrónico']];
const NCF_SIN: [string, string][] = [['B02', 'B02 · Consumo'], ['E32', 'E32 · Consumo electrónico']];

export function Contactos() {
  const s = useSeccion('contactos');
  const sel = (k: string, ops: [string, string][], etiqueta: string) => (
    <select className="ck-select" aria-label={etiqueta} value={s.b<string>(k)} onChange={(e) => s.poner(k, e.target.value)}>
      {ops.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
  );
  const sw = (k: string, t: string, d: string) => (
    <Fila titulo={t} desc={d}><Interruptor checked={s.b<boolean>(k)} onChange={(e) => s.poner(k, e.target.checked)} aria-label={t} /></Fila>
  );
  return (
    <MarcoSeccion s={s} titulo="Contactos">{() => (
      <div className="ck-apilado">
        <Tarjeta id="cfgCtoNcf" icono="receipt-text" tinte="blue" titulo="Comprobante por defecto" desc="El NCF que se le emite a un cliente nuevo si no se elige otro en su ficha"
          extra={<Link className="ck-btn ck-btn--ghost ck-btn--sm" to="/contactos"><Icono n="contact" /> Abrir Contactos</Link>}>
          <div className="cfg-inv-grid">
            <label className="ck-field"><span className="ck-lbl"><Icono n="building-2" /> Cliente con RNC</span>{sel('cto_ncf_con_rnc', NCF_RNC, 'Comprobante para clientes con RNC')}
              <small className="cfg-hint">Empresas y personas que deducen el ITBIS: lo usual es crédito fiscal.</small></label>
            <label className="ck-field"><span className="ck-lbl"><Icono n="user" /> Cliente sin RNC</span>{sel('cto_ncf_sin_rnc', NCF_SIN, 'Comprobante para clientes sin RNC')}
              <small className="cfg-hint">Consumidor final (con cédula o sin documento).</small></label>
          </div>
        </Tarjeta>
        <Tarjeta id="cfgCtoCredito" icono="hand-coins" tinte="green" titulo="Condiciones por defecto" desc="Se proponen al crear un contacto; en cada ficha se pueden cambiar">
          <div className="cfg-inv-grid">
            <label className="ck-field"><span className="ck-lbl"><Icono n="calendar-days" /> Días de crédito</span>
              <span className="cfg-sufijo"><input type="number" className="ck-input" min={0} max={365} value={s.b<number>('cto_dias_credito')}
                onChange={(e) => s.poner('cto_dias_credito', Math.max(0, Math.min(365, Math.round(Number(e.target.value)) || 0)))} /><em>{s.b<number>('cto_dias_credito') ? 'días' : '= contado'}</em></span></label>
            <label className="ck-field"><span className="ck-lbl"><Icono n="gauge" /> Límite de crédito</span>
              <span className="cfg-sufijo"><input type="number" className="ck-input" min={0} step={1000} value={s.b<number>('cto_limite_credito')}
                onChange={(e) => s.poner('cto_limite_credito', Math.max(0, Math.round(Number(e.target.value)) || 0))} /><em>{s.b<number>('cto_limite_credito') ? s.b<string>('cto_moneda') : 'sin límite'}</em></span></label>
            <label className="ck-field"><span className="ck-lbl"><Icono n="coins" /> Moneda</span>
              {sel('cto_moneda', [['DOP', 'Pesos dominicanos (DOP)'], ['USD', 'Dólares (USD)'], ['EUR', 'Euros (EUR)']], 'Moneda por defecto')}</label>
          </div>
        </Tarjeta>
        <Tarjeta id="cfgCtoReglas" icono="shield-check" tinte="indigo" titulo="Reglas al guardar" desc="RNC, cédula y el padrón de la DGII">
          {sw('cto_rnc_proveedor', 'RNC obligatorio a proveedores', 'Sin RNC o cédula, la compra no puede ir al reporte 606 de la DGII.')}
          {sw('cto_padron', 'Buscar en el padrón de la DGII', 'Al escribir un RNC muestra su razón social y si está activo, para usarla con un toque.')}
          {sw('cto_cedula_dudosa', 'Aceptar cédulas antiguas que no cuadran', 'Algunas cédulas viejas no pasan el dígito verificador: se aceptan si se confirman. Apagado, no se guardan.')}
          <p className="cfg-hint">Nunca se repiten el nombre ni el RNC o la cédula de otro contacto.</p>
        </Tarjeta>
        <Tarjeta id="cfgCtoJce" icono="id-card" tinte="teal" titulo="Junta Central Electoral (JCE)" desc="Cargar los datos de un paciente con su cédula. La JCE no tiene una API pública: se conecta con el convenio que la clínica firme con ella">
          {sw('jce_activo', 'Consultar cédulas en la JCE', 'Encendido, al registrar un paciente se podrán traer sus datos desde la JCE con su cédula. Cada consulta queda en la bitácora.')}
          <div className="cfg-inv-grid">
            <Campo s={s} k="jce_url" l="Dirección del servicio" ph="https://…" h="La que indique la JCE en el convenio." />
            <Campo s={s} k="jce_usuario" l="Usuario" ph="Usuario del convenio" />
            <Campo s={s} k="jce_clave" l="Clave o token" secreto />
          </div>
          <p className="cfg-hint">Ley 172-13: solo se piden los datos para registrar al paciente y con su consentimiento. No se usan servicios de terceros que vendan consultas de cédula.</p>
        </Tarjeta>
      </div>
    )}</MarcoSeccion>
  );
}
