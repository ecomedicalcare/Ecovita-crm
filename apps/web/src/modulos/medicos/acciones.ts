import { descargarFichaMedico, verFichaMedico } from './ficha/imprimirFicha';
import type { FilaMedico, PermisosMedicos } from '@ecovita/shared';
import { abrirMenu, confirmar, toast } from '@/kit';
import { aPapelera, alternarActivo, refrescar, refrescarSinFicha } from './api';

/** Activar / desactivar, mover a la papelera y menú «Más opciones» de un médico (Acc de medicos.js). */
export async function alternar(m: Pick<FilaMedico, 'id' | 'nombreCompleto' | 'activo'>, listo?: () => void) {
  const r = await confirmar({
    title: `${m.activo ? 'Desactivar' : 'Activar'} a ${m.nombreCompleto}`,
    text: m.activo ? 'No aparecerá para asignar citas ni firmar documentos nuevos.' : 'Volverá a estar disponible.',
    confirmButtonText: m.activo ? 'Desactivar' : 'Activar',
  });
  if (!r.isConfirmed) return;
  try {
    const x = await alternarActivo(m.id);
    if (!x.success) return toast('error', x.error);
    toast('ok', x.mensaje);
    refrescar(m.id);
    listo?.();
  } catch (e) {
    toast('error', (e as Error).message);
  }
}

export async function papelera(m: Pick<FilaMedico, 'id' | 'nombreCompleto'>, listo?: () => void) {
  const r = await confirmar({
    title: `¿Mover a ${m.nombreCompleto} a la papelera?`, input: 'text', inputLabel: 'Por ahora no se puede restaurar desde Ecognia; si solo dejó de atender, desactívalo.',
    inputPlaceholder: 'Motivo (opcional)', inputAttributes: { maxlength: '500' }, confirmButtonText: 'Mover a la papelera', confirmButtonColor: '#dc2626',
  });
  if (!r.isConfirmed) return;
  try {
    const x = await aPapelera(m.id, String(r.value ?? ''));
    if (!x.success) return toast('error', x.error);
    toast('ok', x.mensaje);
    listo?.();
    refrescarSinFicha(m.id);
  } catch (e) {
    toast('error', (e as Error).message);
  }
}

export function menuMedico(btn: HTMLElement, m: FilaMedico, perm: PermisosMedicos, f: { abrir: () => void; editar: () => void; cambio: () => void }) {
  abrirMenu(btn, [
    { txt: m.esMio ? 'Mi consultorio' : 'Ver consultorio', ico: m.esMio ? 'sun' : 'arrow-right', fn: f.abrir },
    m.puedeEditar && { txt: 'Editar perfil', ico: 'pencil', fn: f.editar },
    { txt: 'Ficha en PDF (ver e imprimir)', ico: 'file-text', fn: () => void verFichaMedico(m.id).catch((e: Error) => toast('error', e.message)) },
    { txt: 'Descargar ficha PDF', ico: 'download', fn: () => void descargarFichaMedico(m.id).catch((e: Error) => toast('error', e.message)) },
    !!m.usuarioId && perm.admin && { txt: 'Ver su usuario', ico: 'user-round', href: `/perfil/${m.usuarioId}` },
    perm.editarRol && '-',
    perm.editarRol && { txt: m.activo ? 'Desactivar' : 'Activar', ico: m.activo ? 'circle-off' : 'circle-check', fn: () => void alternar(m, f.cambio) },
    perm.eliminar && { txt: 'Mover a la papelera', ico: 'trash-2', danger: true, fn: () => void papelera(m, f.cambio) },
  ]);
}
