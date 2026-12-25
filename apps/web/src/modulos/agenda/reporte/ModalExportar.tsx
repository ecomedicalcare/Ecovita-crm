import { useEffect, useState } from 'react';
import type { OpcionesAgenda } from '@ecovita/shared';
import { Alternar, Boton, Modal, toast } from '@/kit';
import { Fecha } from '@/components/ecognia/CamposTiempo';
import { NotaCampo, SeccionPanel } from '@/components/ecognia/Bloques';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { api, ErrorApi } from '@/lib/api';
import type { FiltrosAgenda } from '../api';
import { COLUMNAS, csvCitas, pdfCitas, type ColExport, type DatosExport } from './pdfCitas';

/**
 * «Exportar o imprimir» (menú Exportar de agenda.php): rango de fechas (por defecto lo que se ve en el calendario) con los
 * filtros activos; PDF con orientación y columnas a elegir, Excel (CSV) y «Imprimir vista actual»
 * vertical u horizontal. La elección de columnas se recuerda en este navegador.
 */
interface Props {
  abierto: boolean;
  onCerrar: () => void;
  f: FiltrosAgenda;
  desde: string;
  hasta: string;
  vista: string;
  op: OpcionesAgenda | undefined;
}
const LLAVE = 'ag-export-cols';
const colsIniciales = (): ColExport[] => {
  try {
    const c = JSON.parse(localStorage.getItem(LLAVE) ?? 'null') as ColExport[] | null;
    if (c?.length) return c;
  } catch {
    /* nada */
  }
  return COLUMNAS.filter((c) => c[4]).map((c) => c[0]);
};
const ESTADOS: Record<string, string> = {
  pendiente: 'Pendientes',
  confirmada: 'Confirmadas',
  completada: 'Completadas',
  cancelada: 'Canceladas',
  no_show: 'No se presentaron',
};

