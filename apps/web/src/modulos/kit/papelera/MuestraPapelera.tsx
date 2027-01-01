import { useMemo, useState } from 'react';
import { Apilado, BarraLista, Boton, BotonIcono, Buscador, CabeceraPagina, Celda, CeldaAcciones, CeldaPrincipal, Codigo, ConteoElegidos, Fila,
  Lista, Marca, PestanasGoo, Seleccion, Tabla, Vacio, abrirMenu, confirmar, toast } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { Insignia } from '@/components/ecognia/Insignias';
import { FILAS_PAPELERA, PESTANAS_PAPELERA, USUARIOS_PAPELERA, type FilaPapelera } from './datos';
import { PanelVerPapelera } from './PanelVer';
import { plazo, TONO_PLAZO } from './plazo';

const TODOS = '_todos';

/**
 * Boceto de la Papelera general (pap-0, docs/plan-papelera.md §3) para que Carlos lo apruebe antes de construirla:
 * encabezado → pestañas (una por módulo, vacías con 0, P5) → filtros → lista con lote → panel Ver. Datos ficticios y
 * acciones de mentira (solo avisos). Lo protegido por ley (P2) no ofrece «Borrar para siempre»: se archiva al vencer.
 */
export default function MuestraPapelera() {
  const [tab, setTab] = useState('todo');
  const [q, setQ] = useState('');
  const [por, setPor] = useState(TODOS);
  const [pronto, setPronto] = useState(false);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [ver, setVer] = useState<FilaPapelera | null>(null);

  const total = FILAS_PAPELERA.length, vencen = FILAS_PAPELERA.filter((f) => f.dias <= 7).length;
  const filas = useMemo(() => FILAS_PAPELERA.filter((f) => (tab === 'todo' || f.pestana === tab)
    && (por === TODOS || f.por === por) && (!pronto || f.dias <= 7)
    && (!q || `${f.titulo} ${f.codigo} ${f.paciente ?? ''}`.toLowerCase().includes(q.toLowerCase()))), [tab, por, pronto, q]);

  const elegidas = filas.filter((f) => sel.has(f.id));
  const todos = filas.length > 0 && elegidas.length === filas.length;
  const marcar = (id: number) => setSel((a) => { const n = new Set(a); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const seleccion = { todos, parcial: !todos && elegidas.length > 0,
    alternar: () => setSel(todos ? new Set() : new Set(filas.map((f) => f.id))) };

  const restaurar = async (lista: FilaPapelera[]) => {
    const choque = lista.find((f) => f.choque);
    if (choque) { setVer(choque); return; }
    const arrastra = lista.filter((f) => f.arrastra).map((f) => `${f.titulo}: vuelve con ${f.arrastra}`);
    const r = await confirmar({ title: lista.length === 1 ? `¿Restaurar «${lista[0]!.titulo}»?` : `¿Restaurar ${lista.length} elementos?`,
      text: arrastra.length ? arrastra.join(' · ') : 'Vuelve a su módulo tal como estaba.', icon: 'question', confirmButtonText: 'Restaurar' });
    if (!r.isConfirmed) return;
    setSel(new Set());
    toast('ok', lista.length === 1 ? 'Restaurado. Ya está otra vez en su módulo.' : `${lista.length} elementos restaurados.`);
  };

  const borrar = async (lista: FilaPapelera[]) => {
    const libres = lista.filter((f) => !f.protegido);
    if (!libres.length) { toast('info', 'Lo elegido es expediente clínico: no se borra para siempre, se archiva al vencer.'); return; }
    const frase = libres.length === 1 ? libres[0]!.titulo : 'BORRAR';
    const r = await confirmar({ title: libres.length === 1 ? '¿Borrar para siempre?' : `¿Borrar para siempre ${libres.length} elementos?`,
      text: `No se puede deshacer.${libres.length < lista.length ? ` ${lista.length - libres.length} de expediente clínico se quedan.` : ''} Escribe «${frase}» para confirmar.`,
      icon: 'warning', input: 'text', inputPlaceholder: frase, confirmButtonText: 'Borrar para siempre',
      inputValidator: (v: string) => (v.trim() === frase ? null : `Escribe «${frase}» tal cual.`) });
    if (!r.isConfirmed) return;
    setSel(new Set());
    toast('ok', 'Borrado para siempre. Quedó anotado en la bitácora.');
  };

  const lista = (
    <Lista etiqueta="Elementos en la papelera">
      <BarraLista>
        <Buscador valor={q} onCambiar={setQ} placeholder="Nombre, código o paciente…" etiqueta="Buscar en la papelera" />
        <Seleccion className="min-w-0 sm:w-52" aria-label="Quién lo borró" valor={por} onCambiar={setPor}
          opciones={[{ valor: TODOS, etiqueta: 'Cualquier usuario' }, ...USUARIOS_PAPELERA.map((u) => ({ valor: u, etiqueta: u }))]} />
        <Chip seleccionado={pronto} icono="hourglass" onClick={() => setPronto((v) => !v)}>Vence esta semana</Chip>
      </BarraLista>
      {elegidas.length > 0 && <div className="flex flex-wrap items-center gap-2 px-4" role="group" aria-label="Elementos elegidos">
        <ConteoElegidos n={elegidas.length} texto={elegidas.length === 1 ? 'elegido' : 'elegidos'} />
        <Boton variante="primary" tamano="sm" icono="rotate-ccw" onClick={() => void restaurar(elegidas)}>Restaurar</Boton>
        <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void borrar(elegidas)}>Borrar para siempre</Boton>
        <Boton variante="ghost" tamano="sm" onClick={() => setSel(new Set())}>Quitar selección</Boton>
      </div>}
      {!filas.length ? <Vacio icono={q || por !== TODOS || pronto ? 'search-x' : 'trash-2'}
          titulo={q || por !== TODOS || pronto ? 'Nada con ese filtro' : tab === 'todo' ? 'La papelera está vacía' : `La papelera de ${PESTANAS_PAPELERA.find((p) => p.valor === tab)?.etiqueta} está vacía`}
          detalle={q || por !== TODOS || pronto ? 'Cambia la búsqueda o quita los filtros.' : 'Lo que se borre en este módulo aparecerá aquí durante 30 días.'} />
        : <Tabla etiqueta="Papelera" cols="minmax(15rem, 2.2fr) minmax(11rem, 1.3fr) minmax(8rem, .8fr) 7.5rem" cabeceras={['Elemento', 'Borrado por', 'Se borra en']} seleccion={seleccion}>
          {filas.map((f) => {
            const p = plazo(f);
            return (
              <Fila key={f.id} marcada={sel.has(f.id)}>
                <Marca marcada={sel.has(f.id)} alternar={() => marcar(f.id)} etiqueta={`Elegir ${f.titulo}`} />
                <CeldaPrincipal nombre={f.titulo} onAbrir={() => setVer(f)}
                  detalle={<span className="flex flex-wrap items-center gap-1"><Codigo>{f.codigo}</Codigo>{f.paciente && <span>{f.paciente}</span>}
                    {tab === 'todo' && <Insignia>{PESTANAS_PAPELERA.find((x) => x.valor === f.pestana)?.corta ?? PESTANAS_PAPELERA.find((x) => x.valor === f.pestana)?.etiqueta}</Insignia>}
                    {f.protegido && <Insignia tono="info" icono="lock">Expediente</Insignia>}</span>} />
                <Celda etiqueta="Borrado por"><b className="font-semibold">{f.por}</b><small>{f.cuando}{f.motivo ? ` · ${f.motivo}` : ''}</small></Celda>
                <Celda etiqueta="Se borra en"><Insignia tono={TONO_PLAZO[p.tono]} icono={f.protegido ? 'archive' : 'hourglass'}>{p.texto}</Insignia></Celda>
                <CeldaAcciones>
                  <BotonIcono icono="eye" etiqueta={`Ver ${f.titulo}`} onClick={() => setVer(f)} />
                  <BotonIcono icono="rotate-ccw" etiqueta={`Restaurar ${f.titulo}`} onClick={() => void restaurar([f])} />
                  <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => abrirMenu(x.currentTarget, [
                    { ico: 'external-link', txt: 'Ir a su módulo', fn: () => toast('info', 'En la pantalla real abre el módulo.') },
                    '-',
                    f.protegido ? { ico: 'lock', txt: 'Protegido por ley: se archiva', fn: () => setVer(f) }
                      : { ico: 'trash-2', txt: 'Borrar para siempre', danger: true, fn: () => void borrar([f]) },
                  ])} />
                </CeldaAcciones>
              </Fila>);
          })}
        </Tabla>}
    </Lista>
  );

  return (
    <Apilado clase="mt-4">
      <CabeceraPagina icono="trash-2" titulo="Papelera" sub={`${total} elementos · ${vencen} vencen esta semana`}
        acciones={<Boton variante="danger-ghost" icono="trash-2" onClick={() => void borrar(FILAS_PAPELERA.filter((f) => f.dias <= 7))}>Vaciar vencidos</Boton>} />
      <PestanasGoo etiqueta="Módulos de la papelera" activa={tab} onCambiar={(v) => { setTab(v); setSel(new Set()); }}
        // P5: las pestañas vacías muestran su 0 (el kit oculta el 0 numérico; como texto se ve apagado).
        pestanas={[{ valor: 'todo', etiqueta: 'Todo', icono: 'layers', contador: total },
          ...PESTANAS_PAPELERA.map((p) => ({ valor: p.valor, etiqueta: p.etiqueta, corta: p.corta, icono: p.icono, contador: String(p.n) }))]} />
      {lista}
      <PanelVerPapelera fila={ver} onCerrar={() => setVer(null)} onRestaurar={(f) => { setVer(null); void restaurar([f]); }}
        onBorrar={(f) => { setVer(null); void borrar([f]); }} />
    </Apilado>
  );
}
