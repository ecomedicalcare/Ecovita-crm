import { useCallback, useEffect, useRef, useState } from 'react';
import { SECCIONES_INFORME, avisoFirma, ladoDiscrepa, type DatosInformePacs, type EstadoInformePacs, type EstudioPacs, type SeccionInforme, type TextosInforme } from '@ecovita/shared';
import { confirmar, toast } from '@/kit';
import * as api from '../api';
import { claveMapa, leerMapa } from '../mapa/api';
import type { SeccionRef } from '../hoja/tipos';

/**
 * Estado del informe (PacsInforme del CRM): las 4 secciones viven en sus editores (refs), el firmante y la plantilla
 * aplicada aquí. Cambios → «Cambios sin guardar» y autoguardado a los 3 s; Ctrl+S guarda; los guardados se encadenan
 * para no pisarse; al salir con cambios se avisa y se intenta un último guardado. Firmar valida, confirma (con el
 * motivo si es una corrección) y vuelve al visor.
 */
export type Aviso = { txt: string; tono: 'ok' | 'warn' | 'busy' | 'danger' | 'idle' };
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const MOTIVO = { obligatorio: 'obligatorio, vacío', vacio: 'vacío', rango: 'fuera de rango' } as const;
/** Lista del aviso antes de firmar: sección, campo y por qué; los vacíos salen como «___» en el informe firmado. */
const htmlAviso = (av: ReturnType<typeof avisoFirma>) => `<ul class="grid list-disc gap-1 pl-4 text-left">${av.slice(0, 8).map((x) => `<li><b>${esc(x.nombre)}</b> · ${esc(x.titulo)} · ${
  MOTIVO[x.motivo]}${x.valor ? ` (${esc(x.valor)})` : ''}</li>`).join('')}</ul>${av.length > 8 ? `<small>Y ${av.length - 8} más.</small><br>` : ''}<small>Los campos vacíos saldrán como «___» en el informe firmado.</small>`;
const vacio = (h: string) => h.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() === '';