export function ModalExportar({ abierto, onCerrar, f, desde, hasta, vista, op }: Props) {
  const [d, setD] = useState(desde);
  const [h, setH] = useState(hasta);
  const [cols, setCols] = useState<ColExport[]>(colsIniciales);
  const [horiz, setHoriz] = useState(true);
  const [ocupado, setOcupado] = useState<'' | 'pdf' | 'csv'>('');
  useEffect(() => {
    if (abierto) {
      setD(desde);
      setH(hasta);
    }
  }, [abierto, desde, hasta]);
  const poner = (c: ColExport) =>
    setCols((x) => {
      const n = x.includes(c) ? x.filter((y) => y !== c) : [...x, c];
      try {
        localStorage.setItem(LLAVE, JSON.stringify(n));
      } catch {
        /* nada */
      }
      return n;
    });
  const filtros = [
    f.estado && `Estado: ${ESTADOS[f.estado] ?? f.estado}`,
    f.buscar && `Buscar: ${f.buscar}`,
    f.medico && `Médico: ${op?.medicos.find((m) => m.id === f.medico)?.nombre ?? f.medico}`,
    f.origen && `Origen: ${f.origen === 'web' ? 'Web' : 'Personal'}`,
    `Desde: ${d}`,
    `Hasta: ${h}`,
  ].filter(Boolean) as string[];
  const traer = () =>
    api<DatosExport>(
      `/api/agenda/exportar?${new URLSearchParams({ desde: d, hasta: h, estado: f.estado, buscar: f.buscar, medico: String(f.medico || ''), origen: f.origen })}`,
      { cache: 'no-store' },
    );
  const exportar = async (tipo: 'pdf' | 'csv') => {
    if (!cols.length) return toast('warn', 'Selecciona al menos una columna.');
    if (!d || !h || h < d) return; // el error ya se ve bajo «Hasta» (FRM-012)
    setOcupado(tipo);
    try {
      const datos = await traer();
      if (tipo === 'pdf')
        await pdfCitas(
          datos,
          COLUMNAS.map((c) => c[0]).filter((c) => cols.includes(c)),
          horiz,
          filtros,
        );
      else
        csvCitas(
          datos,
          COLUMNAS.map((c) => c[0]).filter((c) => cols.includes(c)),
        );
      toast(
        'ok',
        `${tipo === 'pdf' ? 'PDF' : 'CSV'} generado: ${datos.citas.length} cita${datos.citas.length === 1 ? '' : 's'}.`,
      );
    } catch (e) {
      toast('error', e instanceof ErrorApi ? e.message : 'No se pudo exportar.');
    } finally {
      setOcupado('');
    }
  };
  const imprimirVista = (o: 'portrait' | 'landscape') => {
    onCerrar();
    const st = document.createElement('style');
    st.id = 'agPrintOrientation';
    st.textContent = `@page { size: A4 ${o}; margin: 12mm; }`;
    document.head.appendChild(st);
    document.documentElement.classList.add('ag-imprimiendo');
    const limpiar = () => {
      st.remove();
      document.documentElement.classList.remove('ag-imprimiendo');
      removeEventListener('afterprint', limpiar);
    };
    addEventListener('afterprint', limpiar);
    setTimeout(() => window.print(), 350);
  };
  return (
    <Modal
      abierto={abierto}
      onCerrar={onCerrar}
      titulo="Exportar o imprimir"
      subtitulo="Las citas del rango con los filtros activos del calendario"
      icono="download"
      tamano="lg"
    >
      <div className="flex min-w-0 flex-col gap-5">
        <SeccionPanel titulo="Rango de fechas" icono="calendar-range">
          <div className="grid grid-cols-2 gap-3 max-xs:grid-cols-1">
            <Fecha etiqueta="Desde" valor={d} onCambiar={setD} />
            <Fecha etiqueta="Hasta" min={d} valor={h} onCambiar={setH} error={!d || !h ? 'Elige las dos fechas.' : h < d ? '«Hasta» no puede ser antes de «Desde».' : null} />
          </div>
          <NotaCampo>
            {filtros.length > 2
              ? `Filtros activos: ${filtros.slice(0, -2).join(' · ')}`
              : 'Sin filtros: salen todas las citas del rango.'}
          </NotaCampo>
        </SeccionPanel>
        <SeccionPanel titulo="Columnas a incluir" icono="table">
          <GrupoOpciones etiqueta="Columnas a incluir" multiple columnas={4}>
            {COLUMNAS.map(([k, l]) => (
              <Opcion key={k} multiple seleccionado={cols.includes(k)} onClick={() => poner(k)}>
                {l}
              </Opcion>
            ))}
          </GrupoOpciones>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Alternar
              etiqueta="Orientación del PDF"
              valor={horiz ? 'h' : 'v'}
              onCambiar={(v) => setHoriz(v === 'h')}
              opciones={[
                { valor: 'h', etiqueta: 'Horizontal' },
                { valor: 'v', etiqueta: 'Vertical' },
              ]}
            />
            <span className="flex flex-wrap gap-2">
              <Boton
                variante="primary"
                icono="file-text"
                ocupado={ocupado === 'pdf'}
                onClick={() => void exportar('pdf')}
              >
                Exportar a PDF
              </Boton>
              <Boton variante="soft" icono="sheet" ocupado={ocupado === 'csv'} onClick={() => void exportar('csv')}>
                Excel (CSV)
              </Boton>
            </span>
          </div>
        </SeccionPanel>
        <SeccionPanel titulo={`Imprimir vista actual (${vista})`} icono="printer">
          <div className="flex flex-wrap gap-2">
            <Boton variante="ghost" icono="file-text" onClick={() => imprimirVista('portrait')}>
              Vertical
            </Boton>
            <Boton variante="ghost" icono="file-text" className="is-h" onClick={() => imprimirVista('landscape')}>
              Horizontal
            </Boton>
          </div>
          <NotaCampo>Imprime la vista Día, Semana, Mes, Año, Lista o Sala que tengas abierta ahora mismo.</NotaCampo>
        </SeccionPanel>
      </div>
    </Modal>
  );
}
