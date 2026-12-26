import { useEffect, useState } from 'react';
import { documentoFiscal, type CfgContactos, type Contacto } from '@ecovita/shared';
import { Alternar, Boton, Icono, Modal, toast } from '@/kit';
import * as api from './api';
import { DatoPadron } from './DatoPadron';
import { Credito } from './Credito';
import { useAuth } from '@/auth/AuthContext';

/**
 * Ficha de un contacto (fin-3): tipo (cliente, proveedor o ambos), persona física o jurídica, RNC o cédula validados en vivo
 * por su dígito verificador, datos de contacto y condiciones (comprobante por defecto, días y límite de crédito, moneda).
 */
type F = Omit<Contacto, 'id' | 'vinculo' | 'articulos' | 'ordenes' | 'paciente_id' | 'empresa_id'> & { id?: number };
const VACIO: F = { tipo: 'cliente', persona: 'juridica', nombre: '', nombre_comercial: '', rnc: '', telefono: '', correo: '', direccion: '', persona_contacto: '',
  dias_credito: 0, limite_credito: 0, tipo_ncf: '', moneda: 'DOP', notas: '', activo: true };
// Con la facturación electrónica activa, cada uno sale como su e-CF (B01 → E31, B02 → E32…)
const NCF: [string, string][] = [['', 'Según el cliente (Configuraciones)'], ['B01', 'B01 · Crédito fiscal (E31)'], ['B02', 'B02 · Consumo (E32)'], ['B14', 'B14 · Regímenes especiales (E44)'],
  ['B15', 'B15 · Gubernamental (E45)'], ['B16', 'B16 · Exportaciones (E46)']];

