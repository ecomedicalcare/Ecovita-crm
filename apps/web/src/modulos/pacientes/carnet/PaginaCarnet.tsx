import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { RespuestaCarnets } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import { api } from '@/lib/api';
import { telonAbrir } from '@/lib/telon';
import { Carnet } from './Carnet';
import '@/kit/estilos/modulos/pacientes-carnet.css';

/**
 * /pacientes/carnet?ids=1,2,3 — página para imprimir (fuera del marco del CRM, como pacientes-carnet.php).
 * Varios pacientes a la vez (nuevo: desde la selección de la lista). &print=1 abre el diálogo de impresión solo.
 */
export function PaginaCarnet() {
  const [sp] = useSearchParams();
  const ids = sp.get('ids') ?? sp.get('id') ?? '';
  const auto = sp.get('print') === '1';
  const [d, setD] = useState<RespuestaCarnets | null>(null);
  const [error, setError] = useState('');

  // Se abre en una pestaña nueva: el telón de marca se retira con un fundido (aquí no hay menú al que volar)
  useEffect(() => void telonAbrir('.cnt-sin-logo'), []);

  useEffect(() => {
    api<RespuestaCarnets>(`/api/pacientes/carnet?ids=${encodeURIComponent(ids)}`)
      .then((r) => (r.pacientes.length ? setD(r) : setError('Paciente no encontrado.')))
      .catch(() => setError('No se pudo cargar el carnet.'));
  }, [ids]);

  useEffect(() => {
    if (!d) return;
    document.title = d.pacientes.length === 1 ? `Carnet · ${d.pacientes[0]!.nombre} ${d.pacientes[0]!.apellido}` : `Carnets · ${d.pacientes.length} pacientes`;
    if (auto) {
      const t = window.setTimeout(() => window.print(), 600);
      return () => window.clearTimeout(t);
    }
  }, [d, auto]);

  if (error) return <main className="cnt-page"><p className="cnt-nota"><Icono n="circle-alert" /> {error}</p></main>;
  if (!d) return <main className="cnt-page"><p className="cnt-nota">Preparando el carnet…</p></main>;
  const hoy = new Intl.DateTimeFormat('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());
  return (
    <main className="cnt-page">
      <header className="cnt-barra">
        <div>
          <b>{d.pacientes.length === 1 ? 'Carnet del paciente' : `${d.pacientes.length} carnets`}</b>
          <span>Tamaño tarjeta (85,6 × 54 mm): imprime en cartulina o en una impresora de carnets. El QR abre la ficha del paciente.</span>
        </div>
        <div className="cnt-barra__acc">
          <Boton variante="primary" icono="printer" onClick={() => window.print()}>Imprimir</Boton>
          <Boton icono="x" onClick={() => window.close()}>Cerrar</Boton>
        </div>
      </header>
      <div className="cnt-hoja">{d.pacientes.map((p) => <Carnet key={p.id} p={p} c={d.centro} hoy={hoy} />)}</div>
    </main>
  );
}
