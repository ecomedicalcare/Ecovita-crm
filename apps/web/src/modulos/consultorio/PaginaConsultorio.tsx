import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Boton, Buscador, CabeceraPagina, Celda, CeldaAcciones, CeldaPrincipal, Fecha, Fila, Lista, BarraLista, Pagina, PestanasGoo, Tabla, Vacio, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { FILAS, type FilaBandeja, type PestanaBandeja } from './muestra';

/**
 * Consultorio · bandeja del médico (con-1, maqueta con datos ficticios; docs/plan-consultorio.md §4.4 A). La pestaña elige
 * el conjunto y los filtros afinan dentro. «Atender siguiente» toma al primero que ya está en sala.
 */
const PESTANAS: { valor: PestanaBandeja; etiqueta: string; corta: string; icono: string; momento: string; accion: string; ico: string; vacio: string }[] = [
  { valor: 'atender', etiqueta: 'Por atender', corta: 'Atender', icono: 'users', momento: 'Cita', accion: 'Atender', ico: 'stethoscope', vacio: 'No tienes pacientes por atender.' },
  { valor: 'consulta', etiqueta: 'En consulta', corta: 'Consulta', icono: 'file-pen-line', momento: 'Inicio', accion: 'Continuar', ico: 'file-pen-line', vacio: 'No tienes consultas abiertas.' },
  { valor: 'seguimiento', etiqueta: 'Seguimiento', corta: 'Controles', icono: 'calendar-clock', momento: 'Control', accion: 'Llamar', ico: 'phone', vacio: 'No hay controles próximos ni vencidos.' },
  { valor: 'finalizadas', etiqueta: 'Finalizadas', corta: 'Hechas', icono: 'circle-check', momento: 'Cita', accion: 'Ver consulta', ico: 'file-check-2', vacio: 'Todavía no has finalizado consultas hoy.' },
];

export function PaginaConsultorio() {
  const navegar = useNavigate();
  const [tab, setTab] = useState<PestanaBandeja>('atender');
  const [q, setQ] = useState('');
  const [dia, setDia] = useState('2026-12-24');
  const siguiente = FILAS.atender.find((f) => f.estado === 'En sala');
  const p = PESTANAS.find((x) => x.valor === tab)!;
  const filas = FILAS[tab].filter((f) => `${f.paciente} ${f.motivo}`.toLowerCase().includes(q.trim().toLowerCase()));
  // La maqueta solo tiene la consulta de Marina: abrir otra mostraría datos de la persona equivocada
  const abrir = (f: FilaBandeja) => (f.id === 1 ? navegar('/consultorio/1') : toast('info', `En la maqueta solo se abre la consulta de ${FILAS.atender[0]!.paciente}.`));
  const accion = (f: FilaBandeja) => (tab === 'seguimiento' ? toast('info', `Aquí se llamará a ${f.paciente}.`) : abrir(f));

  // Enter atiende al siguiente, salvo que el foco esté en un control (ahí Enter ya hace lo suyo)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && siguiente && document.activeElement === document.body) navegar(`/consultorio/${siguiente.id}`);
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [navegar, siguiente]);

  return (
    <Pagina>
      <CabeceraPagina icono="stethoscope" titulo="Consultorio" sub="Tus pacientes de hoy, las consultas abiertas y los controles que siguen."
        acciones={siguiente && <Boton variante="primary" icono="arrow-right" onClick={() => abrir(siguiente)}>Atender siguiente</Boton>} />
      <Aviso titulo="Maqueta para aprobar">Las personas y los datos son ficticios. Nada se guarda.</Aviso>
      <PestanasGoo etiqueta="Bandeja del consultorio" controla="consultorio-lista" activa={tab} onCambiar={(v) => setTab(v as PestanaBandeja)}
        pestanas={PESTANAS.map((x) => ({ valor: x.valor, etiqueta: x.etiqueta, corta: x.corta, icono: x.icono, contador: FILAS[x.valor].length }))} />
      <div id="consultorio-lista">
        <Lista etiqueta={p.etiqueta}>
          <BarraLista>
            <Buscador valor={q} onCambiar={setQ} placeholder="Paciente o motivo…" etiqueta="Buscar en la bandeja" />
            {tab !== 'seguimiento' && <Fecha aria-label="Día de la bandeja" className="sm:w-56" valor={dia} onCambiar={setDia} />}
          </BarraLista>
          {filas.length ? (
            <Tabla etiqueta={p.etiqueta} cols="minmax(0,2.2fr) minmax(0,1.1fr) minmax(0,1.7fr) minmax(0,1.4fr) 10rem" cabeceras={['Paciente', p.momento, 'Motivo', 'Estado']}>
              {filas.map((f) => (
                <Fila key={f.id}>
                  <CeldaPrincipal nombre={f.paciente} onAbrir={() => abrir(f)} detalle={f.datos}
                    junto={f.alergia && <Insignia tono="peligro" icono="shield-alert">Alergia: {f.alergia}</Insignia>} />
                  <Celda etiqueta={p.momento}><b className="tabular-nums">{f.hora}</b><small className="text-xs text-muted-foreground">{f.nota}</small></Celda>
                  <Celda etiqueta="Motivo"><span>{f.motivo}</span><small className="text-xs text-muted-foreground">{f.tipo}</small></Celda>
                  <Celda etiqueta="Estado">
                    <span className="flex flex-wrap gap-2"><Insignia tono={f.tono}>{f.estado}</Insignia>{f.sinPagar && <Insignia tono="aviso" icono="banknote">Sin pagar</Insignia>}</span>
                  </Celda>
                  <CeldaAcciones><Boton tamano="sm" icono={p.ico} onClick={() => accion(f)}>{p.accion}</Boton></CeldaAcciones>
                </Fila>
              ))}
            </Tabla>
          ) : q ? <Vacio icono="search-x" titulo="Nadie coincide con la búsqueda." /> : <Vacio icono={p.icono} titulo={p.vacio} />}
        </Lista>
      </div>
    </Pagina>
  );
}
