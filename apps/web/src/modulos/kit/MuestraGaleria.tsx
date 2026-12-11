import { useState } from 'react';
import { Acordeon, Alternar, BordeVivo, Boton, Dock, LineaTiempo, TarjetaCifra, PadFirma, SelectorColumnas, toast, useColumnas } from '@/kit';

/** Las 9 piezas que Carlos eligió en la galería (22-nov-2026), funcionando con el acento y el tema del CRM. */
const COLS = [{ id: 'pac', titulo: 'Paciente', fija: true }, { id: 'ced', titulo: 'Cédula' }, { id: 'edad', titulo: 'Edad' }, { id: 'cita', titulo: 'Última cita' }];
const FILAS = [['Ana Pérez', '001-1234567-8', '34', '20/11/2026'], ['Luis Gómez', '402-7654321-0', '51', '18/11/2026'], ['Rosa Díaz', '223-0000001-5', '27', '15/11/2026']];
const MSG = ['Cita confirmada', 'Receta enviada por WhatsApp', 'Pago registrado', 'Estudio subido a PACS'];

export function MuestraGaleria() {
  const c = useColumnas('kit-demo', COLS);
  const [vista, setVista] = useState('dia');
  const [n, setN] = useState(0);
  return (
    <div className="ck-apilado" style={{ paddingTop: '1rem' }}>
      <section className="ck-card" style={{ padding: '1.1rem', display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))' }}>
        <TarjetaCifra grande c={{ etiqueta: 'Ingresos del mes', icono: 'wallet', valor: 'RD$ 384,200', cambio: { texto: '+12% vs. octubre', tono: 'sube' }, serie: [38, 34, 36, 26, 29, 20, 22, 14, 16, 6].map((x) => 50 - x) }} />
        <TarjetaCifra grande c={{ etiqueta: 'Estudios PACS', icono: 'scan', valor: '1,284', cambio: { texto: '-4%', tono: 'baja' }, grafico: { tipo: 'barras', v: [12, 18, 15, 22, 19, 17, 14, 16, 13, 12] } }} />
        <BordeVivo><div style={{ padding: '1rem' }}><b>US abdominal · Urgente</b><br /><small className="ck-muted">Esperando informe · 12 min</small></div></BordeVivo>
      </section>
      <section className="ck-card" style={{ padding: '1.1rem', display: 'grid', gap: '1.2rem', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))' }}>
        <div><h3 className="ck-lbl">Línea de tiempo</h3>
          <LineaTiempo eventos={[{ titulo: 'Certificado emitido', fecha: '22/11 09:14', detalle: 'Dra. Cruz', icono: 'scroll-text', tono: 'ok' },
            { titulo: 'Enviado por WhatsApp', fecha: '22/11 09:15', icono: 'send', tono: 'info' }, { titulo: 'Firma ocultada en el PDF', fecha: '22/11 10:02', detalle: 'Carlos', icono: 'signature', tono: 'warn' }]} /></div>
        <div><h3 className="ck-lbl">Acordeón</h3>
          <Acordeon uno secciones={[{ id: 'a', titulo: 'Antecedentes personales', icono: 'heart-pulse', abierta: true, contenido: 'Hipertensión controlada desde 2019.' },
            { id: 'b', titulo: 'Quirúrgicos', icono: 'scissors', contenido: 'Apendicectomía, 2010.' }, { id: 'c', titulo: 'Alergias', icono: 'triangle-alert', contenido: 'Penicilina.' }]} /></div>
      </section>
      <section className="ck-card" style={{ padding: '1.1rem', display: 'flex', flexWrap: 'wrap', gap: '1.2rem', alignItems: 'center' }}>
        <Dock accesos={[{ id: 'c', icono: 'calendar-plus', etiqueta: 'Nueva cita', onClick: () => toast('info', 'Nueva cita') }, { id: 'p', icono: 'wallet', etiqueta: 'Cobrar', onClick: () => toast('info', 'Cobrar') },
          { id: 'b', icono: 'search', etiqueta: 'Buscar paciente', onClick: () => toast('info', 'Buscar paciente'), aviso: 3 }, { id: 'r', icono: 'file-text', etiqueta: 'Receta', onClick: () => toast('info', 'Receta') }]} />
        <Alternar etiqueta="Vista" valor={vista} onCambiar={setVista} opciones={[{ valor: 'dia', etiqueta: 'Día' }, { valor: 'semana', etiqueta: 'Semana' }, { valor: 'mes', etiqueta: 'Mes' }]} />
        <Boton variante="primary" icono="bell" onClick={() => { toast('ok', MSG[n % MSG.length]!); setN(n + 1); }}>Lanzar aviso (se apilan)</Boton>
      </section>
      <section className="ck-lista ck-card">
        <div className="ck-lista__tools"><b>Tabla con columnas a elegir</b><span style={{ flex: 1 }} /><SelectorColumnas c={c} /></div>
        <div className="ck-filas-cont"><table className="ck-table" style={{ width: '100%' }}><thead><tr>{COLS.filter((x) => c.visible(x.id)).map((x) => <th key={x.id}>{x.titulo}</th>)}</tr></thead>
          <tbody>{FILAS.map((f) => <tr key={f[0]}>{COLS.map((x, i) => c.visible(x.id) && <td key={x.id}>{f[i]}</td>)}</tr>)}</tbody></table></div>
      </section>
      <section className="ck-card" style={{ padding: '1.1rem', maxWidth: 460 }}><PadFirma titulo="Firma del paciente" nombre="Ana Pérez Rodríguez" /></section>
    </div>
  );
}
