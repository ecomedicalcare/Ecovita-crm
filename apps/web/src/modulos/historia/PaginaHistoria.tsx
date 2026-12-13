import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { CitaHoyHc, FilaHc } from '@ecovita/shared';
import { AccionesCabecera, Boton, BotonEnlace, Icono, Interruptor, toast } from '@/kit';
import { useConsulta, useVista } from '@/lib/consulta';
import { EnVivo } from '../pacientes/Seccion';
import * as api from './api';
import { Lista, SeccionesHc } from './Lista';
import { Datalists } from './listas';
import { ModalCrear, type PedidoCrear } from './ModalCrear';
import { Hoy, Pulso } from './Pulso';
import { rutaExp } from './rutas';
import '@/kit/estilos/modulos/historia.css';


/**
 * Historia clínica = historia-clinica.php (lista): pulso clínico en vivo, atención de hoy (citas de la Agenda con su
 * acción), expedientes con filtros y «Nueva historia» / «Atender paciente». El expediente abre en /historia-clinica/:id.
 * Ficha de paridad: docs/modulos/historia_clinica.md.
 */

export function PaginaHistoria() {
  const navegar = useNavigate();
  const [f, setF] = useVista('historia', api.FILTROS_INICIO);
  const [solo, setSolo] = useVista('historia:solo', true);
  const [crear, setCrear] = useState<PedidoCrear | null>(null);
  const [sync, setSync] = useState(Date.now());
  const { datos: op } = useConsulta(api.CLAVE_OPCIONES, api.opciones, { frescoMs: 120_000 });
  const res = useConsulta(api.CLAVE_RESUMEN, api.resumen, { cadaMs: 60_000, mantener: true });
  const lista = useConsulta(api.claveLista(f), () => api.listar(f), { mantener: true });
  useEffect(() => { if (res.datos) setSync(Date.now()); }, [res.datos]);
  // ?paciente= (desde Pacientes, Médicos o la Agenda): abre su historia o, si no tiene, ofrece crearla; ?vista=mios
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    const pid = Number(params.get('paciente')) || 0;
    const vista = params.get('vista');
    if (vista) poner({ filtro: vista });
    if (!pid) { if (vista) setParams({}, { replace: true }); return; }
    const nueva = params.get('nueva') === '1', cita = Number(params.get('cita')) || null;
    setParams({}, { replace: true });
    void api.pacientes('', pid).then(([p]) => {
      if (!p) return;
      if (p.hc_id) navegar(rutaExp(p.hc_id, nueva ? { nueva: true, cita } : {}), { replace: true });
      else setCrear({ paciente: { id: p.id, nombre: p.nombre, apellido: p.apellido }, consultar: nueva, cita });
    }).catch((e: Error) => toast('warn', `No se pudo abrir el expediente del paciente: ${e.message}`));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const poner = useCallback((c: Partial<api.FiltrosHc>) => setF((a) => ({ ...a, ...c, p: 'p' in c ? c.p! : 1 })), [setF]);
  const abrir = useCallback((id: number, o?: Parameters<typeof rutaExp>[1]) => navegar(rutaExp(id, o)), [navegar]);
  const perm = op?.perm;
  const medico = !!op?.medico;
  const citas = res.datos?.citas ?? [];
  const nHoy = (solo && medico ? citas.filter((c) => c.mia) : citas).length;
  const hoy = {
    ver: (c: CitaHoyHc) => abrir(c.hc_id!, { consulta: c.consulta_id! }),
    seguir: (c: CitaHoyHc) => abrir(c.hc_id!, { editar: c.consulta_id! }),
    abrir: (c: CitaHoyHc) => abrir(c.hc_id!),
    atender: (c: CitaHoyHc) => c.hc_id ? abrir(c.hc_id, { nueva: true, cita: c.id })
      : setCrear({ paciente: { id: c.paciente_id!, nombre: c.nombre ?? 'Paciente' }, cita: c.id, consultar: true, porId: true }),
  };
  return (
    <div className="ck-page ck-apilado hc-page" style={{ padding: 0, minHeight: 0 }}>
      <header className="ck-header">
        <div>
          <h1 className="ck-title"><span className="ck-title__ico"><Icono n="folder-heart" /></span> Historia clínica</h1>
          <p className="ck-sub">
            El expediente acumulativo de cada paciente: consultas con su evolución, antecedentes, alergias, medicación, signos vitales y documentos.
            {op?.medico && <> Atiendes como <b>{op.medico.nombre}</b>.</>}
          </p>
        </div>
        <AccionesCabecera celular={[perm?.crear && { ico: 'folder-plus', txt: 'Nueva historia', fn: () => setCrear({}) }]}>
          {perm?.crear && <Boton icono="folder-plus" onClick={() => setCrear({})}>Nueva historia</Boton>}
          {perm?.consultar && <Boton variante="primary" icono="stethoscope" onClick={() => setCrear({ atender: true })}>Atender paciente</Boton>}
        </AccionesCabecera>
      </header>
      <SeccionesHc f={f} poner={poner} d={lista.datos} />

      <section className="ck-sec">
        <div className="ck-sec__head">
          <span className="ck-sec__ico"><Icono n="activity" /></span><h2>Pulso clínico</h2>
          <EnVivo desde={sync} />
        </div>
        <Pulso d={res.datos} medico={medico} />
      </section>

      {citas.length > 0 && (
        <section className="ck-sec">
          <div className="ck-sec__head">
            <span className="ck-sec__ico hc-ico-hoy"><Icono n="calendar-heart" /></span><h2>Atención de hoy</h2><span className="hc-count">{nHoy}</span>
            {medico && <span className="ck-sec__end hc-solomias"><Interruptor etiqueta="Solo mis citas" checked={solo} onChange={(e) => setSolo(e.target.checked)} /></span>}
            {perm?.agenda && <BotonEnlace variante="ghost" tamano="sm" className={medico ? '' : 'ck-sec__end'} href={api.enCrm.agenda()} icono="arrow-right">Abrir la agenda</BotonEnlace>}
          </div>
          <div className="ck-tabs-wrap hc-hoy-wrap">
            <Hoy citas={citas} solo={solo && medico} consultar={!!perm?.consultar} a={hoy} />
          </div>
        </section>
      )}

      <Lista
        f={f} poner={poner} d={lista.datos} cargando={lista.actualizando} error={lista.error} recargar={lista.recargar}
        medicos={op?.medicos ?? []} perm={{ consultar: !!perm?.consultar, pacientes: !!perm?.pacientes, agendar: !!perm?.agendar }}
        abrir={(r: FilaHc, o) => abrir(r.hc_id, o)} irPaciente={(pid) => navegar(`/pacientes/${pid}`)} agendar={(pid) => navegar(api.enCrm.agendar(pid))}
      />
      <ModalCrear pedido={crear} op={op} onCerrar={() => setCrear(null)} abrir={abrir} />
      <Datalists />
    </div>
  );
}
