import { useRef, useState } from 'react';
import { Boton, BotonEnviar, GrupoAvatares, Icono, TextoEscribe, confeti, toast, useFlip, useMecer, volarA } from '@/kit';

/** Tercera tanda de la galería (22-nov-2026): las piezas de movimiento que Carlos eligió y no estaban en el kit. */
const EQUIPO = ['Carlos Cruz', 'Ana Pérez', 'Luis Mora', 'María Gómez', 'José Díaz', 'Rosa Peña', 'Juan Rosario'].map((nombre) => ({ nombre }));
const ECO = 'Juan tiene 2 estudios pendientes: US abdominal (sin informe) y hemograma (resultado listo). ¿Te preparo el resumen para el médico?';
const COLA0 = [{ id: 1, n: 'María Pérez', h: '9:00' }, { id: 2, n: 'José Díaz', h: '9:15' }, { id: 3, n: 'Ana Gómez', h: 'URGENTE' }];

export function MuestraMovimiento() {
  const [cola, setCola] = useState(COLA0), [avisos, setAvisos] = useState(2), [eco, setEco] = useState(0), [orden, setOrden] = useState(0);
  const lista = useRef<HTMLDivElement>(null), destino = useRef<HTMLSpanElement>(null);
  useFlip(lista, cola);
  const mece = useMecer(avisos);
  const caja = { padding: '1.1rem', display: 'grid', gap: '1.2rem', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', alignItems: 'start' } as const;
  return (
    <div className="ck-apilado" style={{ paddingTop: '1rem' }}>
      <section className="ck-card" style={caja}>
        <div className="ck-apilado" style={{ gap: '.7rem' }}><h3 className="ck-lbl">Grupo de avatares</h3>
          <GrupoAvatares personas={EQUIPO} etiqueta="Equipo de la jornada" />
          <small className="ck-muted">Equipo de una cita, firmantes de un documento, usuarios en línea.</small></div>
        <div className="ck-apilado" style={{ gap: '.7rem' }}><h3 className="ck-lbl">Anticipación al enviar</h3>
          <BotonEnviar onClick={() => new Promise((ok) => setTimeout(ok, 500))}>Enviar a la empresa</BotonEnviar>
          <small className="ck-muted">El avión retrocede antes de salir: se entiende que algo se fue.</small></div>
        <div className="ck-apilado" style={{ gap: '.7rem' }}><h3 className="ck-lbl">Arcos</h3>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.6rem', flexWrap: 'wrap' }}>
            <Boton icono="plus" onClick={(e) => { volarA(e.currentTarget, destino.current); window.setTimeout(() => setOrden((n) => n + 1), 650); }}>Guantes nitrilo</Boton>
            <span ref={destino} className="ck-tag"><Icono n="clipboard-list" /> Orden <b>{orden}</b></span></div>
          <small className="ck-muted">El artículo viaja en curva hasta la orden de compra.</small></div>
      </section>
      <section className="ck-card" style={caja}>
        <div className="ck-apilado" style={{ gap: '.6rem' }}><h3 className="ck-lbl">Lista que se reordena</h3>
          <div ref={lista} className="ck-apilado" style={{ gap: '.35rem' }}>
            {cola.map((c) => <div key={c.id} data-flip={c.id} className="ck-tag" style={{ justifyContent: 'space-between', padding: '.5rem .75rem' }}><span>{c.n}</span><b>{c.h}</b></div>)}</div>
          <Boton icono="arrow-up-down" onClick={() => setCola((x) => [x[x.length - 1]!, ...x.slice(0, -1)])}>Pasar el urgente al frente</Boton></div>
        <div className="ck-apilado" style={{ gap: '.6rem' }}><h3 className="ck-lbl">Texto que se escribe (Eco)</h3>
          <p style={{ margin: 0, minHeight: '4.5rem' }}><TextoEscribe key={eco} texto={ECO} /></p>
          <Boton icono="sparkles" onClick={() => setEco((n) => n + 1)}>Preguntar a Eco</Boton></div>
        <div className="ck-apilado" style={{ gap: '.6rem' }}><h3 className="ck-lbl">Campana y confeti</h3>
          <div style={{ display: 'flex', gap: '.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="ck-tag" style={{ padding: '.5rem .7rem' }}><span className={mece} style={{ display: 'inline-flex' }}><Icono n="bell" /></span> {avisos}</span>
            <Boton onClick={() => setAvisos((n) => n + 1)}>Llega un aviso</Boton></div>
          <Boton variante="ok" icono="party-popper" onClick={(e) => { confeti(e.currentTarget); toast('ok', 'Caja cuadrada (demostración)'); }}>Cerrar caja cuadrada</Boton>
          <small className="ck-muted">Confeti solo para logros grandes.</small></div>
      </section>
    </div>
  );
}
