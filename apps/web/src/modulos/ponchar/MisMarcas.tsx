import { NOMBRE_MARCA, ORIGEN_MARCA, type MiPonche } from '@ecovita/shared';
import { Boton, Celda, Icono, Tabla, Vacio } from '@/kit';
import { TITULO } from '../nomina/clases';

/** Las marcas de las últimas 26 horas y las correcciones pedidas (pon-2a). */
const ESTADO = { pendiente: 'Esperando revisión', aprobado: 'Aprobada', rechazado: 'Rechazada' } as const;
const fechaHora = (h: string) => new Date(`${h}:00`).toLocaleString('es-DO', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function MisMarcas({ marcas, ajustes, hora, onCorregir }: { marcas: MiPonche['marcas']; ajustes: MiPonche['ajustes']; hora: (h: string) => string; onCorregir: () => void }) {
  return <>
    <section className="ck-card ck-lista" aria-label="Mis marcas">
      <div className="ck-lista__tools flex-wrap"><h2 className={TITULO}><Icono n="history" /> Mis marcas</h2>
        <Boton tamano="sm" icono="pencil" className="ml-auto max-sm:ml-0" onClick={onCorregir}>Pedir una corrección</Boton></div>
      {marcas.length ? <Tabla etiqueta="Mis marcas" cols="minmax(10rem, 1.4fr) minmax(6rem, .8fr) minmax(8rem, 1fr)" cabeceras={['Marca', 'Hora', 'Desde']} acciones={false}>
        {marcas.map((m) => <div key={m.id} role="row" className="ck-fila">
          <div className="ck-fila__main ck-fila__t" role="cell"><b>{NOMBRE_MARCA[m.tipo]}</b></div>
          <Celda etiqueta="Hora"><span className="tabular-nums">{hora(m.hora)}</span></Celda>
          <Celda etiqueta="Desde">{ORIGEN_MARCA[m.origen]}</Celda>
        </div>)}
      </Tabla> : <Vacio icono="clock" titulo="Todavía no has marcado hoy" />}
    </section>
    {ajustes.length > 0 && <section className="ck-card ck-lista" aria-label="Mis correcciones">
      <div className="ck-lista__tools"><h2 className={TITULO}><Icono n="pencil" /> Mis correcciones</h2></div>
      <Tabla etiqueta="Mis correcciones" cols="minmax(10rem, 1.2fr) minmax(10rem, 1.2fr) minmax(12rem, 2fr) minmax(8rem, 1fr)" cabeceras={['Marca', 'Hora', 'Motivo', 'Estado']} acciones={false}>
        {ajustes.map((a) => <div key={a.id} role="row" className="ck-fila">
          <div className="ck-fila__main ck-fila__t" role="cell"><b>{NOMBRE_MARCA[a.tipo]}</b></div>
          <Celda etiqueta="Hora"><span className="tabular-nums">{fechaHora(a.hora)}</span></Celda>
          <Celda etiqueta="Motivo">{a.motivo}</Celda>
          <Celda etiqueta="Estado">{ESTADO[a.estado]}{a.nota && <small className="block text-muted-foreground">{a.nota}</small>}</Celda>
        </div>)}
      </Tabla>
    </section>}
  </>;
}
