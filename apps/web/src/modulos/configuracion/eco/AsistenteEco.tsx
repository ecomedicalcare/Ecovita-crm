import { useState } from 'react';
import type { AdminEco, PendienteEco } from '@ecovita/shared';
import { Alternar, Boton, Celda, TarjetasCifra, Tabla, confirmar, toast } from '@/kit';
import { BarraHerramientas, CeldaAcciones, CeldaPrincipal, Fila, Lista } from '@/kit/Lista';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { ModalEnsenar } from './ModalEnsenar';

/**
 * Configuraciones › Inteligencia › Asistente IA (eco-1, solo superadministrador). Lo que Eco no supo contestar, junto por
 * pregunta y por veces, para unirlo a su respuesta; y lo que ya se le enseñó. Las preguntas se guardan sin nombres,
 * cédulas ni teléfonos y se borran a los 90 días (lo hace la API).
 */
const MOTIVO: Record<PendienteEco['motivo'], [string, 'peligro' | 'aviso' | 'neutro']> = {
  no_entendida: ['No la supo', 'peligro'], no_sirvio: ['No le sirvió', 'aviso'], opciones: ['Dudó', 'neutro'],
};
const fecha = (s: string) => new Date(s.replace(' ', 'T')).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });

async function hacer(f: Promise<string>) {
  try { toast('ok', await f); } catch (e) { toast('error', (e as Error).message); }
}

function Pendientes({ d, onEnsenar }: { d: AdminEco; onEnsenar: (p: PendienteEco) => void }) {
  const titulo = new Map(d.temas.map((t) => [t.id, t.titulo]));
  if (!d.pendientes.length) return <Vacio icono="circle-check" titulo="Nada pendiente" detalle="Aquí salen las preguntas que Eco no supo contestar, en las que dudó y las que no sirvieron." />;
  return (
    <Tabla etiqueta="Preguntas sin respuesta" cols="minmax(12rem,2.4fr) minmax(7rem,.8fr) minmax(4rem,.4fr) minmax(7rem,.8fr) 12rem" cabeceras={['Pregunta', 'Qué pasó', { texto: 'Veces', num: true }, 'Última vez']}>
      {d.pendientes.map((p) => (
        <Fila key={p.clave}>
          <CeldaPrincipal nombre={p.pregunta} detalle={p.sugerido ? `Se parece a «${titulo.get(p.sugerido) ?? p.sugerido}»` : undefined} />
          <Celda etiqueta="Qué pasó"><Insignia tono={MOTIVO[p.motivo][1]}>{MOTIVO[p.motivo][0]}</Insignia></Celda>
          <Celda etiqueta="Veces" num>{p.veces}</Celda>
          <Celda etiqueta="Última vez">{fecha(p.ultima)}</Celda>
          <CeldaAcciones><div className="flex flex-wrap justify-end gap-2">
            <Boton tamano="sm" variante="soft" aria-label={`Enseñar «${p.pregunta}»`} onClick={() => onEnsenar(p)}>Enseñar</Boton>
            <Boton tamano="sm" aria-label={`Descartar «${p.pregunta}»`} onClick={() => void hacer(api.descartar(p.clave))}>Descartar</Boton>
          </div></CeldaAcciones>
        </Fila>
      ))}
    </Tabla>
  );
}

function Ensenadas({ d }: { d: AdminEco }) {
  const quitar = async (id: number, frase: string) => {
    if ((await confirmar({ title: '¿Quitar esta frase?', text: `Eco deja de reconocer «${frase}» como se la enseñaste.`, confirmButtonText: 'Quitar' })).isConfirmed) await hacer(api.quitar(id));
  };
  if (!d.frases.length) return <Vacio icono="graduation-cap" titulo="Todavía no le has enseñado nada" detalle="Cuando unas una pregunta con su respuesta, queda aquí por si quieres quitarla." />;
  return (
    <Tabla etiqueta="Frases enseñadas" cols="minmax(12rem,2fr) minmax(10rem,1.6fr) minmax(8rem,1fr) 6rem" cabeceras={['Pregunta', 'Contesta con', 'Enseñada']}>
      {d.frases.map((f) => (
        <Fila key={f.id}>
          <CeldaPrincipal nombre={f.frase} />
          <Celda etiqueta="Contesta con">{f.titulo}</Celda>
          <Celda etiqueta="Enseñada">{fecha(`${f.creada} 00:00`)}{f.por && <small className="block text-xs text-muted-foreground">{f.por}</small>}</Celda>
          <CeldaAcciones><Boton tamano="sm" aria-label={`Quitar «${f.frase}»`} onClick={() => void quitar(f.id, f.frase)}>Quitar</Boton></CeldaAcciones>
        </Fila>
      ))}
    </Tabla>
  );
}

export function AsistenteEco() {
  const { datos: d, error, recargar } = useConsulta(api.CLAVE_PANEL, api.panel);
  const [ver, setVer] = useState('pendientes'), [p, setP] = useState<PendienteEco | null>(null);
  if (!d) return error ? <Vacio caso="error" titulo="No se pudo cargar lo de Eco" detalle={error} onReintentar={recargar} />
    : <div className="flex flex-col gap-6" aria-busy="true"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;
  const r = d.resumen, pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : 'Sin datos');
  return (
    <div className="flex flex-col gap-6">
      <TarjetasCifra etiqueta="Últimos 30 días" className="max-sm:grid max-sm:grid-cols-2 xxs:grid-cols-1" cifras={[
        { icono: 'message-circle-question', etiqueta: 'Preguntas en 30 días', valor: r.preguntas }, { icono: 'circle-check', etiqueta: 'Contestadas', valor: pct(r.contestadas, r.preguntas) },
        { icono: 'smile', etiqueta: 'Dijeron que sirvió', valor: r.sirvio }, { icono: 'circle-x', etiqueta: 'Dijeron que no', valor: r.no_sirvio }]} />
      <Lista etiqueta="Preguntas de Eco">
        <BarraHerramientas>
          <Alternar etiqueta="Qué ver" valor={ver} onCambiar={setVer} opciones={[{ valor: 'pendientes', etiqueta: 'Pendientes' }, { valor: 'frases', etiqueta: 'Enseñadas' }]} />
        </BarraHerramientas>
        {ver === 'pendientes' ? <Pendientes d={d} onEnsenar={setP} /> : <Ensenadas d={d} />}
      </Lista>
      <p className="m-0 text-xs text-muted-foreground">Eco no usa IA de pago: contesta con la guía de Ecognia. Las preguntas se guardan sin cédulas ni teléfonos y se borran a los 90 días.</p>
      {p && <ModalEnsenar p={p} temas={d.temas} onCerrar={() => setP(null)} />}
    </div>
  );
}
