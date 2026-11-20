# Auditoría del kit por módulo

Generado por `node tools/auditar-kit.mjs` (no editar a mano). Compara cada módulo con las piezas del módulo
demostración (`/kit`) y las reglas de `docs/flujo-migracion.md` §1b–1g. ✓ cumple · ⚠ revisar · ✗ no cumple · — no aplica.
Es una revisión estática del código: señala dónde mirar; la revisión final es a ojo (claro, oscuro, 320–1440 px).

## Criterios

- **Pestañas:** PestanasGoo para 3+ secciones (nada de pestañas propias)
- **Botones:** Boton / BotonIcono / ck-btn (los <button> sueltos solo para piezas propias: chips, celdas)
- **Listas:** Tabla = .ck-lista + .ck-filas (la de Órdenes), con «Acciones»
- **Paginación:** Paginacion del kit dentro de la lista
- **Modales:** Modal / confirmar / toast del kit (nada de window.alert/confirm)
- **Apilado:** ck-apilado en la página (secciones separadas, nada pegado)
- **Scroll:** Scroll sutil: overflow con scroll-sutil o sin barra nativa
- **Colores:** Acento con var(--ck-acc) / usePaleta; colores fijos solo semánticos
- **Responsive:** Se ajusta solo: @container o @media en sus hojas (§1g)
- **Estados:** Vacío y carga del kit (Vacio, eco-esqueleto, FilaVacia…)
- **Íconos:** Icono del kit (nada de SVG sueltos ni emojis como ícono)
- **Oscuro:** Claro y oscuro (estilos de tema o solo variables del kit)

## Resumen

| Módulo | Pestañas | Botones | Listas | Paginación | Modales | Apilado | Scroll | Colores | Responsive | Estados | Íconos | Oscuro | Cumple |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| agenda | ✓ | ✓ | — | — | ✓ | ⚠ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 90% |
| certificados | ✓ | ✓ | ✓ | ✓ | ✓ | ⚠ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 92% |
| docmed | ⚠ | ✓ | — | ✓ | ✓ | ⚠ | ✓ | ✓ | ✓ | ✓ | ✓ | ⚠ | 73% |
| evaluaciones | ✓ | ✓ | ⚠ | ✓ | ✓ | ⚠ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 83% |
| historia | ⚠ | ✓ | ✗ | ✓ | ✓ | ⚠ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 75% |
| inicio | — | — | — | — | — | — | — | ✓ | — | ⚠ | ✓ | ✓ | 75% |
| medicolegal | ✓ | ✓ | ✓ | ✓ | ✓ | ⚠ | ⚠ | ✓ | ✓ | ✓ | ⚠ | ✓ | 75% |
| medicos | ✓ | ✓ | ✗ | ✓ | ✓ | ⚠ | — | ✓ | ✓ | ✓ | ✓ | ✓ | 82% |
| pacientes | ✓ | ✓ | ✗ | ✓ | ✓ | ⚠ | ⚠ | ✓ | ✓ | ✓ | ✓ | ✓ | 75% |
| perfil | ✓ | ✓ | — | — | ✓ | ⚠ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 90% |
| plantillas | ✓ | ✓ | — | — | ✓ | ⚠ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 90% |
| tareas | ⚠ | ✓ | — | — | ✓ | ⚠ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 80% |
| usuarios | ⚠ | ✓ | ✗ | — | ✓ | ⚠ | — | ✓ | ✓ | ✓ | ✓ | ✓ | 70% |
| vademecum | ✓ | ✓ | ⚠ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 92% |

## Detalle

### agenda — 90%

- ✓ **Pestañas**: 3 PestanasGoo
- ✓ **Botones**: 89 del kit · 24 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 69 usos
- ⚠ **Apilado**: sin ck-apilado: agenda/PaginaAgenda.tsx
- ✓ **Scroll**: 7 hoja(s) con scroll cuidado
- ✓ **Colores**: 101 usos del acento · 26 colores fijos en TSX
- ✓ **Responsive**: 5 @container · 53 @media
- ✓ **Estados**: 12
- ✓ **Íconos**: 91 Icono · 2 <svg> propios
- ✓ **Oscuro**: 302 variables del kit · 2 reglas de oscuro

### certificados — 92%

