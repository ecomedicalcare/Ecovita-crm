import { useEffect, useState } from 'react';
import { ESTADOS_CIVILES, type OpcionesHc, type PacienteHcBusqueda } from '@ecovita/shared';
import { Link } from 'react-router-dom';
import { Autocompletar, Boton, BotonIcono, Icono, Interruptor, Modal, toast } from '@/kit';
import { enviar, pacientes } from './api';
import { Avatar, errorDe, nombreDe, sexoTxt } from './util';
import '@/kit/estilos/modulos/historia.css';

/**
 * «Nueva historia» y «Atender paciente» (Crear del CRM): se busca al paciente; si ya tiene expediente se abre (y, al
 * atender, con la consulta nueva); si no, datos básicos + contacto de emergencia y se crea (con número automático).
 */
export interface PedidoCrear { atender?: boolean; consultar?: boolean; paciente?: { id: number; nombre: string; apellido?: string }; cita?: number | null; porId?: boolean }
interface Props {
  pedido: PedidoCrear | null;
  op: OpcionesHc | undefined;
  onCerrar: () => void;
  abrir: (hcId: number, o?: { nueva?: boolean; cita?: number | null }) => void;
}
const VACIO = { tipo_sangre: 'Desconocido', estado_civil: '', ocupacion: '', seguro_medico: '', numero_poliza: '', medico_ref_id: '', contacto_nombre: '', contacto_telefono: '', contacto_parentesco: '' };