export function useInforme(e: EstudioPacs, d: DatosInformePacs, nombreFirmante: (id: number) => string, alFirmar: (critico: boolean) => void) {
  const inf = d.informe, cancelado = e.estado === 'cancelado';
  const [estado, setEstado] = useState<EstadoInformePacs | null>(inf?.estado ?? null), soloLectura = cancelado || estado === 'final';
  const [firmante, setFirmanteE] = useState<number | null>(inf?.firmante_id ?? e.interpreta?.id ?? null);
  const [plantilla, setPlantilla] = useState<number | null>(inf?.plantilla_id ?? null);
  // pacs-m2 · F1: hallazgo crítico (se guarda con el borrador; al firmar nace el aviso pendiente)
  const [critico, setCriticoE] = useState(inf?.critico ?? false), [criticoTxt, setCriticoTxtE] = useState(inf?.critico_texto ?? '');
  const [aviso, setAviso] = useState<Aviso>({ txt: soloLectura ? (estado === 'final' ? 'Informe firmado' : 'Solo lectura') : inf ? 'Sin cambios' : 'Informe nuevo', tono: 'idle' });
  const editores = useRef<Partial<Record<SeccionInforme, SeccionRef | null>>>({});
  const sucio = useRef(false), base = useRef(inf?.base ?? ''), cola = useRef<Promise<unknown>>(Promise.resolve()), timer = useRef<number>(0), bloqueado = useRef(false), ladoOk = useRef(false), mapaOk = useRef(false);
  const est = useRef({ firmante, plantilla, soloLectura, critico, criticoTxt }); est.current = { firmante, plantilla, soloLectura, critico, criticoTxt };

  const textos = (): TextosInforme => Object.fromEntries(SECCIONES_INFORME.map((s) => [s.k, editores.current[s.k]?.html() ?? ''])) as TextosInforme;
  const manual = useRef<Promise<Awaited<ReturnType<typeof api.guardarInforme>> | null> | null>(null); // BTN-003: un doble clic en «Guardar borrador» manda un solo guardado
  const guardar = useCallback((fin: boolean, auto = false, motivo = '') => {
    if (!fin && !auto && manual.current) return manual.current;
    const correr = async () => {
      window.clearTimeout(timer.current);
      if (est.current.soloLectura || bloqueado.current) return null;
      setAviso({ txt: fin ? 'Firmando…' : auto ? 'Guardando…' : 'Guardando borrador…', tono: 'busy' });
      try {
        const r = await api.guardarInforme({ estudio_id: e.id, medico_firmante_id: est.current.firmante, plantilla_id: est.current.plantilla, finalizar: fin, motivo_cambio: motivo, lado_confirmado: fin && ladoOk.current, mapa_confirmado: fin && mapaOk.current, base: base.current,
          critico: est.current.critico, critico_texto: est.current.criticoTxt, ...textos() });
        sucio.current = false; base.current = r.base; setEstado(r.estado);
        setAviso({ txt: `${auto ? 'Guardado automáticamente' : 'Guardado'} · ${r.guardado}`, tono: 'ok' });
        if (!auto) toast('ok', r.msg);
        return r;
      } catch (er) {
        const m = er instanceof Error ? er.message : String(er);
        if (/otra pestaña|firmado/i.test(m)) bloqueado.current = true; // no seguir pisando: hay que recargar
        setAviso({ txt: 'No se pudo guardar', tono: 'danger' }); toast('error', m);
        throw er;
      }
    };
    const p = cola.current.then(correr, correr); cola.current = p.catch(() => null);
    if (!fin && !auto) { manual.current = p; void p.catch(() => null).then(() => { manual.current = null; }); }
    return p;
  }, [e.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const marcar = useCallback(() => {
    if (est.current.soloLectura) return;
    sucio.current = true; setAviso({ txt: 'Cambios sin guardar', tono: 'warn' });
    window.clearTimeout(timer.current); timer.current = window.setTimeout(() => void guardar(false, true).catch(() => null), 3000);
  }, [guardar]);
  const setFirmante = (v: number | null) => { setFirmanteE(v); est.current.firmante = v; marcar(); };
  const setCritico = (v: boolean) => { setCriticoE(v); est.current.critico = v; marcar(); };
  const setCriticoTxt = (t: string) => { setCriticoTxtE(t); est.current.criticoTxt = t; marcar(); };
  const aplicarPlantilla = (id: number) => { setPlantilla(id); est.current.plantilla = id; marcar(); };

  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => { if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') { ev.preventDefault(); void guardar(false).catch(() => null); } };
    const salir = (ev: BeforeUnloadEvent) => { if (sucio.current) { ev.preventDefault(); ev.returnValue = ''; } };
    document.addEventListener('keydown', tecla); window.addEventListener('beforeunload', salir);
    return () => { document.removeEventListener('keydown', tecla); window.removeEventListener('beforeunload', salir); window.clearTimeout(timer.current);
      if (sucio.current) void guardar(false, true).catch(() => null); };
  }, [guardar]);

  async function firmar() {
    const t = textos(), falta = [vacio(t.hallazgos) && 'Hallazgos', vacio(t.conclusion) && 'Impresión diagnóstica', !firmante && 'Médico firmante',
      critico && criticoTxt.trim().length < 3 && 'Hallazgo crítico (en una línea)'].filter(Boolean) as string[];
    if (falta.length) { await confirmar({ icon: 'warning', title: 'Faltan datos para firmar', html: `Completa: <b>${falta.map(esc).join('</b>, <b>')}</b>.`, showCancelButton: false, confirmButtonText: 'Entendido' }); return; }
    // inf-4 (E4): campos vacíos (primero los obligatorios) o fuera de rango → se avisa; se puede firmar tras confirmar
    const av = avisoFirma(t), a0 = av[0];
    if (a0 && !(await confirmar({ icon: 'warning', title: a0.motivo === 'obligatorio' ? 'Hay campos obligatorios sin llenar' : 'Hay campos por revisar', html: htmlAviso(av),
      confirmButtonText: 'Firmar de todos modos', cancelButtonText: 'Ir al campo' })).isConfirmed) { editores.current[a0.seccion]?.foco(); return; }
    // pacs-m1 · PAC-7: si el texto nombra solo el otro lado, se avisa antes de firmar (informe del lado equivocado)
    const dis = ladoDiscrepa(e.lado, Object.values(t).join(' '));
    if (dis && !(await confirmar({ icon: 'warning', title: 'Revisa el lado del estudio', html: `${esc(dis)}<br><small>Revisa el texto antes de firmar; el lado se cambia en «Datos del estudio».</small>`,
      confirmButtonText: 'Firmar de todos modos', cancelButtonText: 'Revisar el informe' })).isConfirmed) return;
    ladoOk.current = !!dis; // la API lo exige y deja en la bitácora que el médico lo confirmó
    // map-6 (D3 de Carlos: solo avisar): se cobró el mapeo vascular y el estudio todavía no tiene su mapa
    const m = await leerMapa(claveMapa(e.id)).catch(() => null), sinMapa = !!m?.habilita && !m.mapa;
    if (sinMapa && !(await confirmar({ icon: 'warning', title: 'Falta el mapa vascular', html: `Este estudio trae <b>${esc(m!.habilita!.servicio)}</b> cobrado y todavía no tiene su mapa.<br><small>Hazlo en la pestaña «Mapa vascular» o firma sin él; queda en la bitácora.</small>`,
      confirmButtonText: 'Firmar sin el mapa', cancelButtonText: 'Hacer el mapa' })).isConfirmed) return;
    mapaOk.current = sinMapa;
    const corr = estado === 'corregido';
    const r = await confirmar({ icon: 'question', title: corr ? '¿Firmar la corrección?' : '¿Firmar y finalizar el informe?',
      html: `Firmará <b>${esc(nombreFirmante(firmante!))}</b>. El informe quedará como definitivo, con su QR de verificación.${critico
        ? `<br><b class="text-destructive-texto">Hallazgo crítico: ${esc(criticoTxt.trim())}.</b> Al firmar, avisa al médico y registra el aviso.` : ''}<br><small>${corr
        ? 'Se guardará como una versión nueva; la anterior queda en el historial.' : 'Para cambiarlo después habrá que reabrirlo (se crea una nueva versión).'}</small>`,
      ...(corr ? { input: 'text' as const, inputLabel: 'Motivo de la corrección (opcional)', inputPlaceholder: 'Ej.: corrección de medidas en hallazgos', inputAttributes: { maxlength: '255' } } : {}),
      confirmButtonText: corr ? 'Firmar corrección' : 'Firmar y finalizar', confirmButtonColor: 'ok' });
    if (!r.isConfirmed) return;
    try { await guardar(true, false, corr ? String(r.value ?? '').trim() : ''); api.refrescar(); alFirmar(critico); } catch { /* aviso ya mostrado */ }
  }
  async function reabrir() {
    const r = await confirmar({ title: '¿Corregir el informe firmado?', html: 'Pasará a <b>«En corrección»</b> y se desbloquea para editar. Al volver a firmarlo se crea una nueva versión; las anteriores quedan en el historial.',
      confirmButtonText: 'Corregir informe' });
    if (!r.isConfirmed) return false;
    try { const x = await api.enviar('reabrir_informe', { estudio_id: e.id }); toast('ok', x.msg ?? 'Informe reabierto'); return true; } catch (er) { toast('error', er instanceof Error ? er.message : String(er)); return false; }
  }
  return { estado, soloLectura, cancelado, firmante, setFirmante, critico, setCritico, criticoTxt, setCriticoTxt, plantilla, aplicarPlantilla, aviso, editores, marcar, guardar, firmar, reabrir, textos };
}
