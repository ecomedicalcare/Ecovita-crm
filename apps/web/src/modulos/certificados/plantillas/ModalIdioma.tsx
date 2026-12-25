import { useEffect, useState } from 'react';
import type { IdiomaInfoCert } from '@ecovita/shared';
import { Bandera, Boton, Campo, CampoBuscar, CODIGOS_BANDERA, Interruptor, Modal, confirmar, nombrePais, toast } from '@/kit';
import { SeccionPanel } from '@/components/ecognia/Bloques';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { enviar } from '../api';
import { baseParaTraducir } from '../pdf/otros';
import { ConDetalle } from '../modal/piezas';
import { TextosIdioma } from './TextosIdioma';

/**
 * Agregar un idioma a los certificados (pedido de Carlos: «que me sea fácil hacerlo»): se elige de la lista (o se escribe
 * otro) y con un clic queda listo: el servidor traduce con Google TODO lo del PDF y todas las plantillas. En modo edición se
 * cambian el nombre, la bandera y cualquier texto del PDF, o se quita de la lista.
 */
const SUGERIDOS: [string, string, string, string][] = [
  ['fr', 'Français', 'Francés', 'FR'], ['pt', 'Português', 'Portugués', 'BR'], ['it', 'Italiano', 'Italiano', 'IT'], ['de', 'Deutsch', 'Alemán', 'DE'],
  ['ht', 'Kreyòl ayisyen', 'Criollo haitiano', 'HT'], ['nl', 'Nederlands', 'Neerlandés', 'NL'], ['zh', '中文', 'Chino', 'CN'], ['ja', '日本語', 'Japonés', 'JP'],
  ['ko', '한국어', 'Coreano', 'KR'], ['ru', 'Русский', 'Ruso', 'RU'],
];
interface F { codigo: string; nombre: string; nombre_es: string; bandera: string }
const VACIO: F = { codigo: '', nombre: '', nombre_es: '', bandera: '' };
const buscarPais = async (q: string) => { const n = q.toLowerCase(); return CODIGOS_BANDERA.map((c) => ({ c, n: nombrePais(c) })).filter((x) => x.n !== x.c && x.n.toLowerCase().includes(n)).slice(0, 8); };

