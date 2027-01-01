import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { HORA_OCUPADA_PAPELERA, nombreFilaPapelera, pestanasVisiblesPapelera, tipoPapelera, type FilaPapeleraGeneral, type PestanaPapelera, type RespuestaRestaurarPapelera } from '@ecovita/shared';
import { confirmar, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { ErrorApi } from '@/lib/api';
import { leerConsulta, useConsulta } from '@/lib/consulta';
import * as api from './api';

export type Elemento = Pick<FilaPapeleraGeneral, 'tipo' | 'id' | 'titulo'> & Partial<Pick<FilaPapeleraGeneral, 'paciente' | 'subtitulo'>>;
export type NoVolvieron = RespuestaRestaurarPapelera['fallidos'];
export const claveFila = (f: Pick<FilaPapeleraGeneral, 'tipo' | 'id'>) => `${f.tipo}:${f.id}`;

/** Lo que la Papelera guarda en la dirección (?tab ?q ?por ?vence ?p), lo elegido, y restaurar uno o varios. */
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
  const [fallidos, setFallidos] = useState<NoVolvieron>([]);
  const [ocupado, setOcupado] = useState(false), enCurso = useRef(false);

  const resumen = useConsulta(api.CLAVE_RESUMEN, api.resumen), k = api.claveLista(filtros);
  // Al filtrar o paginar se siguen viendo las filas de antes; al cambiar de pestaña no: serían las de otro módulo
  const mostrada = useRef(filtros.pestana);
  if (leerConsulta(k) !== undefined) mostrada.current = filtros.pestana;
  const lista = useConsulta(k, () => api.lista(k), { mantener: mostrada.current === filtros.pestana });

  // La pestaña y la página quedan en el historial (Atrás vuelve a la vista anterior); los filtros, no
  const poner = (c: Partial<Record<'tab' | 'q' | 'por' | 'vence' | 'p', string | null>>, empujar = false) =>
    setSp((a) => { const n = new URLSearchParams(a); for (const [x, v] of Object.entries(c)) { if (v) n.set(x, v); else n.delete(x); } return n; }, { replace: !empujar });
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

  async function enviar(l: Elemento[], sobrecupo: boolean) {
    if (enCurso.current) return;
    enCurso.current = true;
    setOcupado(true);
    try {
      const r = await api.restaurar(l, sobrecupo);
      setVer(null);
      setSel(new Set());
      // Los demás motivos siguen a la vista si solo se reenviaron algunos
      const enviados = new Set(l.map(claveFila));
      setFallidos((a) => [...a.filter((f) => !enviados.has(claveFila(f))), ...r.fallidos]);
      toast(r.fallidos.length ? 'warn' : 'ok', r.msg);
    } catch (e) {
      const fila = l.length === 1 ? filas.find((f) => claveFila(f) === claveFila(l[0]!)) : undefined;
      const choque = e instanceof ErrorApi && (e.codigo === 'choque' || e.codigo === HORA_OCUPADA_PAPELERA);
      // El panel explica el choque y qué hacer; lo demás se dice en el aviso
      if (choque && fila) { setFallidos([]); setVer(fila); }
      else toast('error', (e as Error).message);
    } finally {
      enCurso.current = false;
      setOcupado(false);
    }
  }

  async function restaurar(l: Elemento[], sobrecupo = false) {
    // De quién es y de cuándo: «Sonografía» sola no basta para saber cuál vuelve
    const quien = (x: Elemento) => nombreFilaPapelera({ titulo: '', paciente: x.paciente === x.titulo ? null : x.paciente ?? null, subtitulo: x.subtitulo ?? null });
    if (!l.length || enCurso.current) return;
    const uno = l.length === 1 ? l[0]! : null;
    const r = await confirmar({
      title: uno ? `¿Restaurar «${uno.titulo}»?` : `¿Restaurar ${l.length} elementos?`,
      text: (uno && quien(uno) ? `${quien(uno)}. ` : '') + (sobrecupo ? 'Vuelve a la Agenda como sobrecupo: quedarán dos citas a la misma hora.'
        : uno ? `${tipoPapelera(uno.tipo)?.nombre ?? 'Elemento'}: vuelve a su módulo como estaba, con lo que se borró junto.`
          : 'Cada uno vuelve a su módulo como estaba. Si alguno no puede volver, te diremos por qué.'),
      icon: 'question', confirmButtonText: sobrecupo ? 'Restaurar como sobrecupo' : 'Restaurar',
    });
    if (r.isConfirmed) await enviar(l, sobrecupo);
  }

  return {
    filtros, visibles, q, setQ, poner, resumen, lista, filas, elegibles, elegidas, sel, setSel, ver, setVer, fallidos, setFallidos, ocupado, restaurar,
    filtrando: !!filtros.q || !!filtros.por || filtros.pronto,
  };
}
export type EstadoPapelera = ReturnType<typeof usePapelera>;
