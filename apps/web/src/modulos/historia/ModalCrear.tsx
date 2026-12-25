import { useEffect, useState } from 'react';
import { ESTADOS_CIVILES, type OpcionesHc, type PacienteHcBusqueda } from '@ecovita/shared';
import { Link } from 'react-router-dom';
import { Autocompletar, Boton, BotonIcono, CajaBusqueda, Icono, Interruptor, Modal, toast } from '@/kit';
import { Campo, Seleccion } from '@/components/ecognia/Campos';
import { Insignia } from '@/components/ecognia/Insignias';
import { AYUDA, ENLACE, GRUPO, PIE_DER, REJILLA_3, TITULO_GRUPO } from './clases';
import { enviar, pacientes } from './api';
import { Avatar, errorDe, nombreDe, sexoTxt } from './util';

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
      // desde Pacientes o la Agenda: la ficha real del paciente (y si ya tiene historia, se abre)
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
  const campo = (k: keyof typeof VACIO) => ({ value: v[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV((a) => ({ ...a, [k]: e.target.value })) });
  const lista = (k: keyof typeof VACIO) => ({ valor: v[k], onCambiar: (x: string) => setV((a) => ({ ...a, [k]: x })) });
  const titulo = o.atender ? 'Atender paciente' : o.consultar && o.paciente ? 'Crear historia y atender' : 'Nueva historia clínica';
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} titulo={titulo} icono="folder-plus" tamano="lg"
      subtitulo={o.atender ? 'Busca al paciente: si ya tiene expediente se abre la consulta; si no, se crea primero.' : 'Busca al paciente. Si ya tiene expediente, se abre directamente.'}
      pie={<>
        <span className={AYUDA}>{pac && !puedeCrear ? 'Tu usuario no puede crear historias clínicas.' : 'El número de expediente se asigna solo.'}</span>
        <div className={PIE_DER}>
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primary" icono="folder-plus" disabled={!pac || !puedeCrear} ocupado={ocupado} onClick={() => void guardar()}>{consultar ? 'Crear e iniciar consulta' : 'Crear historia'}</Boton>
        </div>
      </>}>
      {!pac ? (
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold tracking-wide" htmlFor="hcCrearBuscar">Paciente <span className="text-destructive-texto">*</span></label>
          <CajaBusqueda>
            <Autocompletar<PacienteHcBusqueda> id="hcCrearBuscar" type="search" placeholder="Nombre, cédula, pasaporte o código…" autoFocus
              buscar={pacientes} elegir={elegir} vacio={(q) => `Ningún paciente coincide con «${q}».`}
              pintar={(p) => (<>
                <Avatar p={p} chico />
                <div className="flex min-w-0 flex-1 flex-col"><b className="truncate">{nombreDe(p)}</b><small className={AYUDA}>{[p.codigo, p.documento, p.edad].filter(Boolean).join(' · ')}</small></div>
                {p.hc_id ? <Insignia tono="ok" icono="folder-heart">{p.expediente}</Insignia> : <Insignia>Sin historia</Insignia>}
              </>)} />
          </CajaBusqueda>
          <span className={AYUDA}>¿No está registrado? <Link to="/pacientes/nuevo" className={ENLACE}>Agrégalo en Pacientes</Link> y vuelve aquí.</span>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-3 rounded-xl border border-border bg-suave p-3">
            <Avatar p={pac} />
            <div className="flex min-w-0 flex-1 flex-col"><b className="truncate">{nombreDe(pac)}</b><small className={AYUDA}>{[pac.codigo, pac.documento, pac.edad, sexoTxt(pac.sexo)].filter(Boolean).join(' · ') || 'Paciente registrado'}</small></div>
            {(!o.paciente || o.atender) && <BotonIcono icono="x" etiqueta="Elegir otro paciente" onClick={() => setPac(null)} />}
          </div>
          <div className={REJILLA_3}>
            <Seleccion etiqueta="Grupo sanguíneo" {...lista('tipo_sangre')} opciones={(op?.sangre ?? ['Desconocido']).map((t) => ({ valor: t, etiqueta: t === 'Desconocido' ? 'No sabe o sin dato' : t }))} />
            <Seleccion etiqueta="Estado civil" {...lista('estado_civil')} opciones={[{ valor: '', etiqueta: 'Sin indicar' }, ...Object.entries(ESTADOS_CIVILES).map(([k, l]) => ({ valor: k, etiqueta: l }))]} />
            <Campo etiqueta="Ocupación" maxLength={100} {...campo('ocupacion')} />
            <Campo etiqueta="Aseguradora (ARS)" maxLength={100} list="hcArsList" placeholder="ARS Humano, SENASA…" {...campo('seguro_medico')} />
            <Campo etiqueta="N.º de afiliado o póliza" maxLength={60} {...campo('numero_poliza')} />
            <Seleccion etiqueta="Médico de cabecera" {...lista('medico_ref_id')} opciones={[{ valor: '', etiqueta: 'Sin asignar' }, ...(op?.medicos ?? []).map((m) => ({ valor: String(m.id), etiqueta: nombreDe(m) }))]} />
          </div>
          <fieldset className={GRUPO}><legend className={TITULO_GRUPO}><Icono n="siren" /> Contacto de emergencia</legend>
            <div className={REJILLA_3}>
              <Campo etiqueta="Nombre" maxLength={120} autoComplete="off" {...campo('contacto_nombre')} />
              <Campo etiqueta="Teléfono" type="tel" maxLength={30} inputMode="tel" {...campo('contacto_telefono')} />
              <Campo etiqueta="Parentesco" maxLength={40} list="hcParList" {...campo('contacto_parentesco')} />
            </div>
          </fieldset>
          {op?.perm.consultar && <Interruptor etiqueta="Iniciar la primera consulta al crear el expediente" checked={consultar} onChange={(e) => setConsultar(e.target.checked)} />}
        </div>
      )}
    </Modal>
  );
}
