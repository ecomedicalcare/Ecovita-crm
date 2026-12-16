import { useState } from 'react';
import { NOMBRE_CONEXION, type CodigoFila, type RelojFila, type SinDuenoFila } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Tabla, Vacio, confirmar, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { APOYO } from '../clases';
import { CLAVE_RELOJES, borrarReloj, descartarSinDueno, guardarCodigoReloj, nuevaLlaveReloj, relojes } from './api';
import { Bloque } from './Horarios';
import { ModalArchivoReloj } from './ModalArchivoReloj';
import { LlaveReloj, ModalReloj } from './ModalReloj';

/**
 * Parámetros › Relojes (pon-3a, docs/propuesta-ponche.md §6, R1–R8): los relojes de cualquier marca, el código de cada
 * persona en el aparato y las marcas que llegaron con un código sin dueño. Lo cambia quien gestiona el ponche.
 */
const hace = (iso: string | null) => {
  if (!iso) return 'Todavía no se ha conectado';
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  return min < 1 ? 'Habló hace un momento' : min < 60 ? `Habló hace ${min} min` : min < 1440 ? `Habló hace ${Math.round(min / 60)} h`
    : `Habló el ${new Date(iso).toLocaleDateString('es-DO', { day: 'numeric', month: 'short' })}`;
};
const desfase = (s: number | null) => (s != null && Math.abs(s) >= 120 ? `La hora del reloj va ${Math.round(Math.abs(s) / 60)} min ${s > 0 ? 'adelantada' : 'atrasada'}` : null);
const dia = (iso: string) => new Date(iso).toLocaleString('es-DO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function Relojes() {
  const { datos: d, error } = useConsulta(CLAVE_RELOJES, relojes);
  const [editar, setEditar] = useState<RelojFila | 'nuevo' | null>(null);
  const [archivo, setArchivo] = useState<RelojFila | null>(null);
  const [llave, setLlave] = useState<{ reloj: RelojFila; llave: string } | null>(null);
  const [verReloj, setVerReloj] = useState('');
  if (error && !d) return <Vacio error icono="wifi-off" titulo="No se pudieron cargar los relojes" detalle={String(error)} />;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  const ed = d.editar, A = ed ? ' 8.5rem' : '';
  const intentar = async (f: () => Promise<{ mensaje: string }>) => { try { toast('ok', (await f()).mensaje); } catch (e) { toast('error', (e as Error).message); } };
  const quitar = async (r: RelojFila) => {
    if (!(await confirmar({ title: `¿Quitar el reloj «${r.nombre}»?`, text: 'Deja de recibir marcas. Las que ya mandó se conservan.', icon: 'warning', confirmButtonText: 'Quitar' })).isConfirmed) return;
    await intentar(() => borrarReloj(r.id));
  };
  const llaveNueva = async (r: RelojFila) => {
    if (!(await confirmar({ title: '¿Crear una llave nueva?', text: 'La llave actual deja de servir: habrá que poner la nueva en el reloj o el programa.', icon: 'warning', confirmButtonText: 'Crear llave' })).isConfirmed) return;
    try { setLlave({ reloj: r, llave: (await nuevaLlaveReloj(r.id)).llave }); } catch (e) { toast('error', (e as Error).message); }
  };
  const reloj = verReloj ? d.relojes.find((r) => String(r.id) === verReloj) : undefined;
  const codigoDe = (c: CodigoFila) => (reloj ? c.propios[String(reloj.id)] ?? null : c.general);
  const cambiarCodigo = async (c: CodigoFila) => {
    const r = await confirmar({ title: `Código de ${c.nombre}${reloj ? ` en «${reloj.nombre}»` : ''}`, icon: 'question', input: 'text', inputValue: codigoDe(c) ?? '',
      text: reloj ? 'Solo si en este reloj la registraron con otro número. Vacío: usa el código general.' : 'El número con el que la registraron en el reloj. Vacío: sin código.',
      confirmButtonText: 'Guardar', inputValidator: (v: unknown) => (/^[A-Za-z0-9_-]{0,20}$/.test(String(v).trim()) ? null : 'De 1 a 20 letras o números, sin espacios.') });
    if (r.isConfirmed) await intentar(() => guardarCodigoReloj(c.empleado_id, reloj?.id ?? null, String(r.value ?? '').trim()));
  };
  const asignar = async (s: SinDuenoFila) => {
    const r = await confirmar({ title: `¿De quién es el código ${s.codigo}?`, icon: 'question', input: 'select', inputPlaceholder: 'Elige a la persona', confirmButtonText: 'Asignar',
      inputOptions: Object.fromEntries(d.codigos.map((c) => [String(c.empleado_id), c.general ? `${c.nombre} (hoy usa ${c.general})` : c.nombre])),
      text: `Sus ${nf(s.marcas)} marcas pasan a esa persona. Si ya tiene otro código, este queda solo para «${s.reloj}».`,
      inputValidator: (v: unknown) => (v ? null : 'Elige a la persona.') });
    if (!r.isConfirmed) return;
    const c = d.codigos.find((x) => String(x.empleado_id) === String(r.value))!;
    await intentar(() => guardarCodigoReloj(c.empleado_id, c.general && c.general !== s.codigo ? s.reloj_id : null, s.codigo));
  };
  const descartar = async (s: SinDuenoFila) => {
    if (!(await confirmar({ title: `¿Descartar las marcas del código ${s.codigo}?`, text: 'Por ejemplo, si eran pruebas del técnico. No pasan al ponche.', icon: 'warning', confirmButtonText: 'Descartar' })).isConfirmed) return;
    await intentar(() => descartarSinDueno(s.reloj_id, s.codigo));
  };
  return (
    <section className="ck-apilado" aria-label="Relojes">
      <Bloque titulo="Relojes de ponche" icono="fingerprint" accion={ed && <Boton tamano="sm" icono="plus" onClick={() => setEditar('nuevo')}>Agregar reloj</Boton>}>
        {d.relojes.length ? <Tabla etiqueta="Relojes" cols={`minmax(12rem, 1.6fr) minmax(12rem, 1.6fr) minmax(8rem, 1fr) minmax(12rem, 1.6fr)${A}`}
          cabeceras={['Reloj', 'Conexión', 'Sede', 'Estado']} acciones={ed}>
          {d.relojes.map((r) => <div key={r.id} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{r.nombre}</b>
              <small className="block text-muted-foreground">{[r.marca, r.modelo, r.serie && `serie ${r.serie}`].filter(Boolean).join(' · ') || 'Sin marca ni modelo'}</small></div>
            <Celda etiqueta="Conexión">{NOMBRE_CONEXION[r.conexion]}</Celda>
            <Celda etiqueta="Sede">{r.sucursal}</Celda>
            <Celda etiqueta="Estado">{r.activo ? <>{r.conexion === 'archivo' ? 'Se sube el archivo' : hace(r.ultima_conexion)}
              <small className="block text-muted-foreground">{nf(r.marcas_hoy)} marca{r.marcas_hoy === 1 ? '' : 's'} hoy</small>
              {desfase(r.desfase_seg) && <small className="block text-aviso-texto">{desfase(r.desfase_seg)}</small>}</> : <span className="text-muted-foreground">Desactivado</span>}</Celda>
            {ed && <div className="ck-fila__acts" role="cell">
              <BotonIcono icono="pencil" etiqueta={`Editar ${r.nombre}`} onClick={() => setEditar(r)} />
              <BotonIcono icono="file-up" etiqueta={`Subir archivo de ${r.nombre}`} onClick={() => setArchivo(r)} />
              {(r.conexion === 'api' || r.conexion === 'http') && <BotonIcono icono="key-round" etiqueta={`Nueva llave de ${r.nombre}`} onClick={() => void llaveNueva(r)} />}
              <BotonIcono icono="trash-2" etiqueta={`Quitar ${r.nombre}`} onClick={() => void quitar(r)} /></div>}
          </div>)}
        </Tabla> : <Vacio icono="fingerprint" titulo="Sin relojes todavía"
          detalle={ed ? 'Cualquier marca sirve: agréguelo con «Agregar reloj» y elija cómo entrega las marcas.' : undefined} />}
      </Bloque>
      {d.sin_dueno.length > 0 && <Bloque titulo="Marcas con código sin dueño" icono="user-plus">
        <Tabla etiqueta="Marcas sin dueño" cols={`minmax(10rem, 1.4fr) minmax(6rem, .6fr) minmax(6rem, .6fr) minmax(12rem, 1.6fr)${ed ? ' 5.5rem' : ''}`}
          cabeceras={['Reloj', 'Código', { texto: 'Marcas', num: true }, 'Desde – hasta']} acciones={ed}>
          {d.sin_dueno.map((s) => <div key={`${s.reloj_id}-${s.codigo}`} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{s.reloj}</b></div>
            <Celda etiqueta="Código"><span className="tabular-nums">{s.codigo}</span></Celda>
            <Celda etiqueta="Marcas" num><span className="tabular-nums">{nf(s.marcas)}</span></Celda>
            <Celda etiqueta="Desde – hasta"><span className="tabular-nums">{dia(s.primera)} – {dia(s.ultima)}</span></Celda>
            {ed && <div className="ck-fila__acts" role="cell">
              <BotonIcono icono="user-plus" etiqueta={`Asignar el código ${s.codigo}`} onClick={() => void asignar(s)} />
              <BotonIcono icono="x" etiqueta={`Descartar el código ${s.codigo}`} onClick={() => void descartar(s)} /></div>}
          </div>)}
        </Tabla>
      </Bloque>}
      <Bloque titulo="Código de cada persona en el reloj" icono="scan-line" accion={d.relojes.length > 1 &&
        <select className="ck-select" aria-label="Ver los códigos de" value={verReloj} onChange={(e) => setVerReloj(e.target.value)}>
          <option value="">Código general</option>{d.relojes.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select>}>
        <p className={`${APOYO} px-4 py-2`}>Es el número con el que registraron a la persona en el aparato. Las huellas y las caras se quedan en el reloj: Ecognia nunca las recibe.</p>
        {d.codigos.length ? <Tabla etiqueta="Códigos en el reloj" cols={`minmax(12rem, 2fr) minmax(8rem, 1fr)${ed ? ' 3rem' : ''}`} cabeceras={['Persona', 'Código']} acciones={ed}>
          {d.codigos.map((c) => <div key={c.empleado_id} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{c.nombre}</b></div>
            <Celda etiqueta="Código">{codigoDe(c) ? <span className="tabular-nums">{codigoDe(c)}</span>
              : <span className="text-muted-foreground">{reloj && c.general ? `El general (${c.general})` : 'Sin código'}</span>}</Celda>
            {ed && <div className="ck-fila__acts" role="cell"><BotonIcono icono="pencil" etiqueta={`Código de ${c.nombre}`} onClick={() => void cambiarCodigo(c)} /></div>}
          </div>)}
        </Tabla> : <Vacio icono="users-round" titulo="No hay personal activo" />}
      </Bloque>
      <ModalReloj r={editar} onCerrar={() => setEditar(null)} />
      <ModalArchivoReloj r={archivo} onCerrar={() => setArchivo(null)} />
      {llave && <LlaveReloj abierto titulo={`Llave nueva de ${llave.reloj.nombre}`} llave={llave.llave} conexion={llave.reloj.conexion} onCerrar={() => setLlave(null)} />}
    </section>
  );
}
