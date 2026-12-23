import { useState } from 'react';
import { Insignia } from '@/components/ecognia/Insignias';
import { BarraLista, BotonIcono, Buscador, Celda, CeldaAcciones, CeldaPrincipal, Cifras, Fila, Lista, Paginacion, Tabla, TarjetasCifra, Vacio, money, type Cifra } from '@/kit';
import { Bloque } from '../primitivas/Bloque';

/** ui-3 D1 y D3: la tabla única y las dos piezas de cifras, con datos ficticios. */
const FILAS = [
  { id: 1, nombre: 'Ana Pérez', estudio: 'US abdominal', estado: 'Confirmada', tono: 'ok' as const, total: 3500 },
  { id: 2, nombre: 'Luis Gómez', estudio: 'Rayos X de tórax', estado: 'Pendiente', tono: 'aviso' as const, total: 1800 },
  { id: 3, nombre: 'María Rosario', estudio: 'Mamografía', estado: 'Cancelada', tono: 'peligro' as const, total: 4250.5 },
];

const CIFRAS: Cifra[] = [
  { icono: 'calendar-days', etiqueta: 'Citas de hoy', valor: '24', cambio: { texto: '+3 vs ayer', tono: 'sube' }, grafico: { tipo: 'barras', v: [12, 18, 15, 22, 19, 21, 24] } },
  { icono: 'banknote', etiqueta: 'Cobrado', valor: 'RD$ 48,300', cambio: { texto: '-4%', tono: 'baja' }, serie: [30, 34, 31, 38, 36, 33, 32] },
  { icono: 'user-check', etiqueta: 'Atendidas', valor: '18', nota: 'de 24 agendadas', grafico: { tipo: 'medidor', valor: 18, total: 24 } },
];

export function Datos() {
  const [pagina, setPagina] = useState(1);
  const [vacia, setVacia] = useState(false);
  const [q, setQ] = useState('');
  return (
    <>
      <Bloque
        origen="kit/Tabla · kit/Lista"
        ancho
        titulo="Tabla"
        nota="Línea fina sin cebra, cabecera fija al bajar, fila de 40 px (48 en táctil), cifras a la derecha, «Acciones» al final y la paginación dentro. En el celular cada fila pasa a tarjeta y cada filtro ocupa el ancho. Lista, BarraLista, Buscador, Fila, CeldaPrincipal y CeldaAcciones evitan las clases ck-* en los módulos."
        nueva={
          <Lista>
            <BarraLista>
              <Buscador valor={q} onCambiar={setQ} placeholder="Paciente o estudio…" etiqueta="Buscar cita" />
              <BotonIcono icono={vacia ? 'list' : 'inbox'} etiqueta={vacia ? 'Ver filas' : 'Ver vacía'} onClick={() => setVacia(!vacia)} />
            </BarraLista>
            {vacia ? (
              <Vacio icono="calendar-x" titulo="No hay citas" detalle="Prueba con otra fecha." />
            ) : (
              <Tabla
                etiqueta="Citas de ejemplo"
                cols="minmax(10rem, 1.4fr) minmax(8rem, 1fr) minmax(7rem, .8fr) minmax(7rem, .8fr) 5.5rem"
                cabeceras={['Paciente', 'Estudio', 'Estado', { texto: 'Total', num: true }]}
                paginacion={<Paginacion pagina={pagina} paginas={3} total={9} desde={pagina * 3 - 2} hasta={pagina * 3} onIr={setPagina} />}
              >
                {FILAS.map((f) => (
                  <Fila key={f.id}>
                    <CeldaPrincipal nombre={f.nombre} junto={<span className="text-xs text-muted-foreground">#{f.id}</span>} />
                    <Celda etiqueta="Estudio">{f.estudio}</Celda>
                    <Celda etiqueta="Estado"><Insignia tono={f.tono}>{f.estado}</Insignia></Celda>
                    <Celda etiqueta="Total" num><b>{money(f.total)}</b></Celda>
                    <CeldaAcciones><BotonIcono icono="eye" etiqueta={`Ver la cita de ${f.nombre}`} /></CeldaAcciones>
                  </Fila>
                ))}
              </Tabla>
            )}
          </Lista>
        }
      />
      <Bloque
        origen="kit/Cifras · components/ecognia/TarjetaCifra"
        ancho
        titulo="Cifras"
        nota="Dos piezas: la pastilla (en las páginas, arriba de la lista) y la tarjeta de cifra (paneles de Inicio y Reportes), con su mini gráfica y el cambio frente al periodo anterior."
        nueva={
          <div className="grid gap-6">
            <Cifras cifras={CIFRAS.map(({ icono, etiqueta, valor }) => ({ icono, etiqueta, valor }))} etiqueta="Pastillas de ejemplo" />
            <TarjetasCifra cifras={CIFRAS} etiqueta="Tarjetas de ejemplo" />
          </div>
        }
      />
    </>
  );
}
