import { useEffect, useState } from 'react';
import type { IdiomaInfoCert } from '@ecovita/shared';
import { Autocompletar, Bandera, Boton, CODIGOS_BANDERA, Icono, Interruptor, Modal, confirmar, nombrePais, toast } from '@/kit';
import { enviar } from '../api';
import { baseParaTraducir } from '../pdf/otros';
import { TextosIdioma } from './TextosIdioma';
import '../modal/modal.css';

/**
 * Agregar un idioma a los certificados (pedido de Carlos: «que me sea fácil hacerlo»): se elige de la lista (o se escribe
 * otro) y con un clic queda listo: el servidor traduce con Google TODO lo del PDF y las 6 plantillas. En modo edición se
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
  useEffect(() => {
    if (!abierto) return;
    const e = editar ? { codigo: editar.codigo, nombre: editar.nombre, nombre_es: editar.nombre_es, bandera: editar.bandera } : VACIO;
    setF(e); setTextos(editar?.textos ?? null); setPaisTxt(e.bandera ? nombrePais(e.bandera) : ''); setTraducir(true);
  }, [abierto, editar]);
  const poner = (c: Partial<F>) => setF((x) => ({ ...x, ...c }));
  const elegir = ([codigo, nombre, nombre_es, bandera]: (typeof SUGERIDOS)[number]) => { setF({ codigo, nombre, nombre_es, bandera }); setPaisTxt(nombrePais(bandera)); };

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
    if (!(await confirmar({ icon: 'warning', title: `¿Quitar ${editar.nombre_es}?`, confirmButtonText: 'Quitar', confirmButtonColor: '#dc2626',
      html: `Ya no aparecerá al emitir ni en Plantillas.${n ? `<br><small>Los <b>${n}</b> certificado(s) ya emitidos en este idioma siguen saliendo igual.</small>` : ''}` })).isConfirmed) return;
    try { const r = await enviar<{ msg: string }>('idioma_borrar', { codigo: editar.codigo }); toast('ok', r.msg); onListo('es'); onCerrar(); }
    catch (e) { toast('error', (e as Error).message); }
  };

  const libres = SUGERIDOS.filter(([c]) => !existentes.includes(c));
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo={editar ? `Idioma: ${editar.nombre_es}` : 'Agregar un idioma'} icono="languages" acento="#0284c7" tamano={editar ? 'xl' : 'lg'}
      pie={<>{editar && <Boton variante="ghost" icono="trash-2" onClick={() => void quitar()}>Quitar idioma</Boton>}<span className="cxi__sep" />
        <Boton onClick={onCerrar}>Cancelar</Boton>
        <Boton variante="primary" icono={editar ? 'save' : 'sparkles'} ocupado={ocupado} onClick={() => void guardar()}>{editar ? 'Guardar' : traducir ? 'Crear y traducir' : 'Crear'}</Boton></>}>
      <div className="cxi">
        {!editar && <section>
          <h3 className="cxi__t"><Icono n="mouse-pointer-click" /> 1 · Elige el idioma</h3>
          <div className="cxi__sug">{libres.map((x) => <button type="button" key={x[0]} className={`cxi__op${f.codigo === x[0] ? ' is-on' : ''}`} onClick={() => elegir(x)}>
            <Bandera pais={x[3]} tamano="lg" /><b>{x[1]}</b><small>{x[2]}</small></button>)}</div>
        </section>}
        <section>
          <h3 className="cxi__t"><Icono n="pencil" /> {editar ? 'Nombre y bandera' : '2 · O escribe otro'}</h3>
          <div className="cxi__campos">
            <div className="sw3-fgroup"><label htmlFor="cxi-cod" title="Código ISO del idioma: fr, pt, it…">Código</label>
              <input id="cxi-cod" className="ck-input" value={f.codigo} disabled={!!editar} maxLength={5} placeholder="fr" onChange={(e) => poner({ codigo: e.target.value.toLowerCase().replace(/[^a-z-]/g, '') })} /></div>
            <div className="sw3-fgroup"><label htmlFor="cxi-nom">Nombre en ese idioma</label>
              <input id="cxi-nom" className="ck-input" value={f.nombre} maxLength={40} placeholder="Français" onChange={(e) => poner({ nombre: e.target.value })} /></div>
            <div className="sw3-fgroup"><label htmlFor="cxi-nes">Nombre en español</label>
              <input id="cxi-nes" className="ck-input" value={f.nombre_es} maxLength={40} placeholder="Francés" onChange={(e) => poner({ nombre_es: e.target.value })} /></div>
            <div className="sw3-fgroup"><label htmlFor="cxi-pais">Bandera</label>
              <div className="sw3-buscar">{f.bandera ? <Bandera pais={f.bandera} /> : <Icono n="flag" />}
                <Autocompletar<{ c: string; n: string }> id="cxi-pais" texto={paisTxt} onTexto={setPaisTxt} buscar={buscarPais} minimo={1} espera={60} placeholder="País de la bandera"
                  pintar={(x) => <span className="sw3-pais"><Bandera pais={x.c} /> {x.n}</span>} elegir={(x) => { poner({ bandera: x.c }); setPaisTxt(x.n); }} /></div></div>
          </div>
        </section>
        {!editar && <Interruptor checked={traducir} onChange={(e) => setTraducir(e.target.checked)}
          etiqueta={<span className="sw3-opt"><b>Traducir todo con Google</b><small>Las 6 plantillas y todos los textos del PDF (encabezado, pie, etiquetas, nacionalidades y especialidades). Luego puedes corregir cualquiera.</small></span>} />}
        {editar && textos && <TextosIdioma textos={textos} onCambiar={setTextos} />}
      </div>
    </Modal>
  );
}
