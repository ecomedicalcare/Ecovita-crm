import { useEffect, useState } from 'react';
import { tituloPestana } from '@/marco/marca';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { RespuestaCarnets } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import { api } from '@/lib/api';
import { telonAbrir } from '@/lib/telon';
import { Carnet } from './Carnet';

/**
 * /pacientes/carnet?ids=1,2,3 — página para imprimir, fuera del marco del CRM.
 * Varios pacientes a la vez (nuevo: desde la selección de la lista). &print=1 abre el diálogo de impresión solo.
 */
/** Fondo gris en pantalla; blanco y sin márgenes al imprimir. */
const HOJA = 'min-h-screen bg-muted pb-8 text-foreground print:min-h-0 print:bg-white print:p-0';
const NOTA = 'px-4 py-12 text-center text-muted-foreground';

export function PaginaCarnet() {
  const navegar = useNavigate();
  // Abierta en otra pestaña se cierra; si llegó por enlace o se recargó, el navegador no deja cerrarla: vuelve (BTN-5)
  const cerrarHoja = () => {
    if (window.opener) window.close();
    else if (window.history.length > 1) navegar(-1);
    else navegar('/pacientes');
  };
  const [sp] = useSearchParams();
  const ids = sp.get('ids') ?? sp.get('id') ?? '';
  const auto = sp.get('print') === '1';
  const [d, setD] = useState<RespuestaCarnets | null>(null);
  const [error, setError] = useState('');

  // Se abre en una pestaña nueva: el telón de marca se retira con un fundido (aquí no hay menú al que volar)
  useEffect(() => void telonAbrir('[data-telon-sin-logo]'), []);

  useEffect(() => {
    api<RespuestaCarnets>(`/api/pacientes/carnet?ids=${encodeURIComponent(ids)}`)
      .then((r) => (r.pacientes.length ? setD(r) : setError('Paciente no encontrado.')))
      .catch(() => setError('No se pudo cargar el carnet.'));
  }, [ids]);

  useEffect(() => {
    if (!d) return;
    document.title = tituloPestana(d.pacientes.length === 1 ? 'Carnet del paciente' : `Carnets · ${d.pacientes.length} pacientes`); // sin nombres en la pestaña
    if (auto) {
      const t = window.setTimeout(() => window.print(), 600);
      return () => window.clearTimeout(t);
    }
  }, [d, auto]);

  if (error) return <main className={HOJA}><p className={NOTA}><Icono n="circle-alert" /> {error}</p></main>;
  if (!d) return <main className={HOJA}><p className={NOTA}>Preparando el carnet…</p></main>;
  const hoy = new Intl.DateTimeFormat('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());
  return (
    <main className={HOJA}>
      <header className="sticky top-0 z-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-border bg-card/80 px-4 py-3 backdrop-blur-md sm:px-8 print:hidden">
        <div className="grid min-w-0 gap-0.5">
          <b className="text-base">{d.pacientes.length === 1 ? 'Carnet del paciente' : `${d.pacientes.length} carnets`}</b>
          <span className="text-xs text-muted-foreground">Tamaño tarjeta (85,6 × 54 mm): imprime en cartulina o en una impresora de carnets. El QR abre la ficha del paciente.</span>
        </div>
        <div className="flex gap-2">
          <Boton variante="primary" icono="printer" onClick={() => window.print()}>Imprimir</Boton>
          <Boton icono="x" onClick={cerrarHoja}>Cerrar</Boton>
        </div>
      </header>
      <div className="grid justify-items-center gap-8 px-4 py-8 print:block print:p-0">{d.pacientes.map((p) => <Carnet key={p.id} p={p} c={d.centro} hoy={hoy} />)}</div>
    </main>
  );
}
