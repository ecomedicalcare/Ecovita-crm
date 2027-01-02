import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  HORA_OCUPADA_PAPELERA, NOMBRES_PESTANA_PAPELERA, PALABRA_BORRAR, TOPE_VACIAR_PAPELERA, coincideTexto, nombreFilaPapelera, pestanasVisiblesPapelera, textoParaBorrar, tipoPapelera,
  type FilaPapeleraGeneral, type PestanaPapelera, type RespuestaBorrarPapelera, type RespuestaRestaurarPapelera,
} from '@ecovita/shared';
import { confirmar, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { ErrorApi } from '@/lib/api';
import { leerConsulta, useConsulta } from '@/lib/consulta';
import * as api from './api';

export type Elemento = Pick<FilaPapeleraGeneral, 'tipo' | 'id' | 'titulo'> & Partial<Pick<FilaPapeleraGeneral, 'paciente' | 'subtitulo'>>;
export type NoVolvieron = RespuestaRestaurarPapelera['fallidos'];
export const claveFila = (f: Pick<FilaPapeleraGeneral, 'tipo' | 'id'>) => `${f.tipo}:${f.id}`;

/** De quién es y de cuándo: «Sonografía» sola no basta para saber cuál es. */
const quien = (x: Elemento) => nombreFilaPapelera({ titulo: '', paciente: x.paciente === x.titulo ? null : x.paciente ?? null, subtitulo: x.subtitulo ?? null });
/** Lo que no volvió o no se borró, con su motivo (ModalFallidos). */
export interface Fallidos { de: 'restaurar' | 'borrar'; lista: NoVolvieron }
const NINGUNO: Fallidos = { de: 'restaurar', lista: [] };

/** Lo que la Papelera guarda en la dirección (?tab ?q ?por ?vence ?p), lo elegido, y restaurar o borrar uno o varios. */
export function usePapelera() {
  const { usuario } = useAuth(), visibles = pestanasVisiblesPapelera(usuario?.permisos ?? [], usuario?.rol);
  const [sp, setSp] = useSearchParams(), pedida = sp.get('tab') as PestanaPapelera | null;
  const filtros: api.FiltrosPantalla = {
    pestana: pedida && visibles.includes(pedida) ? pedida : 'todo', q: (sp.get('q') ?? '').slice(0, 100),
    por: /^[1-9]\d{0,8}$/.test(sp.get('por') ?? '') ? sp.get('por')! : '', pronto: sp.get('vence') === '1', pagina: Math.max(1, Math.trunc(Number(sp.get('p'))) || 1),
  };
  const [q, setQ] = useState(filtros.q);
  const [sel, setSel] = useState<ReadonlySet<string>>(new Set());
  const [ver, setVer] = useState<FilaPapeleraGeneral | null>(null);
  const [fallidos, setFallidos] = useState<Fallidos>(NINGUNO);
  const [ocupado, setOcupado] = useState(false), enCurso = useRef(false);

  const resumen = useConsulta(api.CLAVE_RESUMEN, api.resumen), k = api.claveLista(filtros);
  // Al filtrar o paginar se siguen viendo las filas de antes; al cambiar de pestaña no: serían las de otro módulo
  const mostrada = useRef(filtros.pestana);
  if (leerConsulta(k) !== undefined) mostrada.current = filtros.pestana;
  const lista = useConsulta(k, () => api.lista(k), { mantener: mostrada.current === filtros.pestana });

  // La pestaña y la página quedan en el historial (Atrás vuelve a la vista anterior); los filtros, no
  // Se parte de la dirección de ahora, no de la del último dibujo: buscar justo después de cambiar de pestaña la devolvía a «Todo»
  const poner = (c: Partial<Record<'tab' | 'q' | 'por' | 'vence' | 'p', string | null>>, empujar = false) =>
    setSp(() => { const n = new URLSearchParams(window.location.search); for (const [x, v] of Object.entries(c)) { if (v) n.set(x, v); else n.delete(x); } return n; }, { replace: !empujar });
  useEffect(() => {
    if (q.trim() === filtros.q) return;
    const t = window.setTimeout(() => poner({ q: q.trim(), p: null }), 300);
    return () => window.clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  // «Atrás» también devuelve lo que decía el buscador
  useEffect(() => { setQ((v) => (v.trim() === filtros.q ? v : filtros.q)); }, [filtros.q]);
  useEffect(() => { setSel(new Set()); }, [k]);
  // Se restauró todo lo de la última página: se vuelve a la primera
  const sobra = filtros.pagina > 1 && !lista.actualizando && lista.datos?.filas.length === 0;
  useEffect(() => { if (sobra) poner({ p: null }); }, [sobra]); // eslint-disable-line react-hooks/exhaustive-deps

  const filas = lista.datos?.filas ?? [], elegibles = filas.filter((f) => f.puede_restaurar);
  const elegidas = elegibles.filter((f) => sel.has(claveFila(f)));

  /** Un solo envío a la vez; `tras` recibe lo que contestó la API. */
  async function enviar<T extends { msg: string; fallidos: unknown[] }>(pedir: () => Promise<T>, tras: (r: T) => void, falla: (e: unknown) => void) {
    if (enCurso.current) return;
    enCurso.current = true;
    setOcupado(true);
    try {
      const r = await pedir();
      setVer(null);
      setSel(new Set());
      tras(r);
      toast(r.fallidos.length ? 'warn' : 'ok', r.msg);
    } catch (e) { falla(e); } finally {
      enCurso.current = false;
      setOcupado(false);
    }
  }
  const avisar = (e: unknown) => toast('error', (e as Error).message);

  const volver = (l: Elemento[], sobrecupo: boolean) => enviar(() => api.restaurar(l, sobrecupo), (r) => {
    // Los demás motivos siguen a la vista si solo se reenviaron algunos
    const enviados = new Set(l.map(claveFila));
    setFallidos((a) => ({ de: 'restaurar', lista: [...a.lista.filter((f) => !enviados.has(claveFila(f))), ...r.fallidos] }));
  }, (e) => {
    const fila = l.length === 1 ? filas.find((f) => claveFila(f) === claveFila(l[0]!)) : undefined;
    // El panel explica el choque y qué hacer; lo demás se dice en el aviso
    if (e instanceof ErrorApi && (e.codigo === 'choque' || e.codigo === HORA_OCUPADA_PAPELERA) && fila) { setFallidos(NINGUNO); setVer(fila); } else avisar(e);
  });

  async function restaurar(l: Elemento[], sobrecupo = false) {
    if (!l.length || enCurso.current) return;
    const uno = l.length === 1 ? l[0]! : null;
    const r = await confirmar({
      title: uno ? `¿Restaurar «${uno.titulo}»?` : `¿Restaurar ${l.length} elementos?`,
      text: (uno && quien(uno) ? `${quien(uno)}. ` : '') + (sobrecupo ? 'Vuelve a la Agenda como sobrecupo: quedarán dos citas a la misma hora.'
        : uno ? `${tipoPapelera(uno.tipo)?.nombre ?? 'Elemento'}: vuelve a su módulo como estaba, con lo que se borró junto.`
          : 'Cada uno vuelve a su módulo como estaba. Si alguno no puede volver, te diremos por qué.'),
      icon: 'question', confirmButtonText: sobrecupo ? 'Restaurar como sobrecupo' : 'Restaurar',
    });
    if (r.isConfirmed) await volver(l, sobrecupo);
  }

  /** Pide escribir el nombre (o «BORRAR») y lo borra para siempre. `pedir` llama a la API con lo que se escribió. */
  async function definitivo(title: string, text: string, pide: string, pedir: (escrito: string) => Promise<RespuestaBorrarPapelera>) {
    if (enCurso.current) return;
    const c = await confirmar({
      title, text, icon: 'warning', confirmButtonText: 'Borrar para siempre', confirmButtonColor: '#dc2626',
      input: 'text', inputLabel: `Para confirmar, escribe: ${pide}`, inputAttributes: { maxlength: '200', autocomplete: 'off' },
      inputValidator: (v) => (coincideTexto(v, pide) ? null : 'No coincide con lo que se pide.'),
    });
    if (c.isConfirmed) await enviar(() => pedir(String(c.value ?? '')), (r) => setFallidos({ de: 'borrar', lista: r.fallidos.map((f) => ({ ...f, sobrecupo: false })) }), avisar);
  }
  async function borrar(l: FilaPapeleraGeneral[]) {
    const van = l.filter((f) => f.puede_borrar), quedan = l.length - van.length, uno = van.length === 1 ? van[0]! : null;
    if (!van.length) return;
    await definitivo(uno ? `¿Borrar «${uno.titulo}» para siempre?` : `¿Borrar ${van.length} elementos para siempre?`,
      `${uno && quien(uno) ? `${quien(uno)}. ` : ''}Se ${uno ? 'borra' : 'borran'} con todo lo suyo y sus archivos. No se puede deshacer.${quedan ? ` ${quedan === 1 ? '1 elegido está protegido y se queda' : `${quedan} elegidos están protegidos y se quedan`}.` : ''}`,
      textoParaBorrar(van.map((f) => f.titulo)), (escrito) => api.borrar(van, escrito));
  }
  const vencidos = (filtros.pestana === 'todo' ? resumen.datos?.vencidos : resumen.datos?.pestanas.find((x) => x.clave === filtros.pestana)?.vencidos) ?? 0;
  const vaciar = () => definitivo(vencidos === 1 ? '¿Borrar 1 elemento vencido?' : `¿Borrar ${vencidos} elementos vencidos?`,
    `Ya pasaron su plazo${filtros.pestana === 'todo' ? ', en todas las pestañas' : ` en ${NOMBRES_PESTANA_PAPELERA[filtros.pestana]}`}. Lo protegido y lo que algo todavía usa se queda. ${vencidos > TOPE_VACIAR_PAPELERA ? `Se borran hasta ${TOPE_VACIAR_PAPELERA} cada vez. ` : ''}No se puede deshacer.`,
    PALABRA_BORRAR, (escrito) => api.vaciar(filtros.pestana, escrito));

  return {
    filtros, visibles, q, setQ, poner, resumen, lista, filas, elegibles, elegidas, sel, setSel, ver, setVer, fallidos, ocupado, restaurar, borrar, vaciar, vencidos, cerrarFallidos: () => setFallidos((a) => ({ ...a, lista: [] })),
    filtrando: !!filtros.q || !!filtros.por || filtros.pronto,
  };
}
export type EstadoPapelera = ReturnType<typeof usePapelera>;
