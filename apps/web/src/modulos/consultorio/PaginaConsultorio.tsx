import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { PestanaConsultorio } from '@ecovita/shared';
import { Boton, Buscador, CabeceraPagina, Fecha, Lista, BarraLista, Pagina, PestanasGoo, Seleccion, hayCapaAbierta, toast } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { EsqueletoModulo } from '@/kit/EsqueletoModulo';
import { ErrorApi } from '@/lib/api';
import { useConsulta, useVista } from '@/lib/consulta';
import { errorDe } from '../historia/util';
import { atender as pedirAtender, bandeja, claveBandeja } from './api';
import { Filas } from './Filas';
import { PESTANAS, coincide, esPestana } from './textos';

/**
 * Consultorio · bandeja del médico (con-2, docs/plan-consultorio.md §4.4 A). La pestaña elige el conjunto y los filtros
 * afinan dentro. Cada médico ve solo lo suyo (lo decide la API); el superadmin elige el médico. «Atender siguiente» toma
 * al primero que espera en la sala.
 */
export function PaginaConsultorio() {
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const [v, setV] = useVista('consultorio', { tab: 'atender' as PestanaConsultorio, fecha: '', medico: '' });
  const pedida = params.get('tab');
  const [tab, setTab] = useState<PestanaConsultorio>(esPestana(pedida) ? pedida : v.tab);
  const [q, setQ] = useState('');
  const [ocupada, setOcupada] = useState<number | null>(null);
  const clave = claveBandeja(v.fecha, v.medico);
  const { datos: d, error, recargar } = useConsulta(clave, () => bandeja(clave), { cadaMs: 30_000, mantener: true });
  const p = PESTANAS.find((x) => x.valor === tab)!;
  const siguiente = d?.puede.atender ? d.siguiente : null;

  const atender = useCallback(async (cita: number) => {
    setOcupada(cita);
    try { navegar(`/consultorio/${(await pedirAtender(cita)).id}`); } catch (e) {
      setOcupada(null);
      const sinPaciente = e instanceof ErrorApi && e.codigo === 'sin_paciente';
      toast('error', errorDe(e), sinPaciente ? { accion: { txt: 'Abrir la cita', fn: () => navegar(`/agenda?cita=${cita}`) }, ms: 9000 } : {});
    }
  }, [navegar]);

  // Enter atiende al siguiente en «Por atender», salvo que el foco esté en un control (ahí Enter ya hace lo suyo)
  const cita = tab === 'atender' && ocupada === null ? siguiente?.cita_id : undefined;
  useEffect(() => {
    if (!cita) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.repeat && document.activeElement === document.body && !hayCapaAbierta()) void atender(cita); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [cita, atender]);

  if (!d && !error) return <EsqueletoModulo cifras={0} filas={4} />;
  const cabecera = (
    <CabeceraPagina icono="briefcase-medical" titulo="Consultorio" sub="Tus pacientes del día, las consultas abiertas y los controles que siguen."
      acciones={siguiente && <Boton variante="primary" icono="arrow-right" ocupado={ocupada === siguiente.cita_id} title={`Sigue ${siguiente.nombre}`} onClick={() => void atender(siguiente.cita_id)}>Atender siguiente</Boton>} />
  );
  if (!d) return <Pagina>{cabecera}<Vacio caso="error" titulo="No se pudo cargar el consultorio." detalle={error} onReintentar={recargar} /></Pagina>;
  if (d.sin_medico && !d.medicos.length) {
    return <Pagina>{cabecera}<Vacio icono="user-round-plus" titulo="Tu usuario no está unido a la ficha de un médico." detalle="Pide que lo vinculen en Médicos, en la ficha del médico, para ver aquí sus pacientes." /></Pagina>;
  }
  const filas = d.filas[tab].filter((f) => coincide(f, q));
  const porDia = tab === 'atender' || tab === 'finalizadas';
  return (
    <Pagina>
      {cabecera}
      <PestanasGoo etiqueta="Bandeja del consultorio" controla="consultorio-lista" url="tab" activa={tab} onCambiar={(x) => { if (esPestana(x)) { setTab(x); setV((a) => ({ ...a, tab: x })); } }}
        pestanas={PESTANAS.map((x) => ({ valor: x.valor, etiqueta: x.etiqueta, corta: x.corta, icono: x.icono, contador: d.filas[x.valor].length }))} />
      <div id="consultorio-lista">
        <Lista etiqueta={p.etiqueta}>
          <BarraLista>
            <Buscador valor={q} onCambiar={setQ} placeholder="Paciente o motivo…" etiqueta="Buscar en la bandeja" />
            {d.medicos.length > 0 && (
              <Seleccion aria-label="Médico" className="sm:w-56" valor={d.medico_id ? String(d.medico_id) : 'todos'} onCambiar={(m) => setV((a) => ({ ...a, medico: m }))}
                opciones={[{ valor: 'todos', etiqueta: 'Todos los médicos' }, ...d.medicos.map((m) => ({ valor: String(m.id), etiqueta: m.nombre }))]} />
            )}
            {porDia && <Fecha aria-label="Día de la bandeja" className="sm:w-56" valor={v.fecha || d.hoy} onCambiar={(x) => setV((a) => ({ ...a, fecha: x === d.hoy ? '' : x }))} />}
          </BarraLista>
          {filas.length ? <Filas d={d} p={p} filas={filas} ocupada={ocupada} atender={(c) => void atender(c)} />
            : q ? <Vacio caso="sinResultados" titulo="Nadie coincide con la búsqueda." onLimpiar={() => setQ('')} /> : <Vacio icono={p.icono} titulo={p.vacio} />}
        </Lista>
      </div>
    </Pagina>
  );
}