export function ModalIdioma({ abierto, editar, existentes, onCerrar, onListo }:
  { abierto: boolean; editar: IdiomaInfoCert | null; existentes: string[]; onCerrar: () => void; onListo: (codigo: string) => void }) {
  const [f, setF] = useState<F>(VACIO);
  const [textos, setTextos] = useState(editar?.textos ?? null);
  const [traducir, setTraducir] = useState(true);
  const [paisTxt, setPaisTxt] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [sucio, setSucio] = useState(false);
  useEffect(() => {
    if (!abierto) return;
    const e = editar ? { codigo: editar.codigo, nombre: editar.nombre, nombre_es: editar.nombre_es, bandera: editar.bandera } : VACIO;
    setF(e); setTextos(editar?.textos ?? null); setPaisTxt(e.bandera ? nombrePais(e.bandera) : ''); setTraducir(true); setSucio(false);
  }, [abierto, editar]);
  const poner = (c: Partial<F>) => { setSucio(true); setF((x) => ({ ...x, ...c })); };
  const elegir = ([codigo, nombre, nombre_es, bandera]: (typeof SUGERIDOS)[number]) => { setSucio(true); setF({ codigo, nombre, nombre_es, bandera }); setPaisTxt(nombrePais(bandera)); };

  const guardar = async () => {
    if (!f.codigo || !f.nombre.trim() || !f.nombre_es.trim()) return toast('warn', 'Elige un idioma de la lista o completa código y nombres.');
    setOcupado(true);
    try {
      if (editar) { await enviar('idioma_guardar', { ...f, textos }); toast('ok', 'Idioma guardado'); }
      else {
        const r = await enviar<{ msg: string; aviso: string }>('idioma_crear', { ...f, traducir, base: baseParaTraducir() });
        toast(r.aviso ? 'warn' : 'ok', r.aviso ? `${r.msg} ${r.aviso}` : r.msg);
      }
      onListo(f.codigo); onCerrar();
    } catch (e) { toast('error', (e as Error).message || 'No se pudo guardar'); } finally { setOcupado(false); }
  };
  const quitar = async () => {
    if (!editar) return;
    const n = editar.certificados ?? 0;
    if (!(await confirmar({ icon: 'warning', title: `¿Quitar ${editar.nombre_es}?`, confirmButtonText: 'Quitar', confirmButtonColor: 'danger',
      html: `Ya no aparecerá al emitir ni en Plantillas.${n ? `<br><small>Los <b>${n}</b> certificado(s) ya emitidos en este idioma siguen saliendo igual.</small>` : ''}` })).isConfirmed) return;
    try { const r = await enviar<{ msg: string }>('idioma_borrar', { codigo: editar.codigo }); toast('ok', r.msg); onListo('es'); onCerrar(); }
    catch (e) { toast('error', (e as Error).message); }
  };

  const antesDeCerrar = async () => !sucio || (await confirmar({ title: '¿Cerrar sin guardar?', text: 'Se perderá lo que cambiaste en este idioma.', confirmButtonText: 'Cerrar sin guardar', cancelButtonText: 'Seguir editando', confirmButtonColor: 'danger' })).isConfirmed;
  const libres = SUGERIDOS.filter(([c]) => !existentes.includes(c));
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} antesDeCerrar={antesDeCerrar} titulo={editar ? `Idioma: ${editar.nombre_es}` : 'Agregar un idioma'} icono="languages" tamano={editar ? 'xl' : 'lg'}
      pie={<>{editar && <Boton variante="ghost" icono="trash-2" onClick={() => void quitar()}>Quitar idioma</Boton>}<span className="flex-1" />
        <Boton onClick={() => void antesDeCerrar().then((si) => si && onCerrar())}>Cancelar</Boton>
        <Boton variante="primary" icono={editar ? 'save' : 'sparkles'} ocupado={ocupado} onClick={() => void guardar()}>{editar ? 'Guardar' : traducir ? 'Crear y traducir' : 'Crear'}</Boton></>}>
      <div className="grid min-w-0 grid-cols-1 gap-6">
        {!editar && <SeccionPanel titulo="1 · Elige el idioma" icono="mouse-pointer-click">
          <GrupoOpciones etiqueta="Idioma" columnas={3}>
            {libres.map((x) => <Opcion key={x[0]} seleccionado={f.codigo === x[0]} detalle={x[2]} onClick={() => elegir(x)}><span className="flex items-center gap-2"><Bandera pais={x[3]} /> {x[1]}</span></Opcion>)}
          </GrupoOpciones>
        </SeccionPanel>}
        <SeccionPanel titulo={editar ? 'Nombre y bandera' : '2 · O escribe otro'} icono="pencil">
          <div className="grid grid-cols-2 items-start gap-4 md:grid-cols-4">
            <Campo etiqueta="Código" title="Código ISO del idioma: fr, pt, it…" value={f.codigo} disabled={!!editar} maxLength={5} placeholder="fr" onChange={(e) => poner({ codigo: e.target.value.toLowerCase().replace(/[^a-z-]/g, '') })} />
            <Campo etiqueta="Nombre en ese idioma" value={f.nombre} maxLength={40} placeholder="Français" onChange={(e) => poner({ nombre: e.target.value })} />
            <Campo etiqueta="Nombre en español" value={f.nombre_es} maxLength={40} placeholder="Francés" onChange={(e) => poner({ nombre_es: e.target.value })} />
            <CampoBuscar<{ c: string; n: string }> etiqueta="Bandera" icono={f.bandera ? <Bandera pais={f.bandera} tamano="sm" /> : 'flag'} texto={paisTxt} onTexto={setPaisTxt} buscar={buscarPais} minimo={1} espera={60} placeholder="País de la bandera"
              pintar={(x) => <span className="flex items-center gap-2"><Bandera pais={x.c} /> {x.n}</span>} elegir={(x) => { poner({ bandera: x.c }); setPaisTxt(x.n); }} />
          </div>
        </SeccionPanel>
        {!editar && <Interruptor checked={traducir} onChange={(e) => setTraducir(e.target.checked)}
          etiqueta={<ConDetalle titulo="Traducir todo con Google">Todas las plantillas y todos los textos del PDF (encabezado, pie, etiquetas, nacionalidades y especialidades). Luego puedes corregir cualquiera.</ConDetalle>} />}
        {editar && textos && <TextosIdioma textos={textos} onCambiar={(t) => { setSucio(true); setTextos(t); }} />}
      </div>
    </Modal>
  );
}
