import { useEffect, useState } from 'react';
import { documentoFiscal, type Ars } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Alternar, Boton, Campo, CampoArea, Modal, toast } from '@/kit';
import { EstadoDocumento } from '../contactos/DatoPadron';
import * as api from './api';

/**
 * Ficha de una ARS (fin-9a): nombre, RNC validado en vivo, si es pública (su lote va con NCF gubernamental B15/E45) o privada
 * (crédito fiscal B01/E31), contacto de autorizaciones y quién asume las glosas (Carlos: configurable por ARS).
 */
type F = Omit<Ars, 'id' | 'por_cobrar'> & { id?: number };
const VACIO: F = { nombre: '', rnc: '', publica: false, telefono: '', correo: '', glosa_asume: 'clinica', notas: '', activa: true };

export function FormArs({ inicial, editable, onCerrar, onGuardado }: { inicial: Partial<Ars> | null; editable: boolean; onCerrar: () => void; onGuardado: () => void }) {
  const [f, setF] = useState<F>(VACIO), [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (inicial) setF({ ...VACIO, ...inicial }); }, [inicial]);
  if (!inicial) return null;
  const poner = <K extends keyof F>(k: K, v: F[K]) => setF((x) => ({ ...x, [k]: v }));
  const doc = documentoFiscal(f.rnc);
  const guardar = async () => {
    setOcupado(true);
    try { toast('ok', (await api.guardar(f)).mensaje); onGuardado(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const campo = (k: 'nombre' | 'telefono' | 'correo', etiqueta: string, ph = '', tipo = 'text', obligatorio = false) => (
    <Campo etiqueta={etiqueta} obligatorio={obligatorio} type={tipo} name={k} value={f[k]} placeholder={ph} disabled={!editable} onChange={(e) => poner(k, e.target.value)} />
  );
  return (
    <Modal abierto onCerrar={onCerrar} titulo={f.id ? f.nombre || 'ARS' : 'Nueva ARS'} icono="shield-plus" tamano="lg"
      subtitulo="La clínica le factura a la ARS lo que cubre; el paciente paga su diferencia con su propia factura."
      pie={<><Boton onClick={onCerrar}>{editable ? 'Cancelar' : 'Cerrar'}</Boton>{editable && <Boton variante="primary" icono="save" ocupado={ocupado} disabled={f.nombre.trim().length < 2 || (!!f.rnc && !doc.ok)} onClick={() => void guardar()}>Guardar</Boton>}</>}>
      <div className="grid gap-6">
        <div className="flex flex-wrap gap-x-6 gap-y-4">
          <div className="grid gap-2"><span className="text-sm font-semibold text-foreground">Tipo</span><Alternar etiqueta="Tipo de ARS" valor={f.publica ? 'publica' : 'privada'} onCambiar={(v) => editable && poner('publica', v === 'publica')}
            opciones={[{ valor: 'privada', etiqueta: 'Privada (B01 / E31)' }, { valor: 'publica', etiqueta: 'Pública (B15 / E45)' }]} /></div>
          <div className="grid gap-2"><span className="text-sm font-semibold text-foreground">Glosas (lo que la ARS rechaza)</span><Alternar etiqueta="Quién asume las glosas" valor={f.glosa_asume} onCambiar={(v) => editable && poner('glosa_asume', v as F['glosa_asume'])}
            opciones={[{ valor: 'clinica', etiqueta: 'Las asume la clínica' }, { valor: 'paciente', etiqueta: 'Se le cobran al paciente' }]} /></div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {campo('nombre', 'Nombre', 'ARS Ejemplo', 'text', true)}
          <Campo etiqueta="RNC" name="rnc" inputMode="numeric" claseEntrada="tabular-nums" value={f.rnc} disabled={!editable} placeholder="1-01-00000-0" ayuda={f.rnc ? <EstadoDocumento doc={doc} rnc /> : undefined}
            onChange={(e) => poner('rnc', e.target.value)} onBlur={() => doc.ok && doc.formato && poner('rnc', doc.formato)} />
          {campo('telefono', 'Teléfono de autorizaciones', '809-000-0000', 'tel')}
          {campo('correo', 'Correo', 'autorizaciones@ars.com', 'email')}
          <CampoArea className="sm:col-span-full" etiqueta="Notas" rows={2} value={f.notas} disabled={!editable} onChange={(e) => poner('notas', e.target.value)} />
        </div>
        {f.publica && <Aviso tono="info">A una ARS del Estado se le factura con comprobante gubernamental y pide el RPE de la clínica (Configuraciones › Mi empresa).</Aviso>}
      </div>
    </Modal>
  );
}