- ✓ **Pestañas**: 2 PestanasGoo
- ✓ **Botones**: 47 del kit · 23 <button> propios
- ✓ **Listas**: 3 listas del kit
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 58 usos
- ⚠ **Apilado**: sin ck-apilado: certificados/detalle/PaginaDetalle.tsx, certificados/plantillas/PaginaPlantillas.tsx
- ✓ **Scroll**: 1 hoja(s) con scroll cuidado
- ✓ **Colores**: 16 usos del acento · 72 colores fijos en TSX
- ✓ **Responsive**: 2 @container · 40 @media
- ✓ **Estados**: 16
- ✓ **Íconos**: 94 Icono · 3 <svg> propios
- ✓ **Oscuro**: 141 variables del kit · 57 reglas de oscuro

### docmed — 73%

- ⚠ **Pestañas**: también hay pestañas propias: docmed/visor/ModalVisor.tsx
- ✓ **Botones**: 35 del kit · 16 <button> propios
- — **Listas**
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 50 usos
- ⚠ **Apilado**: sin ck-apilado: docmed/PaginaDocs.tsx
- ✓ **Scroll**: 4 hoja(s) con scroll cuidado
- ✓ **Colores**: 32 usos del acento · 30 colores fijos en TSX
- ✓ **Responsive**: 2 @container · 18 @media
- ✓ **Estados**: 9
- ✓ **Íconos**: 37 Icono · 2 <svg> propios
- ⚠ **Oscuro**: 78 colores fijos y sin reglas de oscuro

### evaluaciones — 83%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 100 del kit · 31 <button> propios
- ⚠ **Listas**: 3 listas del kit y 1 <table> propia(s) (vista previa)
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 45 usos
- ⚠ **Apilado**: sin ck-apilado: evaluaciones/form/PaginaFormEval.tsx
- ✓ **Scroll**: 2 hoja(s) con scroll cuidado
- ✓ **Colores**: 68 usos del acento · 39 colores fijos en TSX
- ✓ **Responsive**: 10 @container · 19 @media
- ✓ **Estados**: 25
- ✓ **Íconos**: 137 Icono · 1 <svg> propios
- ✓ **Oscuro**: 296 variables del kit · 33 reglas de oscuro

### historia — 75%

- ⚠ **Pestañas**: también hay pestañas propias: historia/PaginaHistoria.tsx
- ✓ **Botones**: 75 del kit · 20 <button> propios
- ✗ **Listas**: tabla vieja (.ck-table) en historia/Lista.tsx, historia/expediente/TabSignos.tsx
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 66 usos
- ⚠ **Apilado**: sin ck-apilado: historia/expediente/PaginaExpediente.tsx
- ✓ **Scroll**: 3 hoja(s) con scroll cuidado
- ✓ **Colores**: 48 usos del acento · 28 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 7 @media
- ✓ **Estados**: 10
- ✓ **Íconos**: 124 Icono · 0 <svg> propios
- ✓ **Oscuro**: 193 variables del kit · 13 reglas de oscuro

### inicio — 75%

- — **Pestañas**
- — **Botones**
- — **Listas**
- — **Paginación**
- — **Modales**
- — **Apilado**
- — **Scroll**
- ✓ **Colores**: 0 usos del acento · 0 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ⚠ **Estados**: sin estado vacío / de carga del kit
- ✓ **Íconos**: 0 Icono · 0 <svg> propios
- ✓ **Oscuro**: variables del kit

### medicolegal — 75%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 51 del kit · 45 <button> propios
- ✓ **Listas**: 3 listas del kit
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 52 usos
- ⚠ **Apilado**: sin ck-apilado: medicolegal/firma/PaginaFirma.tsx, medicolegal/plantillas/PaginaPlantillasDl.tsx
- ⚠ **Scroll**: barra nativa posible en editor.css, sello.css, plantillas-1.css
- ✓ **Colores**: 118 usos del acento · 70 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 83 @media
- ✓ **Estados**: 29
- ⚠ **Íconos**: 118 Icono · 11 <svg> propios
- ✓ **Oscuro**: 308 variables del kit · 61 reglas de oscuro

### medicos — 82%

- ✓ **Pestañas**: 2 PestanasGoo
- ✓ **Botones**: 37 del kit · 6 <button> propios
- ✗ **Listas**: tabla vieja (.ck-table) en medicos/Especialidades.tsx, medicos/ficha/Pacientes.tsx
- ✓ **Paginación**: 2 Paginacion
- ✓ **Modales**: 28 usos
- ⚠ **Apilado**: sin ck-apilado: medicos/Directorio.tsx, medicos/PaginaMedicos.tsx, medicos/SinPerfil.tsx
- — **Scroll**
- ✓ **Colores**: 43 usos del acento · 5 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 6 @media
- ✓ **Estados**: 21
- ✓ **Íconos**: 54 Icono · 0 <svg> propios
- ✓ **Oscuro**: 81 variables del kit · 6 reglas de oscuro

