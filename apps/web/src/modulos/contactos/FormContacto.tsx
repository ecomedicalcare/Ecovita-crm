import { useEffect, useState } from 'react';
import { documentoFiscal, type CfgContactos, type Contacto } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { SeccionFormulario } from '@/components/ecognia/Formulario';
import { Alternar, Boton, Campo, CampoArea, Icono, Modal, Seleccion, toast } from '@/kit';
import { cn } from '@/lib/utils';
import * as api from './api';
import { DatoPadron, EstadoDocumento } from './DatoPadron';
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
  const campo = (k: keyof F, etiqueta: string, ph = '', tipo = 'text', obligatorio = false) => (
    <Campo etiqueta={etiqueta} obligatorio={obligatorio} type={tipo} name={String(k)} value={String(f[k] ?? '')} placeholder={ph} disabled={!editable}
      onChange={(e) => poner(k, e.target.value as never)} />
  );
  const leyenda = (icono: string, t: string) => <span className="flex items-center gap-2 [&_svg]:size-4 [&_svg]:text-muted-foreground"><Icono n={icono} /> {t}</span>;
  return (
    <Modal abierto onCerrar={onCerrar} titulo={f.id ? f.nombre || 'Contacto' : 'Nuevo contacto'} icono="contact" tamano="lg"
      subtitulo={inicial.vinculo ? `Enlazado: ${inicial.vinculo}` : 'Cliente, proveedor o ambos: un solo registro para facturar, comprar y pagar.'}
      pie={<><Boton onClick={onCerrar}>{editable ? 'Cancelar' : 'Cerrar'}</Boton>{editable && <Boton variante="primary" icono="save" ocupado={ocupado} disabled={!f.nombre.trim()} onClick={() => void guardar(dudosa)}>{dudosa ? 'Guardar de todos modos' : 'Guardar'}</Boton>}</>}>
      <div className="grid gap-6">
        <div className="flex flex-wrap gap-x-6 gap-y-4">
          <div className="grid gap-2"><span className="text-sm font-semibold text-foreground">Es</span><Alternar etiqueta="Tipo de contacto" valor={f.tipo} onCambiar={(v) => editable && poner('tipo', v as F['tipo'])}
            opciones={[{ valor: 'cliente', etiqueta: 'Cliente' }, { valor: 'proveedor', etiqueta: 'Proveedor' }, { valor: 'ambos', etiqueta: 'Ambos' }]} /></div>
          <div className="grid gap-2"><span className="text-sm font-semibold text-foreground">Persona</span><Alternar etiqueta="Persona" valor={f.persona} onCambiar={(v) => editable && poner('persona', v as F['persona'])}
            opciones={[{ valor: 'juridica', etiqueta: 'Jurídica (empresa)' }, { valor: 'fisica', etiqueta: 'Física' }]} /></div>
        </div>
        <SeccionFormulario titulo={leyenda('id-card', 'Datos')} columnas={2}>
          {campo('nombre', f.persona === 'fisica' ? 'Nombre completo' : 'Razón social', f.persona === 'fisica' ? 'Ana Pérez' : 'Clínica Ejemplo, SRL', 'text', true)}
          {campo('nombre_comercial', 'Nombre comercial')}
          <div className="grid min-w-0 gap-2">
            <Campo etiqueta={f.persona === 'fisica' ? 'Cédula o RNC' : 'RNC'} name="rnc" inputMode="numeric" claseEntrada={cn('tabular-nums', f.rnc && !doc.ok && 'border-aviso')} value={f.rnc} disabled={!editable}
              placeholder={f.persona === 'fisica' ? '001-0000000-0' : '1-01-00000-0'} ayuda={f.rnc ? <EstadoDocumento doc={doc} /> : undefined}
              onChange={(e) => { poner('rnc', e.target.value); setDudosa(false); }} onBlur={() => doc.ok && doc.formato && poner('rnc', doc.formato)} />
            {cfg?.padron !== false && [9, 11].includes(f.rnc.replace(/\D/g, '').length) && <DatoPadron rnc={f.rnc} onUsar={editable ? (x) => setF((y) => ({ ...y, nombre: x.nombre, nombre_comercial: y.nombre_comercial || x.nombre_comercial })) : undefined} />}
          </div>
          {campo('persona_contacto', 'Persona de contacto')}
          {campo('telefono', 'Teléfono', '809-000-0000', 'tel')}
          {campo('correo', 'Correo', 'facturas@empresa.com', 'email')}
          <Campo className="sm:col-span-full" etiqueta="Dirección" name="direccion" value={f.direccion} disabled={!editable} onChange={(e) => poner('direccion', e.target.value)} />
        </SeccionFormulario>
        <SeccionFormulario titulo={leyenda('hand-coins', 'Condiciones')} columnas={2}>
          <Seleccion etiqueta="Comprobante que se le emite" valor={f.tipo_ncf} deshabilitada={!editable} onCambiar={(v) => poner('tipo_ncf', v)}
            opciones={opNcf.map(([k, t]) => ({ valor: k, etiqueta: t }))} />
          <Seleccion etiqueta="Moneda" valor={f.moneda} deshabilitada={!editable} onCambiar={(v) => poner('moneda', v)}
            opciones={['DOP', 'USD', 'EUR'].map((m) => ({ valor: m, etiqueta: m }))} />
          <Campo etiqueta="Días de crédito" type="number" inputMode="numeric" min={0} max={365} value={f.dias_credito} disabled={!editable}
            ayuda={f.dias_credito ? `${f.dias_credito} días para pagar` : '0 = de contado'} onChange={(e) => poner('dias_credito', Math.max(0, Math.min(365, Number(e.target.value) || 0)))} />
          <Campo etiqueta={`Límite de crédito (${f.moneda})`} type="number" inputMode="decimal" min={0} value={f.limite_credito} disabled={!editable || limFijo}
            ayuda={limFijo ? 'Lo cambia quien aprueba el crédito.' : f.limite_credito ? undefined : '0 = sin límite'} onChange={(e) => poner('limite_credito', Math.max(0, Number(e.target.value) || 0))} />
          {f.id && f.tipo !== 'proveedor' && <Credito id={f.id} nombre={f.nombre} aprobado={!!inicial.credito_aprobado} por={inicial.credito_por ?? null} en={inicial.credito_en ?? null}
            limite={f.limite_credito} saldo={inicial.saldo_vivo ?? 0} puede={aprueba} onCambio={onGuardado} />}
          <CampoArea className="sm:col-span-full" etiqueta="Notas" rows={2} value={f.notas} disabled={!editable} onChange={(e) => poner('notas', e.target.value)} />
        </SeccionFormulario>
        {dudosa && <Aviso tono="aviso">La cédula no cuadra con su dígito verificador. Algunas cédulas antiguas son así: si la copiaste bien, pulsa «Guardar de todos modos».</Aviso>}
      </div>
    </Modal>
  );
}