export function FormContacto({ inicial, cfg, editable, onCerrar, onGuardado }: { inicial: Partial<Contacto> | null; cfg?: CfgContactos; editable: boolean; onCerrar: () => void; onGuardado: () => void }) {
  const [f, setF] = useState<F>(VACIO), [ocupado, setOcupado] = useState(false), [dudosa, setDudosa] = useState(false);
  const aprueba = useAuth().puede('puede_aprobar_credito'), limFijo = !!inicial?.credito_aprobado && !aprueba; // fin-13f
  // Un contacto nuevo arranca con lo de Configuración › Maestros › Contactos (crédito, límite y moneda)
  const base = cfg ? { ...VACIO, dias_credito: cfg.dias_credito, limite_credito: cfg.limite_credito, moneda: cfg.moneda } : VACIO;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (inicial) { setF({ ...(inicial.id ? VACIO : base), ...inicial }); setDudosa(false); } }, [inicial]);
  const opNcf = NCF.map(([k, t]): [string, string] => (k || !cfg ? [k, t] : [k, `Automático: ${cfg.ncf_con_rnc} con RNC, ${cfg.ncf_sin_rnc} sin RNC`]));
  if (!inicial) return null;
  const poner = <K extends keyof F>(k: K, v: F[K]) => setF((x) => ({ ...x, [k]: v }));
  const doc = documentoFiscal(f.rnc);
  const guardar = async (forzar = false) => {
    setOcupado(true);
    try { toast('ok', (await api.guardar({ ...f, forzar })).mensaje); onGuardado(); }
    catch (e) { const x = e as Error & { codigo?: string }; if (x.codigo === 'cedula_dudosa') setDudosa(true); else toast('error', x.message); } finally { setOcupado(false); }
  };
  const campo = (k: keyof F, l: string, ph = '', tipo = 'text') => <label className="ck-field"><span className="ck-lbl">{l}</span>
    <input className="ck-input" type={tipo} value={String(f[k] ?? '')} placeholder={ph} disabled={!editable} onChange={(e) => poner(k, (tipo === 'number' ? Number(e.target.value) : e.target.value) as never)} /></label>;
  return (
    <Modal abierto onCerrar={onCerrar} titulo={f.id ? f.nombre || 'Contacto' : 'Nuevo contacto'} icono="contact" tamano="lg"
      subtitulo={inicial.vinculo ? `Enlazado: ${inicial.vinculo}` : 'Cliente, proveedor o ambos: un solo registro para facturar, comprar y pagar.'}
      pie={<><Boton onClick={onCerrar}>{editable ? 'Cancelar' : 'Cerrar'}</Boton>{editable && <Boton variante="primary" icono="save" ocupado={ocupado} disabled={!f.nombre.trim()} onClick={() => void guardar(dudosa)}>{dudosa ? 'Guardar de todos modos' : 'Guardar'}</Boton>}</>}>
      <div className="ct-form-top">
        <div className="ck-field"><span className="ck-lbl">Es</span><Alternar etiqueta="Tipo de contacto" valor={f.tipo} onCambiar={(v) => editable && poner('tipo', v as F['tipo'])}
          opciones={[{ valor: 'cliente', etiqueta: 'Cliente' }, { valor: 'proveedor', etiqueta: 'Proveedor' }, { valor: 'ambos', etiqueta: 'Ambos' }]} /></div>
        <div className="ck-field"><span className="ck-lbl">Persona</span><Alternar etiqueta="Persona" valor={f.persona} onCambiar={(v) => editable && poner('persona', v as F['persona'])}
          opciones={[{ valor: 'juridica', etiqueta: 'Jurídica (empresa)' }, { valor: 'fisica', etiqueta: 'Física' }]} /></div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {campo('nombre', f.persona === 'fisica' ? 'Nombre completo *' : 'Razón social *', f.persona === 'fisica' ? 'Ana Pérez' : 'Clínica Ejemplo, SRL')}
        {campo('nombre_comercial', 'Nombre comercial')}
        <label className="ck-field"><span className="ck-lbl">{f.persona === 'fisica' ? 'Cédula o RNC' : 'RNC'}</span>
          <input className={`ck-input ct-rnc${f.rnc && !doc.ok ? ' ct-rnc--mal' : ''}`} value={f.rnc} disabled={!editable} placeholder={f.persona === 'fisica' ? '001-0000000-0' : '1-01-00000-0'}
            onChange={(e) => { poner('rnc', e.target.value); setDudosa(false); }} onBlur={() => doc.ok && doc.formato && poner('rnc', doc.formato)} />
          {f.rnc && <small className={`ct-doc ${doc.ok ? 'ct-doc--ok' : 'ct-doc--mal'}`}><Icono n={doc.ok ? 'circle-check' : 'triangle-alert'} />
            {doc.ok ? `${doc.tipo === 'cedula' ? 'Cédula' : 'RNC'} válido` : doc.motivo}</small>}
          {cfg?.padron !== false && [9, 11].includes(f.rnc.replace(/\D/g, '').length) && <DatoPadron rnc={f.rnc} onUsar={editable ? (x) => setF((y) => ({ ...y, nombre: x.nombre, nombre_comercial: y.nombre_comercial || x.nombre_comercial })) : undefined} />}</label>
        {campo('persona_contacto', 'Persona de contacto')}
        {campo('telefono', 'Teléfono', '809-000-0000', 'tel')}
        {campo('correo', 'Correo', 'facturas@empresa.com', 'email')}
        <label className="ck-field sm:col-span-full"><span className="ck-lbl">Dirección</span><input className="ck-input" value={f.direccion} disabled={!editable} onChange={(e) => poner('direccion', e.target.value)} /></label>
      </div>
      <h4 className="ct-sub"><Icono n="hand-coins" /> Condiciones</h4>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="ck-field"><span className="ck-lbl">Comprobante que se le emite</span><select className="ck-select" value={f.tipo_ncf} disabled={!editable} onChange={(e) => poner('tipo_ncf', e.target.value)}>
          {opNcf.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <label className="ck-field"><span className="ck-lbl">Moneda</span><select className="ck-select" value={f.moneda} disabled={!editable} onChange={(e) => poner('moneda', e.target.value)}>
          {['DOP', 'USD', 'EUR'].map((m) => <option key={m}>{m}</option>)}</select></label>
        <label className="ck-field"><span className="ck-lbl">Días de crédito</span><span className="flex items-center gap-2 [&_em]:text-sm [&_em]:text-muted-foreground [&_em]:not-italic [&_input]:max-w-28"><input className="ck-input" type="number" min={0} max={365} value={f.dias_credito} disabled={!editable}
          onChange={(e) => poner('dias_credito', Math.max(0, Math.min(365, Number(e.target.value) || 0)))} /><em>{f.dias_credito ? 'días' : '= contado'}</em></span></label>
        <label className="ck-field"><span className="ck-lbl">Límite de crédito</span><span className="flex items-center gap-2 [&_em]:text-sm [&_em]:text-muted-foreground [&_em]:not-italic [&_input]:max-w-28"><input className="ck-input" type="number" min={0} value={f.limite_credito} disabled={!editable || limFijo}
          onChange={(e) => poner('limite_credito', Math.max(0, Number(e.target.value) || 0))} /><em>{f.moneda}{f.limite_credito ? '' : ' · sin límite'}</em></span></label>
        {f.id && f.tipo !== 'proveedor' && <Credito id={f.id} nombre={f.nombre} aprobado={!!inicial.credito_aprobado} por={inicial.credito_por ?? null} en={inicial.credito_en ?? null}
          limite={f.limite_credito} saldo={inicial.saldo_vivo ?? 0} puede={aprueba} onCambio={onGuardado} />}
        <label className="ck-field sm:col-span-full"><span className="ck-lbl">Notas</span><textarea className="ck-input" rows={2} value={f.notas} disabled={!editable} onChange={(e) => poner('notas', e.target.value)} /></label>
      </div>
      {dudosa && <p className="m-0 mt-1 flex items-start gap-2 rounded-xl px-3 py-2 text-xs [&>svg]:mt-px [&>svg]:flex-none bg-aviso/12 [&>svg]:text-aviso-texto" role="status"><Icono n="triangle-alert" /><span>La cédula no cuadra con su dígito verificador. Algunas cédulas antiguas son así: si la copiaste bien, pulsa «Guardar de todos modos».</span></p>}
    </Modal>
  );
}