### pacientes — 75%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 54 del kit · 24 <button> propios
- ✗ **Listas**: tabla vieja (.ck-table) en pacientes/ListaPacientes.tsx
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 33 usos
- ⚠ **Apilado**: sin ck-apilado: pacientes/PaginaPacientes.tsx, pacientes/form/PaginaFormPaciente.tsx
- ⚠ **Scroll**: barra nativa posible en pacientes-alta.css
- ✓ **Colores**: 132 usos del acento · 57 colores fijos en TSX
- ✓ **Responsive**: 1 @container · 47 @media
- ✓ **Estados**: 12
- ✓ **Íconos**: 136 Icono · 2 <svg> propios
- ✓ **Oscuro**: 420 variables del kit · 39 reglas de oscuro

### perfil — 90%

- ✓ **Pestañas**: 2 PestanasGoo
- ✓ **Botones**: 45 del kit · 2 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 18 usos
- ⚠ **Apilado**: sin ck-apilado: perfil/PaginaPerfil.tsx, perfil/admin/PaginaUsuario.tsx
- ✓ **Scroll**: 1 hoja(s) con scroll cuidado
- ✓ **Colores**: 16 usos del acento · 16 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 10 @media
- ✓ **Estados**: 9
- ✓ **Íconos**: 44 Icono · 1 <svg> propios
- ✓ **Oscuro**: 55 variables del kit · 2 reglas de oscuro

### plantillas — 90%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 16 del kit · 8 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 7 usos
- ⚠ **Apilado**: sin ck-apilado: plantillas/PaginaPlantillas.tsx
- ✓ **Scroll**: 1 hoja(s) con scroll cuidado
- ✓ **Colores**: 22 usos del acento · 18 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 8 @media
- ✓ **Estados**: 4
- ✓ **Íconos**: 23 Icono · 0 <svg> propios
- ✓ **Oscuro**: 89 variables del kit · 0 reglas de oscuro

### tareas — 80%

- ⚠ **Pestañas**: también hay pestañas propias: tareas/Bandeja.tsx
- ✓ **Botones**: 12 del kit · 18 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 27 usos
- ⚠ **Apilado**: sin ck-apilado: tareas/PaginaTareas.tsx
- ✓ **Scroll**: 4 hoja(s) con scroll cuidado
- ✓ **Colores**: 28 usos del acento · 2 colores fijos en TSX
- ✓ **Responsive**: 2 @container · 29 @media
- ✓ **Estados**: 2
- ✓ **Íconos**: 13 Icono · 2 <svg> propios
- ✓ **Oscuro**: 121 variables del kit · 4 reglas de oscuro

### usuarios — 70%

- ⚠ **Pestañas**: también hay pestañas propias: usuarios/Plantillas.tsx
- ✓ **Botones**: 22 del kit · 3 <button> propios
- ✗ **Listas**: tabla vieja (.ck-table) en usuarios/ListaUsuarios.tsx
- — **Paginación**
- ✓ **Modales**: 38 usos
- ⚠ **Apilado**: sin ck-apilado: usuarios/PaginaUsuarios.tsx
- — **Scroll**
- ✓ **Colores**: 13 usos del acento · 11 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 6 @media
- ✓ **Estados**: 11
- ✓ **Íconos**: 27 Icono · 1 <svg> propios
- ✓ **Oscuro**: 53 variables del kit · 4 reglas de oscuro

### vademecum — 92%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 22 del kit · 5 <button> propios
- ⚠ **Listas**: 0 listas del kit y 1 <table> propia(s) (vista previa)
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 19 usos
- ✓ **Apilado**: 1 página(s)
- ✓ **Scroll**: 2 hoja(s) con scroll cuidado
- ✓ **Colores**: 22 usos del acento · 43 colores fijos en TSX
- ✓ **Responsive**: 2 @container · 9 @media
- ✓ **Estados**: 4
- ✓ **Íconos**: 35 Icono · 0 <svg> propios
- ✓ **Oscuro**: 86 variables del kit · 0 reglas de oscuro
