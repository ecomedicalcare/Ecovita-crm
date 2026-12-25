# Plan para desvincular Ecognia del CRM viejo

> **9-dic-2026:** lo pendiente de este plan (des-3 y des-4) pasó a `docs/plan-ecognia-limpio.md` (lim-5 y lim-4). Carlos ya no
> quiere copiar datos ni archivos del CRM viejo: Ecognia arranca limpio.

> **Estado: propuesta (29-nov-2026).** Carlos: «no quiero que nada dependa del viejo CRM». Rondas `des-0` … `des-4`. Es
> requisito para el corte (apagar el PHP). **Cambia una regla de `CLAUDE.md`**: las imágenes ya no se muestran desde
> `ecomedicc.do` con `urlCrm()`. Se copian a la carpeta propia de Ecognia.

## 1. Qué depende hoy del CRM (revisado en el código el 29-nov)
| Dependencia | Dónde | Qué pasa al apagar el PHP |
|---|---|---|
| **Imágenes por `urlCrm()`**: logos, fotos de pacientes, usuarios y médicos, firmas y sellos | 39 archivos de `apps/web` (Pacientes 8, Médico-legales 6, Médicos 4, Certificados 4, Agenda 4, Evaluaciones 3, Recetas y Órdenes 3, Configuración 3, Ventas, PACS…) | Se ven rotas, y los PDF salen sin logo, firma ni sello |
| **La API pide imágenes al CRM** (`CRM_PUBLICO_URL`) | `pacientes/impresion/centro.ts` (logo del carnet) y `docmed/archivo.ts` (imágenes de recetas y órdenes) | Igual: sin logo ni imágenes |
| **Archivos clínicos del CRM** que solo tienen el registro copiado (`legacy_id`), no el archivo | Estudios de Evaluación médica (botón «Ver en el CRM») y otros adjuntos del PHP | No se pueden abrir |
| **Subir foto, firma y sello** (Usuarios, Mi perfil, Médicos) | Se hace todavía en el CRM | No se pueden cambiar |
| **Enlaces a páginas PHP** | `papelera.php` en 5 pantallas | Ver `plan-papelera.md` |
| **MySQL del CRM** | Solo `/migracion`, que lo lee para copiar | Nada: se apaga después de la última copia |
| **mPDF** | **Ecognia no lo usa.** Sus PDF se arman en el navegador con el mismo diseño que los del mPDF | Nada: no hay que instalarlo |

## 2. La carpeta propia
- Ya existe la carpeta privada `ARCHIVOS_DIR` (`apps/api/src/lib/archivos.ts`, fuera de la web pública) para lo que se sube
  en Ecognia. Se ordena con un nombre propio y subcarpetas, **separada de `uploads/` del CRM**:
  ```
  Ecognia/                     (ARCHIVOS_DIR, en la carpeta madre de Ecovita, fuera de la web)
    clinica/   logos, firma y sello de la clínica
    usuarios/  fotos de perfil
    medicos/   foto, firma y sello
    pacientes/ fotos y documentos de identidad
    clinico/   evaluaciones, notas, historia, médico-legales
    pacs/      imágenes e informes
    finanzas/  comprobantes, certificado e-CF y XML
    papelera/  (nada se mueve aquí; lo borrado queda en su lugar, ver plan-papelera)
  ```
- **Nada es público:**
  - Las imágenes se sirven por la API con su permiso.
  - Las que van en el PDF se incrustan en el propio PDF, como ya hacen config-1 (`PREFIJO_PROPIA`) y el carnet.
  - Logos y sellos llevan caché larga; fotos, firmas y archivos clínicos, `private` (`docs/seguridad.md`).

## 3. Cómo se copian los archivos del CRM
- **des-1 · Copia:** una herramienta en `/migracion` («Archivos») recorre las rutas guardadas en la base (fotos, logos,
  firmas, sellos y adjuntos con `legacy_id`), descarga cada archivo del CRM y lo guarda en su subcarpeta. Comprueba tipo,
  tamaño y huella (SHA-256) y reescribe la ruta en la base. Se puede repetir: solo copia lo nuevo o lo que cambió.
- Alternativa si el servidor no deja descargar: Carlos sube por FTP un zip de `uploads/` y la herramienta lo procesa.
- Al terminar, un informe: copiados, faltantes (con el registro que los pedía) y repetidos.

## 4. Rondas
| Ronda | Contenido | Hecho cuando |
|---|---|---|
| **des-0** | Inventario completo de las rutas de archivos en la base, por tabla y columna. Se cambia la regla de `CLAUDE.md` y la nota de `docs/seguridad.md` | Lista cerrada, sin «otros» |
| **des-1** | Copia de archivos (§3) con informe | Probado con una copia de prueba; nada de pacientes en el repo |
| **des-2** | Una sola pieza `useImagen` / `ImagenPrivada` en el kit y un endpoint de imágenes por tipo y permiso. Se cambian los 39 usos de `urlCrm()` y los 2 de la API. Se borran `urlCrm()` y `CRM_PUBLICO_URL` | `grep urlCrm` vacío; PDF con logo, firma y sello sin el CRM |
| **des-3** | Subir y quitar foto, firma y sello en Usuarios, Mi perfil, Médicos y Mi empresa (con recorte y tamaño máximo) | Ningún «se cambia en el CRM» en las fichas |
| **des-4** | Prueba de corte: Ecognia con el dominio del CRM bloqueado (Playwright con la red cortada a `ecomedicc.do`), recorriendo todas las rutas con `auditor-humo` | Cero peticiones al CRM viejo |

## 5. Decisiones para Carlos
- **D1 (respondida, 29-nov):** la carpeta se llama **`Ecognia`** (fuera de la web, en la carpeta madre de Ecovita).
- **D2.** ¿Copia por descarga directa desde el servidor (recomendado) o por un zip de `uploads/` subido por FTP?
- **D3 (respondida, 29-nov):** va primero, en el orden des → int → pap → acc → seg. **des-0 hecho**: ficha
  `docs/modulos/desvincular.md`.
