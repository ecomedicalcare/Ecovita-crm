import { Boton, Celda, CeldaTitulo, Codigo, Fila, Icono, Lista, Tabla, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Seccion } from '@/kit/Seccion';
import { cn } from '@/lib/utils';
import type { EstadoMigracion } from './tipos';

/** Columnas de la tabla de copia (escritorio); en el celular cada fila pasa a tarjeta. */
const COLS = 'minmax(9rem, 1fr) minmax(12rem, 1.6fr) minmax(6rem, .6fr) minmax(6rem, .6fr) minmax(12rem, 1.4fr)';
const APAGADO = 'text-sm text-muted-foreground';

/** Un área de la copia: sus tablas con lo que hay en MySQL y el resultado de la última copia (escritas, huérfanos, errores). */
export function Area({ a, ocupado, copiar }: { a: EstadoMigracion['areas'][number]; ocupado: string | null; copiar: () => void }) {
  const inf = new Map((a.ultima?.informe ?? []).map((r) => [r.clave, r]));
  const u = a.ultima;
  return (
    <Seccion ico="table-2" titulo={a.titulo}
      extra={<Boton tamano="sm" icono="copy" ocupado={ocupado === a.clave} disabled={!!ocupado} onClick={copiar}>{u ? 'Copiar de nuevo' : 'Copiar'}</Boton>}>
      {u && (
        <p className="m-0 mb-2 flex items-center gap-2 text-sm text-muted-foreground [&_svg]:size-4">
          <Icono n={u.ok ? 'circle-check' : u.fin ? 'circle-x' : 'loader'} className={cn(u.ok && 'text-ok-texto', u.ok === false && 'text-destructive-texto')} />
          Última copia: {u.inicio}{u.fin ? '' : ' (en curso o interrumpida)'}
        </p>
      )}
      <Lista etiqueta={`Tablas de ${a.titulo}`}>
        <Tabla etiqueta={`Tablas de ${a.titulo}`} cols={COLS} acciones={false}
          cabeceras={['Tabla', 'Origen → destino', { texto: 'En MySQL', num: true }, { texto: 'Copiadas', num: true }, 'Revisión']}>
          {a.tablas.map((t) => {
            const r = inf.get(t.clave);
            const cuadra = r && !r.error && r.enDestino === r.leidos;
            return (
              <Fila key={t.clave}>
                <CeldaTitulo><b>{t.titulo}</b></CeldaTitulo>
                <Celda etiqueta="Origen → destino"><span className="flex flex-wrap items-center gap-1"><Codigo>{t.origen}</Codigo> → <Codigo>{t.destino}</Codigo></span></Celda>
                <Celda etiqueta="En MySQL" num>{t.enMysql === null ? <span className={APAGADO}>No existe</span> : nf(t.enMysql)}</Celda>
                <Celda etiqueta="Copiadas" num>{r ? nf(r.enDestino) : '—'}</Celda>
                <Celda etiqueta="Revisión">
                  <span className="flex flex-wrap gap-1">
                    {r?.error ? <span title={r.error}><Insignia tono="peligro" icono="circle-x">{r.error.slice(0, 80)}</Insignia></span>
                      : t.enMysql === null ? <span className={APAGADO}>No existe en el sistema anterior · se omite</span>
                      : !r ? <span className={APAGADO}>Sin copiar</span>
                        : <Insignia tono={cuadra ? 'ok' : 'aviso'} icono={cuadra ? 'check' : 'triangle-alert'}>{cuadra ? 'Cuadra' : `${nf(r.leidos - r.enDestino)} sin copiar`}</Insignia>}
                    {r?.huerfanos.map((h) => <span key={h.columna} title={`Ejemplos (id en MySQL): ${h.ejemplos.join(', ')}`}><Insignia tono="aviso" icono="link">{nf(h.n)} sin {h.columna}</Insignia></span>)}
                  </span>
                </Celda>
              </Fila>
            );
          })}
        </Tabla>
      </Lista>
    </Seccion>
  );
}
