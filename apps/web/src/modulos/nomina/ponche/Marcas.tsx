import { useState } from 'react';
import { NOMBRE_MARCA, ORIGEN_MARCA, type MarcaFila } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Opcion } from '@/components/ecognia/Chips';
import { BotonIcono, Celda, Icono, Paginacion, Tabla, Vacio, nf, toast } from '@/kit';
import { apiBlob } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { Campo } from '../ficha/FormDatos';
import { TITULO } from '../clases';
import { claveMarcas, marcas, revisarMarca, rutaFoto } from './api';

/**
 * Ponche › Marcas (pon-2a): todas las marcas con su evidencia (sede, distancia, precisión, foto) y las hechas sin internet
 * para revisar. Nada se borra ni se edita: lo que se corrige aparece como «Corrección» con su motivo.
 */
const hoyRD = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' });
const fechaHora = (h: string) => new Date(`${h}:00`).toLocaleString('es-DO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function Marcas() {
  const [f, setF] = useState({ desde: hoyRD().slice(0, 8) + '01', hasta: hoyRD(), sinRevisar: false, p: 1 });
  const clave = claveMarcas(f);
  const { datos: l, error } = useConsulta(clave, () => marcas(clave));
  const poner = (x: Partial<typeof f>) => setF((a) => ({ ...a, p: 1, ...x }));
  const verFoto = async (m: MarcaFila) => {
    try { const u = URL.createObjectURL(await apiBlob(rutaFoto(m.id))); window.open(u, '_blank', 'noopener'); window.setTimeout(() => URL.revokeObjectURL(u), 60_000); }
    catch (e) { toast('error', (e as Error).message); }
  };
  const revisar = async (m: MarcaFila) => { try { toast('ok', (await revisarMarca(m.id)).mensaje); } catch (e) { toast('error', (e as Error).message); } };
  return (
    <div className="ck-apilado">
    <div className="flex flex-wrap items-end gap-2">
        <Campo etiqueta="Desde"><input className="ck-input tabular-nums" type="date" value={f.desde} max={f.hasta} onChange={(e) => poner({ desde: e.target.value })} /></Campo>
        <Campo etiqueta="Hasta"><input className="ck-input tabular-nums" type="date" value={f.hasta} min={f.desde} onChange={(e) => poner({ hasta: e.target.value })} /></Campo>
        <Opcion multiple seleccionado={f.sinRevisar} icono="history" onClick={() => poner({ sinRevisar: !f.sinRevisar })}>Solo sin internet por revisar</Opcion>
      </div>
    <section className="ck-card ck-lista" aria-label="Marcas">
      <div className="ck-lista__tools"><h2 className={TITULO}><Icono n="history" /> Marcas</h2></div>
      {error && !l && <Aviso tono="peligro">{error}</Aviso>}
      {l && (l.filas.length ? <>
        <Tabla etiqueta="Marcas" cols="minmax(12rem, 1.6fr) minmax(8rem, 1fr) minmax(8rem, 1fr) minmax(8rem, 1fr) minmax(10rem, 1.4fr) minmax(6rem, auto)"
          cabeceras={['Persona', 'Marca', 'Hora', 'Desde', 'Evidencia']} acciones>
          {l.filas.map((m) => <div key={m.id} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{m.nombre}</b></div>
            <Celda etiqueta="Marca">{NOMBRE_MARCA[m.tipo]}</Celda>
            <Celda etiqueta="Hora"><span className="tabular-nums">{fechaHora(m.hora)}</span></Celda>
            <Celda etiqueta="Desde">{ORIGEN_MARCA[m.origen]}{m.fuera_linea && <small className="block text-aviso-texto">Sin internet{m.revisada ? ' · revisada' : ' · por revisar'}</small>}</Celda>
            <Celda etiqueta="Evidencia">{m.origen === 'ajuste' ? <span>{m.motivo}</span>
              : m.distancia_m != null ? <span className="tabular-nums">{m.sede} · a {nf(m.distancia_m)} m (±{nf(m.precision_m ?? 0)} m)</span> : '—'}</Celda>
            <div className="ck-fila__acts" role="cell">
              {l.editar && m.foto && <BotonIcono icono="camera" etiqueta={`Ver la foto de ${m.nombre}`} onClick={() => void verFoto(m)} />}
              {l.editar && m.fuera_linea && !m.revisada && <BotonIcono icono="check" etiqueta={`Dar por buena la marca de ${m.nombre}`} onClick={() => void revisar(m)} />}
            </div>
          </div>)}
        </Tabla>
        {l.total > l.por_pagina && <Paginacion pagina={f.p} paginas={Math.ceil(l.total / l.por_pagina)} total={l.total} desde={(f.p - 1) * l.por_pagina + 1}
          hasta={Math.min(f.p * l.por_pagina, l.total)} onIr={(p) => setF((a) => ({ ...a, p }))} />}
      </> : <Vacio icono="history" titulo="No hay marcas en estas fechas" />)}
    </section>
    </div>
  );
}
