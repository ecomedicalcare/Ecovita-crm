import { useState } from 'react';
import { Boton, Icono, confirmar, fecha, nf, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { useConsulta } from '@/lib/consulta';
import { claveRecibidas, descartarRecibida, filasRecibida, recibidas } from './api-portal';
import { ModalNomina, type Recibida } from './ModalNomina';

/**
 * Nóminas que la empresa subió desde su portal (empresas-7, decisión de Carlos del 9-dic-2026): quedan por revisar hasta
 * que la clínica las abre con la vista previa de siempre (nuevos, cambios, bajas) y las aplica, o las descarta. Nada
 * cambia en Pacientes sin ese paso. Solo se muestra si hay alguna por revisar.
 */
export function NominasRecibidas({ id, nombre }: { id: number; nombre: string }) {
  const { datos } = useConsulta(claveRecibidas(id), () => recibidas(id));
  const [abierta, setAbierta] = useState<Recibida | null>(null), [ocupado, setOcupado] = useState(0);
  const pendientes = (datos ?? []).filter((n) => n.estado === 'recibida');
  if (!pendientes.length) return null;
  const revisar = async (n: number) => {
    setOcupado(n);
    try { setAbierta(await filasRecibida(id, n)); } catch (x) { toast('error', (x as Error).message); } finally { setOcupado(0); }
  };
  const descartar = async (n: number) => {
    if (!(await confirmar({ title: '¿Descartar esta nómina?', text: 'No se aplica ningún cambio. La empresa la verá como descartada en su portal.', icon: 'warning', confirmButtonText: 'Descartar' })).isConfirmed) return;
    try { await descartarRecibida(id, n); toast('ok', 'Nómina descartada.'); } catch (x) { toast('error', (x as Error).message); }
  };
  return (
    <>
      <Aviso tono="aviso" titulo={pendientes.length === 1 ? 'La empresa envió una nómina por el portal' : `La empresa envió ${pendientes.length} nóminas por el portal`}>
        <ul className="m-0 grid list-none gap-2 p-0">
          {pendientes.map((n) => (
            <li key={n.id} className="flex flex-wrap items-center gap-2">
              <Icono n="file-spreadsheet" />
              <span className="min-w-0 flex-1 basis-48 wrap-anywhere"><b>{n.archivo || 'Nómina'}</b> · {nf(n.total)} {n.total === 1 ? 'empleado' : 'empleados'} · {fecha(n.fecha)}{n.por ? ` · ${n.por}` : ''}</span>
              <Boton icono="trash-2" onClick={() => void descartar(n.id)}>Descartar</Boton>
              <Boton variante="primary" icono="list-checks" ocupado={ocupado === n.id} onClick={() => void revisar(n.id)}>Revisar y aplicar</Boton>
            </li>))}
        </ul>
      </Aviso>
      <ModalNomina empresa={id} nombre={nombre} abierto={!!abierta} recibida={abierta} onCerrar={() => setAbierta(null)} />
    </>
  );
}
