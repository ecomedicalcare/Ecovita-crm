import { useNavigate } from 'react-router-dom';
import type { BandejaConsultorio, FilaConsultorio } from '@ecovita/shared';
import { Boton, BotonEnlace, Celda, CeldaAcciones, CeldaPrincipal, Fila, Tabla } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { enCrm } from '../historia/api';
import { ESTADOS, PESTANAS, datosDe, momento, tipoDe } from './textos';

/** Filas de la bandeja del consultorio, con la tabla de Órdenes. La acción depende de la pestaña. */
interface P { d: BandejaConsultorio; p: (typeof PESTANAS)[number]; filas: FilaConsultorio[]; ocupada: number | null; atender: (cita: number) => void }

export function Filas({ d, p, filas, ocupada, atender }: P) {
  const navegar = useNavigate();
  const abrir = (f: FilaConsultorio) => (f.consulta_id ? () => navegar(`/consultorio/${f.consulta_id}`) : undefined);
  // Una cita de otro día futuro todavía no se atiende
  const seAtiende = d.puede.atender && d.fecha <= d.hoy;
  return (
    <Tabla etiqueta={p.etiqueta} cols="minmax(0,2.2fr) minmax(0,1.1fr) minmax(0,1.7fr) minmax(0,1.4fr) 10rem" cabeceras={['Paciente', p.momento, 'Motivo', 'Estado']}>
      {filas.map((f) => {
        const [cuando, nota] = momento(f, d.hoy);
        const [estado, tono] = ESTADOS[f.estado];
        return (
          <Fila key={`${f.cita_id}-${f.consulta_id}`}>
            <CeldaPrincipal nombre={f.nombre} onAbrir={abrir(f)} detalle={datosDe(f)}
              junto={f.alergias.length > 0 && <Insignia tono="peligro" icono="shield-alert">Alergia: {f.alergias.join(', ')}</Insignia>} />
            <Celda etiqueta={p.momento}><b className="tabular-nums">{cuando}</b>{nota && <small className="text-xs text-muted-foreground">{nota}</small>}</Celda>
            <Celda etiqueta="Motivo"><span>{f.motivo ?? 'Sin escribir'}</span><small className="text-xs text-muted-foreground">{[tipoDe(f.tipo), d.medico_id ? '' : f.medico].filter(Boolean).join(' · ')}</small></Celda>
            <Celda etiqueta="Estado">
              <span className="flex flex-wrap gap-2">
                {f.falta.length ? <Insignia tono="aviso">Falta {f.falta.join(' y ')}</Insignia> : <Insignia tono={tono}>{estado}</Insignia>}
                {f.sin_pagar && <Insignia tono="aviso" icono="banknote">Sin pagar</Insignia>}
              </span>
            </Celda>
            <CeldaAcciones>
              {f.estado === 'borrador' ? <Boton tamano="sm" icono="file-pen-line" onClick={abrir(f)}>{d.puede.atender ? 'Continuar' : 'Ver consulta'}</Boton>
                : f.estado === 'finalizada' ? <Boton tamano="sm" icono="file-check-2" onClick={abrir(f)}>Ver consulta</Boton>
                  : f.dias !== null ? <Seguir f={f} agendar={d.puede.agendar} />
                    : seAtiende && f.cita_id ? <Boton tamano="sm" icono="stethoscope" ocupado={ocupada === f.cita_id} disabled={ocupada !== null} onClick={() => atender(f.cita_id!)}>Atender</Boton> : null}
            </CeldaAcciones>
          </Fila>
        );
      })}
    </Tabla>
  );
}

/** Seguimiento: llamar al paciente; sin teléfono, agendarle su control. */
function Seguir({ f, agendar }: { f: FilaConsultorio; agendar: boolean }) {
  if (f.telefono) return <BotonEnlace tamano="sm" icono="phone" href={`tel:${f.telefono.replace(/[^\d+]/g, '')}`} aria-label={`Llamar a ${f.nombre}, ${f.telefono}`}>Llamar</BotonEnlace>;
  if (agendar && f.paciente_id) return <BotonEnlace tamano="sm" icono="calendar-plus" href={enCrm.agendar(f.paciente_id, f.fecha, f.medico_id)}>Agendar</BotonEnlace>;
  return <span className="text-xs text-muted-foreground">Sin teléfono</span>;
}
