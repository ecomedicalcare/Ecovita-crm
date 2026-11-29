# Ficha · Desvincular del CRM viejo (des-0, 29-nov-2026)

Plan: [`../plan-desvincular-crm.md`](../plan-desvincular-crm.md).
- **Carpeta (Carlos, 29-nov):** `Ecognia`, la carpeta propia de los archivos. Es privada, está fuera de la web y no es
  `uploads/` del CRM. En el servidor la apunta `ARCHIVOS_DIR`.
- **Convención** que ya usan Configuraciones y Turnos: la ruta guardada en la base empieza con `ecognia:` (por ejemplo
  `ecognia:configuracion/logo.png`). Las rutas sin ese prefijo son del CRM (`uploads/…`, `images/…`) o una imagen
  incrustada (`data:image/…`), que no hay que copiar.

## 1. Columnas de la base con archivos (revisado en `sql/pg`, 29-nov)
| Subcarpeta de destino | Tabla · columna | Qué es |
|---|---|---|
| `usuarios/` | `seguridad.usuarios.foto` | Foto de perfil |
| `medicos/` | `clinico.medicos.foto` · `firma` · `sello` | Foto, firma y sello del médico (`sello_forma` es un ajuste, no un archivo) |
| `pacientes/` | `clinico.pacientes.foto` | Foto del paciente |
| `empresas/` | `ocupacional.empresas.logo` | Logo de la empresa (salud ocupacional) |
| `clinico/evaluaciones/` | `clinico.evaluacion_archivos.ruta` · `clinico.evaluaciones.firma_paciente_img` (y `firma_paciente`) | Estudios adjuntos y firma del paciente |
| `clinico/notas/` | `clinico.notas_evolucion_adjuntos.archivo_path` | Adjuntos de notas de evolución |
| `clinico/medico-legales/` | `documentos.medico_legales.pdf_path` · `firma_paciente` · `firma_medico` · `firma_testigo` | PDF firmado y firmas |
| `clinico/certificados/` | `documentos.certificados.pdf_ruta` · `apostilla_ruta` · `pdf_firma` · `pdf_sello` | PDF, apostilla, firma y sello usados |
| `pacs/` | `pacs.archivos.ruta_relativa` | Imágenes de los estudios (las subidas en Ecognia ya están en la carpeta privada) |
| `agenda/` | `agenda.citas.imagen_receta` | Foto de la receta o indicación traída por el paciente |
| `finanzas/` | `contabilidad.gastos.comprobante_path` · `contabilidad.caja_chica_movimientos.comprobante_path` · `contabilidad.conciliaciones.archivo` · `finanzas.items.imagen_path` | Comprobantes, estado de cuenta, imagen del ítem |
| `inventario/` | `inventario.documentos.firma_responsable` · `firma_receptor` · `inventario.movimientos.firma_*` | Firmas de entradas y salidas |
| — (no son archivos) | `finanzas.ecf_envios.xml` · `xml_resumen` · `finanzas.ncf_anulados.anecf_xml` | El XML va **dentro de la base**: no hay que copiarlo |
| — (no son archivos) | `sistema.notificaciones_usuarios.accion_url` | Enlace interno de la campanita: se revisa que no apunte al PHP |

Las firmas pueden estar guardadas como **ruta** (se copia) o como **imagen incrustada** `data:` (ya es independiente).
La herramienta de des-1 distingue las dos.

## 2. Ajustes con imágenes (`sistema.configuracion`)
- **Rutas que se copian a `clinica/`:** `clinic_logo_path`, `clinic_logo_white_path`, `clinic_sello_path`,
  `clinic_director_firma_path`, `tv_logo_path`. Las subidas desde Ecognia ya usan `ecognia:`.
- **Interruptores y medidas** (no son archivos): `*_mostrar`, `*_pdf_firma`, `*_pdf_sello*`, `fact_pdf_marca_*`,
  `firma_medico_*_mm`, etc.

## 3. Código que hoy pide al CRM (lo que cambia des-2)
- **`apps/web`:** 39 archivos con `urlCrm()`. Por módulo: Pacientes 8, Médico-legales 6, Médicos 4, Certificados 4,
  Agenda 4, Evaluaciones 3, Recetas y Órdenes 3, Configuración 3, Ventas 2, PACS 2, y 1 en Reporte de salud, POS, Notas,
  Ítems, Historia y Empresas.
- **`apps/api`:**
  - `pacientes/impresion/centro.ts`: el logo del carnet.
  - `docmed/archivo.ts`: las imágenes del CRM en los PDF; ya acepta `ecognia:`.
  - `evaluaciones/archivos.ts`: los estudios con `legacy_id` se abren en el CRM.
- **Variables:** `CRM_PUBLICO_URL` (API) y `VITE_CRM_PUBLICO_URL` (web): se borran en des-2.
- **Páginas PHP:** `papelera.php` en 5 pantallas (va con `plan-papelera.md`).

## 4. Lista de paridad de la ronda
- [x] des-0 · inventario de columnas, ajustes y código (este archivo); regla nueva en `CLAUDE.md`; carpeta `Ecognia`
- [ ] des-1 · herramienta «Archivos» en `/migracion`: copiar del CRM, verificar tipo, tamaño y SHA-256, reescribir la ruta
      a `ecognia:<subcarpeta>/…`, repetible, con informe (copiados, faltantes, repetidos)
- [ ] des-2 · `ImagenPrivada` en el kit y un endpoint de imágenes por permiso; se quitan `urlCrm()` y `CRM_PUBLICO_URL`
- [ ] des-3 · subir y quitar foto, firma y sello en Usuarios, Mi perfil, Médicos y Mi empresa
- [ ] des-4 · prueba con `ecomedicc.do` bloqueado: cero peticiones al CRM viejo

## 5. Antes de des-1, en el servidor del CRM
Los archivos clínicos del PHP pueden estar protegidos (no se descargan por la web, por ejemplo con un `.htaccess` que
lo niega). En ese caso no sirve la descarga directa y la copia se hace con el **zip de `uploads/` por FTP** (decisión D2
del plan). Se comprueba al empezar des-1 con un archivo de prueba.
