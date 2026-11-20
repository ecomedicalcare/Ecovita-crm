/**
 * Copiar al portapapeles en cualquier sitio: `navigator.clipboard` solo existe con HTTPS (o localhost); mientras Ecognia
 * se abra por http, se usa el respaldo con un campo oculto y `execCommand('copy')`. Lanza un error si nada funcionó, igual
 * que `navigator.clipboard.writeText`, para que cada pantalla muestre su aviso.
 */
export async function copiarTexto(texto: string): Promise<void> {
  try {
    if (navigator.clipboard && window.isSecureContext) return await navigator.clipboard.writeText(texto);
  } catch { /* se prueba el respaldo */ }
  const t = document.createElement('textarea');
  t.value = texto;
  t.setAttribute('readonly', '');
  t.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
  document.body.appendChild(t);
  const sel = document.getSelection(), antes = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
  t.select();
  t.setSelectionRange(0, texto.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  t.remove();
  if (antes && sel) (sel.removeAllRanges(), sel.addRange(antes));
  if (!ok) throw new Error('No se pudo copiar.');
}