export function ModalCrear({ pedido, op, onCerrar, abrir }: Props) {
  const [pac, setPac] = useState<PacienteHcBusqueda | null>(null);
  const [v, setV] = useState(VACIO);
  const [consultar, setConsultar] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const o = pedido ?? {};
  const puedeCrear = !!op?.perm.crear;

  const elegir = (p: PacienteHcBusqueda) => {
    if (p.hc_id) {
      onCerrar();
      abrir(p.hc_id, o.atender || o.consultar ? { nueva: true, cita: o.cita ?? null } : {});
      return;
    }
    setPac(p);
  };
  useEffect(() => {
    if (!pedido) return;
    setPac(null);
    setV({ ...VACIO, medico_ref_id: op?.medico ? String(op.medico.id) : '' });
    setConsultar(pedido.consultar !== false && !!op?.perm.consultar);
    if (pedido.paciente) {
      const base = { id: pedido.paciente.id, nombre: pedido.paciente.nombre, apellido: pedido.paciente.apellido ?? '', hc_id: null } as PacienteHcBusqueda;
      setPac(base);
      // desde «Atención de hoy»: la ficha real del paciente (y si ya tiene historia, se abre)
      void pacientes('', pedido.paciente.id).then((r) => { if (r[0]) elegir(r[0]); }).catch((e: Error) => toast('warn', `No se pudo cargar el paciente: ${e.message}`));
    }
  }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps

  const guardar = async () => {
    if (!pac) return;
    setOcupado(true);
    try {
      const r = await enviar<{ ok: true; id: number; msg: string; existia: boolean }>('crear_hc', { paciente_id: pac.id, ...v });
      onCerrar();
      toast('ok', r.existia ? 'El paciente ya tenía historia: se abrió.' : r.msg);
      abrir(r.id, consultar ? { nueva: true, cita: o.cita ?? null } : {});
    } catch (e) {
      toast('error', errorDe(e));
    } finally {
      setOcupado(false);
    }
  };
  const campo = (k: keyof typeof VACIO) => ({ value: v[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((a) => ({ ...a, [k]: e.target.value })) });
  const titulo = o.atender ? 'Atender paciente' : o.consultar && o.paciente ? 'Crear historia y atender' : 'Nueva historia clínica';
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} titulo={titulo} icono="folder-plus" tamano="lg"
      subtitulo={o.atender ? 'Busca al paciente: si ya tiene expediente se abre la consulta; si no, se crea primero.' : 'Busca al paciente. Si ya tiene expediente, se abre directamente.'}
      pie={<>
        <span className="ck-hint">{pac && !puedeCrear ? 'Tu usuario no puede crear historias clínicas.' : `El número de expediente se asigna solo.`}</span>
        <div className="ck-modal__foot-r">
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primary" icono="folder-plus" disabled={!pac || !puedeCrear} ocupado={ocupado} onClick={() => void guardar()}>{consultar ? 'Crear e iniciar consulta' : 'Crear historia'}</Boton>
        </div>
      </>}>
      {!pac ? (
        <div className="ck-field">
          <label className="ck-label" htmlFor="hcCrearBuscar">Paciente <span className="req">*</span></label>
          <div className="ck-search hc-acwrap">
            <Icono n="search" />
            <Autocompletar<PacienteHcBusqueda> id="hcCrearBuscar" type="search" placeholder="Nombre, cédula, pasaporte o código…" autoFocus
              buscar={pacientes} elegir={elegir} vacio={(q) => `Ningún paciente coincide con «${q}».`}
              pintar={(p) => (<>
                <Avatar p={p} />
                <div className="ck-ac__t"><b>{nombreDe(p)}</b><small>{[p.codigo, p.documento, p.edad].filter(Boolean).join(' · ')}</small></div>
                {p.hc_id ? <span className="ck-tag ck-tag--ok"><Icono n="folder-heart" /> {p.expediente}</span> : <span className="ck-tag">Sin historia</span>}
              </>)} />
          </div>
          <span className="ck-hint">¿No está registrado? <Link to="/pacientes/nuevo" className="hc-a">Agrégalo en Pacientes</Link> y vuelve aquí.</span>
        </div>
      ) : (
        <>
          <div className="ck-selected hc-crear-sel">
            <Avatar p={pac} />
            <div className="ck-selected__t"><b>{nombreDe(pac)}</b><small>{[pac.codigo, pac.documento, pac.edad, sexoTxt(pac.sexo)].filter(Boolean).join(' · ') || 'Paciente registrado'}</small></div>
            {(!o.paciente || o.atender) && <BotonIcono icono="x" etiqueta="Elegir otro paciente" onClick={() => setPac(null)} />}
          </div>
          <hr className="ck-divider" />
          <div className="ck-grid ck-grid--3">
            <div className="ck-field"><label className="ck-label" htmlFor="hcCTs">Grupo sanguíneo</label>
              <select className="ck-select" id="hcCTs" {...campo('tipo_sangre')}>{(op?.sangre ?? ['Desconocido']).map((t) => <option key={t} value={t}>{t === 'Desconocido' ? 'No sabe / sin dato' : t}</option>)}</select></div>
            <div className="ck-field"><label className="ck-label" htmlFor="hcCEc">Estado civil</label>
              <select className="ck-select" id="hcCEc" {...campo('estado_civil')}><option value="">Sin indicar</option>{Object.entries(ESTADOS_CIVILES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
            <div className="ck-field"><label className="ck-label" htmlFor="hcCOc">Ocupación</label><input className="ck-input" id="hcCOc" maxLength={100} {...campo('ocupacion')} /></div>
            <div className="ck-field"><label className="ck-label" htmlFor="hcCSeg">Aseguradora (ARS)</label><input className="ck-input" id="hcCSeg" maxLength={100} list="hcArsList" placeholder="ARS Humano, SENASA…" {...campo('seguro_medico')} /></div>
            <div className="ck-field"><label className="ck-label" htmlFor="hcCPol">N.º de afiliado / póliza</label><input className="ck-input" id="hcCPol" maxLength={60} {...campo('numero_poliza')} /></div>
            <div className="ck-field"><label className="ck-label" htmlFor="hcCMed">Médico de cabecera</label>
              <select className="ck-select" id="hcCMed" {...campo('medico_ref_id')}><option value="">Sin asignar</option>{(op?.medicos ?? []).map((m) => <option key={m.id} value={m.id}>{nombreDe(m)}</option>)}</select></div>
          </div>
          <fieldset className="ck-fieldset hc-fs-mt"><legend>Contacto de emergencia</legend>
            <div className="ck-grid ck-grid--3">
              <div className="ck-field"><label className="ck-label" htmlFor="hcCCn">Nombre</label><input className="ck-input" id="hcCCn" maxLength={120} {...campo('contacto_nombre')} /></div>
              <div className="ck-field"><label className="ck-label" htmlFor="hcCCt">Teléfono</label><input className="ck-input" id="hcCCt" maxLength={30} inputMode="tel" {...campo('contacto_telefono')} /></div>
              <div className="ck-field"><label className="ck-label" htmlFor="hcCCp">Parentesco</label><input className="ck-input" id="hcCCp" maxLength={40} list="hcParList" {...campo('contacto_parentesco')} /></div>
            </div>
          </fieldset>
          {op?.perm.consultar && <Interruptor etiqueta="Iniciar la primera consulta al crear el expediente" checked={consultar} onChange={(e) => setConsultar(e.target.checked)} />}
        </>
      )}
    </Modal>
  );
}
