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
- **Gráficas 3D:** Barras y mapas de calor con BarrasEstado / MapaCalor (2D · 3D y burbuja)

## Resumen

| Módulo | Pestañas | Botones | Listas | Paginación | Modales | Apilado | Scroll | Colores | Responsive | Estados | Íconos | Oscuro | Gráficas 3D | Cumple |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| agenda | ✓ | ✓ | — | ✓ | ✓ | — | — | ✓ | — | ✓ | ✓ | ✓ | ✓ | 100% |
| apps | — | ✓ | — | — | — | — | — | ✓ | — | ⚠ | ✓ | ✓ | — | 80% |
| ayuda | ✓ | ✓ | — | — | ✓ | ✓ | — | ✓ | — | ⚠ | ✓ | ✓ | — | 88% |
| basedatos | — | ✓ | — | — | ✓ | ⚠ | — | ✓ | — | ✓ | ✓ | ✓ | — | 86% |
| certificacion | — | ✓ | — | — | ✓ | ✓ | — | ✓ | ✓ | ✓ | ✓ | ✓ | — | 100% |
| certificados | ✓ | ✓ | ✓ | ✓ | ✓ | ⚠ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 92% |
| compras | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | 100% |
| configuracion | ✓ | ✓ | ⚠ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ⚠ | ⚠ | — | 75% |
| consultorio | ✓ | ✓ | — | — | ✓ | — | — | ✓ | — | ✓ | ✓ | ✓ | — | 100% |
| contabilidad | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | 100% |
| contactos | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | ✓ | ✓ | ✓ | ✓ | ✓ | — | 100% |
| docmed | ⚠ | ✓ | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ⚠ | — | 82% |
| empresas | ✓ | ✓ | — | ✓ | ✓ | ✓ | — | ✓ | — | ✓ | ✓ | ✓ | ✓ | 100% |
| evaluaciones | ✓ | ✓ | ⚠ | ✓ | ✓ | ⚠ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 85% |
| gastoexpress | — | ✓ | — | — | ✓ | ✓ | — | ✓ | ✓ | ✓ | ✓ | ✓ | — | 100% |
| historia | ⚠ | ✓ | ✓ | ✓ | ✓ | ⚠ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 85% |
| inicio | ✓ | ✓ | — | — | ✓ | — | — | ✓ | — | ✓ | ✓ | ✓ | ✓ | 100% |
| inventario | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 100% |
| items | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | 100% |
| legal | ✓ | — | — | — | — | — | — | ✓ | — | ⚠ | ✓ | ✓ | — | 80% |
| medicolegal | ✓ | ✓ | ✓ | ✓ | ✓ | ⚠ | ⚠ | ✓ | ✓ | ✓ | ⚠ | ✓ | ✓ | 77% |
| medicos | ✓ | ✓ | ⚠ | ✓ | ✓ | ⚠ | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 83% |
| mis-honorarios | ✓ | ✓ | — | ✓ | ✓ | ✓ | — | ✓ | — | ✓ | ✓ | ✓ | — | 100% |
| nomina | ✓ | ✓ | ⚠ | ✓ | ✓ | — | — | ✓ | — | ✓ | ✓ | ✓ | ✓ | 90% |
| notas | — | ✓ | ⚠ | ✓ | ✓ | ✓ | ⚠ | ✓ | ✓ | ✓ | ✓ | ⚠ | ✓ | 75% |
| pacientes | ✓ | ✓ | ✓ | ✓ | ✓ | ⚠ | ⚠ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 85% |
| pacs | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | ✓ | — | ✓ | ⚠ | ✓ | ✓ | 91% |
| perfil | ✓ | ✓ | — | — | ✓ | ⚠ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | 90% |
| plantillas | ✓ | ✓ | — | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | 100% |
| ponchar | — | ✓ | — | — | ✓ | ✓ | — | ✓ | — | ✓ | ✓ | ✓ | — | 100% |
| portal | — | — | — | — | — | — | — | ✓ | — | ⚠ | ✓ | ✓ | — | 75% |
| pos | ✓ | ✓ | — | — | ✓ | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | 100% |
| reporte-salud | — | ✓ | ⚠ | ✓ | ✓ | ✓ | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 91% |
| reportes | ✓ | ✓ | ✓ | — | ✓ | — | — | ✓ | — | ✓ | ✓ | ✓ | ✓ | 100% |
| reservar | ✓ | ✓ | — | — | — | — | — | ✓ | — | ⚠ | ✓ | ✓ | — | 83% |
| seguros | ✓ | ✓ | ✓ | — | ✓ | ✓ | — | ✓ | ✓ | ✓ | ✓ | ✓ | — | 100% |
| tareas | ✓ | ✓ | — | — | ✓ | — | — | ✓ | — | ✓ | ✓ | ✓ | — | 100% |
| tesoreria | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | ✓ | ✓ | ✓ | ✓ | ✓ | — | 100% |
| usuarios | ⚠ | ✓ | ✓ | — | ✓ | ✓ | — | ✓ | ✓ | ✓ | ✓ | ✓ | — | 90% |
| vademecum | ✓ | ✓ | ⚠ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | 92% |
| validar | — | — | — | — | — | — | — | ✓ | — | ⚠ | ✓ | ✓ | — | 75% |
| ventas | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | 100% |
| marco/apps | — | ✓ | — | — | ✓ | — | — | ✓ | — | ⚠ | ✓ | ✓ | — | 83% |
| marco/barra | — | ✓ | — | — | — | — | — | ✓ | — | ⚠ | ✓ | ✓ | — | 80% |
| marco/cuenta | — | ✓ | — | — | — | — | — | ✓ | — | ⚠ | ✓ | ✓ | — | 80% |
| marco/encabezado | ✓ | ✓ | — | — | ✓ | — | — | ✓ | — | ⚠ | ✓ | ✓ | — | 86% |
| marco/legal | — | ✓ | — | — | — | — | — | ✓ | — | ⚠ | ✓ | ✓ | — | 80% |
| marco/personalizar | ✓ | ✓ | — | — | ✓ | — | — | ✓ | ✓ | ⚠ | ✓ | ✓ | — | 88% |
| marco/red | — | — | — | — | — | — | — | ✓ | — | ⚠ | ✓ | ✓ | — | 75% |

## Detalle

### agenda — 100%

- ✓ **Pestañas**: 2 PestanasGoo
- ✓ **Botones**: 88 del kit · 29 <button> propios
- — **Listas**
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 87 usos
- — **Apilado**
- — **Scroll**
- ✓ **Colores**: 48 usos del acento · 14 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ✓ **Estados**: 4
- ✓ **Íconos**: 96 Icono · 2 <svg> propios
- ✓ **Oscuro**: variables del kit
- ✓ **Gráficas 3D**: 1 con 2D · 3D

### apps — 80%

- — **Pestañas**
- ✓ **Botones**: 1 del kit · 3 <button> propios
- — **Listas**
- — **Paginación**
- — **Modales**
- — **Apilado**
- — **Scroll**
- ✓ **Colores**: 0 usos del acento · 0 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ⚠ **Estados**: sin estado vacío / de carga del kit
- ✓ **Íconos**: 6 Icono · 0 <svg> propios
- ✓ **Oscuro**: variables del kit
- — **Gráficas 3D**

### ayuda — 88%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 2 del kit · 0 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 2 usos
- ✓ **Apilado**: 1 página(s)
- — **Scroll**
- ✓ **Colores**: 0 usos del acento · 0 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ⚠ **Estados**: sin estado vacío / de carga del kit
- ✓ **Íconos**: 14 Icono · 0 <svg> propios
- ✓ **Oscuro**: variables del kit
- — **Gráficas 3D**

### basedatos — 86%

- — **Pestañas**
- ✓ **Botones**: 1 del kit · 0 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 3 usos
- ⚠ **Apilado**: sin ck-apilado: basedatos/PaginaBaseDatos.tsx
- — **Scroll**
- ✓ **Colores**: 0 usos del acento · 0 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ✓ **Estados**: 2
- ✓ **Íconos**: 4 Icono · 0 <svg> propios
- ✓ **Oscuro**: variables del kit
- — **Gráficas 3D**

### certificacion — 100%

- — **Pestañas**
- ✓ **Botones**: 5 del kit · 1 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 4 usos
- ✓ **Apilado**: 1 página(s)
- — **Scroll**
- ✓ **Colores**: 1 usos del acento · 0 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 1 @media
- ✓ **Estados**: 5
- ✓ **Íconos**: 7 Icono · 0 <svg> propios
- ✓ **Oscuro**: 6 variables del kit · 0 reglas de oscuro
- — **Gráficas 3D**

### certificados — 92%

- ✓ **Pestañas**: 3 PestanasGoo
- ✓ **Botones**: 57 del kit · 20 <button> propios
- ✓ **Listas**: 3 listas del kit
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 80 usos
- ⚠ **Apilado**: sin ck-apilado: certificados/detalle/PaginaDetalle.tsx
- ✓ **Scroll**: 1 hoja(s) con scroll cuidado
- ✓ **Colores**: 17 usos del acento · 66 colores fijos en TSX
- ✓ **Responsive**: 3 @container · 36 @media
- ✓ **Estados**: 19
- ✓ **Íconos**: 100 Icono · 3 <svg> propios
- ✓ **Oscuro**: 167 variables del kit · 52 reglas de oscuro
- ✓ **Gráficas 3D**: 1 con 2D · 3D

### compras — 100%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 11 del kit · 1 <button> propios
- ✓ **Listas**: 4 listas del kit
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 10 usos
- ✓ **Apilado**: 1 página(s)
- ✓ **Scroll**: 1 hoja(s) con scroll cuidado
- ✓ **Colores**: 6 usos del acento · 1 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 3 @media
- ✓ **Estados**: 20
- ✓ **Íconos**: 17 Icono · 0 <svg> propios
- ✓ **Oscuro**: 15 variables del kit · 1 reglas de oscuro
- — **Gráficas 3D**

### configuracion — 75%

- ✓ **Pestañas**: 3 PestanasGoo
- ✓ **Botones**: 134 del kit · 41 <button> propios
- ⚠ **Listas**: 16 listas del kit y 1 <table> propia(s) (vista previa)
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 102 usos
- ✓ **Apilado**: 2 página(s)
- ✓ **Scroll**: 4 hoja(s) con scroll cuidado
- ✓ **Colores**: 43 usos del acento · 41 colores fijos en TSX
- ✓ **Responsive**: 3 @container · 32 @media
- ✓ **Estados**: 36
- ⚠ **Íconos**: 231 Icono · 7 <svg> propios
- ⚠ **Oscuro**: 233 colores fijos y sin reglas de oscuro
- — **Gráficas 3D**

### consultorio — 100%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 25 del kit · 1 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 18 usos
- — **Apilado**
- — **Scroll**
- ✓ **Colores**: 1 usos del acento · 0 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ✓ **Estados**: 5
- ✓ **Íconos**: 7 Icono · 0 <svg> propios
- ✓ **Oscuro**: variables del kit
- — **Gráficas 3D**

### contabilidad — 100%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 62 del kit · 5 <button> propios
- ✓ **Listas**: 13 listas del kit
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 49 usos
- ✓ **Apilado**: 1 página(s)
- ✓ **Scroll**: 2 hoja(s) con scroll cuidado
- ✓ **Colores**: 33 usos del acento · 1 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 11 @media
- ✓ **Estados**: 63
- ✓ **Íconos**: 54 Icono · 0 <svg> propios
- ✓ **Oscuro**: 77 variables del kit · 6 reglas de oscuro
- — **Gráficas 3D**

### contactos — 100%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 15 del kit · 0 <button> propios
- ✓ **Listas**: 5 listas del kit
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 13 usos
- ✓ **Apilado**: 2 página(s)
- — **Scroll**
- ✓ **Colores**: 8 usos del acento · 0 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 3 @media
- ✓ **Estados**: 17
- ✓ **Íconos**: 14 Icono · 0 <svg> propios
- ✓ **Oscuro**: 12 variables del kit · 0 reglas de oscuro
- — **Gráficas 3D**

### docmed — 82%

- ⚠ **Pestañas**: también hay pestañas propias: docmed/visor/ModalVisor.tsx
- ✓ **Botones**: 35 del kit · 18 <button> propios
- — **Listas**
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 53 usos
- ✓ **Apilado**: 1 página(s)
- ✓ **Scroll**: 3 hoja(s) con scroll cuidado
- ✓ **Colores**: 31 usos del acento · 31 colores fijos en TSX
- ✓ **Responsive**: 2 @container · 15 @media
- ✓ **Estados**: 8
- ✓ **Íconos**: 38 Icono · 2 <svg> propios
- ⚠ **Oscuro**: 57 colores fijos y sin reglas de oscuro
- — **Gráficas 3D**

### empresas — 100%

- ✓ **Pestañas**: 2 PestanasGoo
- ✓ **Botones**: 81 del kit · 7 <button> propios
- — **Listas**
- ✓ **Paginación**: 2 Paginacion
- ✓ **Modales**: 62 usos
- ✓ **Apilado**: 2 página(s)
- — **Scroll**
- ✓ **Colores**: 2 usos del acento · 6 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ✓ **Estados**: 33
- ✓ **Íconos**: 36 Icono · 0 <svg> propios
- ✓ **Oscuro**: variables del kit
- ✓ **Gráficas 3D**: 1 con 2D · 3D

### evaluaciones — 85%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 122 del kit · 41 <button> propios
- ⚠ **Listas**: 3 listas del kit y 1 <table> propia(s) (vista previa)
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 75 usos
- ⚠ **Apilado**: sin ck-apilado: evaluaciones/form/PaginaFormEval.tsx
- ✓ **Scroll**: 3 hoja(s) con scroll cuidado
- ✓ **Colores**: 90 usos del acento · 98 colores fijos en TSX
- ✓ **Responsive**: 10 @container · 24 @media
- ✓ **Estados**: 36
- ✓ **Íconos**: 167 Icono · 1 <svg> propios
- ✓ **Oscuro**: 378 variables del kit · 33 reglas de oscuro
- ✓ **Gráficas 3D**: 1 con 2D · 3D

### gastoexpress — 100%

- — **Pestañas**
- ✓ **Botones**: 12 del kit · 11 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 18 usos
- ✓ **Apilado**: 1 página(s)
- — **Scroll**
- ✓ **Colores**: 31 usos del acento · 0 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 6 @media
- ✓ **Estados**: 8
- ✓ **Íconos**: 24 Icono · 0 <svg> propios
- ✓ **Oscuro**: 52 variables del kit · 2 reglas de oscuro
- — **Gráficas 3D**

### historia — 85%

- ⚠ **Pestañas**: también hay pestañas propias: historia/PaginaHistoria.tsx
- ✓ **Botones**: 80 del kit · 20 <button> propios
- ✓ **Listas**: 4 listas del kit
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 68 usos
- ⚠ **Apilado**: sin ck-apilado: historia/expediente/PaginaExpediente.tsx
- ✓ **Scroll**: 3 hoja(s) con scroll cuidado
- ✓ **Colores**: 51 usos del acento · 30 colores fijos en TSX
- ✓ **Responsive**: 1 @container · 7 @media
- ✓ **Estados**: 11
- ✓ **Íconos**: 126 Icono · 0 <svg> propios
- ✓ **Oscuro**: 195 variables del kit · 13 reglas de oscuro
- ✓ **Gráficas 3D**: 1 con 2D · 3D

### inicio — 100%

- ✓ **Pestañas**: 3 PestanasGoo
- ✓ **Botones**: 24 del kit · 3 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 15 usos
- — **Apilado**
- — **Scroll**
- ✓ **Colores**: 13 usos del acento · 1 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ✓ **Estados**: 3
- ✓ **Íconos**: 32 Icono · 4 <svg> propios
- ✓ **Oscuro**: variables del kit
- ✓ **Gráficas 3D**: 9 con 2D · 3D

### inventario — 100%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 82 del kit · 9 <button> propios
- ✓ **Listas**: 6 listas del kit
- ✓ **Paginación**: 2 Paginacion
- ✓ **Modales**: 78 usos
- ✓ **Apilado**: 1 página(s)
- ✓ **Scroll**: 3 hoja(s) con scroll cuidado
- ✓ **Colores**: 17 usos del acento · 101 colores fijos en TSX
- ✓ **Responsive**: 1 @container · 17 @media
- ✓ **Estados**: 38
- ✓ **Íconos**: 59 Icono · 0 <svg> propios
- ✓ **Oscuro**: 99 variables del kit · 5 reglas de oscuro
- ✓ **Gráficas 3D**: 2 con 2D · 3D

### items — 100%

- ✓ **Pestañas**: 2 PestanasGoo
- ✓ **Botones**: 63 del kit · 10 <button> propios
- ✓ **Listas**: 4 listas del kit
- ✓ **Paginación**: 3 Paginacion
- ✓ **Modales**: 57 usos
- ✓ **Apilado**: 3 página(s)
- ✓ **Scroll**: 1 hoja(s) con scroll cuidado
- ✓ **Colores**: 31 usos del acento · 29 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 10 @media
- ✓ **Estados**: 21
- ✓ **Íconos**: 57 Icono · 0 <svg> propios
- ✓ **Oscuro**: 123 variables del kit · 0 reglas de oscuro
- — **Gráficas 3D**

### legal — 80%

- ✓ **Pestañas**: 1 PestanasGoo
- — **Botones**
- — **Listas**
- — **Paginación**
- — **Modales**
- — **Apilado**
- — **Scroll**
- ✓ **Colores**: 0 usos del acento · 0 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ⚠ **Estados**: sin estado vacío / de carga del kit
- ✓ **Íconos**: 3 Icono · 0 <svg> propios
- ✓ **Oscuro**: variables del kit
- — **Gráficas 3D**

### medicolegal — 77%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 49 del kit · 47 <button> propios
- ✓ **Listas**: 3 listas del kit
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 52 usos
- ⚠ **Apilado**: sin ck-apilado: medicolegal/firma/PaginaFirma.tsx
- ⚠ **Scroll**: barra nativa posible en editor.css, sello.css, plantillas-1.css
- ✓ **Colores**: 116 usos del acento · 50 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 81 @media
- ✓ **Estados**: 29
- ⚠ **Íconos**: 116 Icono · 9 <svg> propios
- ✓ **Oscuro**: 306 variables del kit · 60 reglas de oscuro
- ✓ **Gráficas 3D**: 1 con 2D · 3D

### medicos — 83%

- ✓ **Pestañas**: 2 PestanasGoo
- ✓ **Botones**: 44 del kit · 5 <button> propios
- ⚠ **Listas**: 4 listas del kit y 6 <table> propia(s) (vista previa)
- ✓ **Paginación**: 2 Paginacion
- ✓ **Modales**: 37 usos
- ⚠ **Apilado**: sin ck-apilado: medicos/PaginaMedicos.tsx, medicos/SinPerfil.tsx, medicos/ficha/PaginaMedico.tsx
- — **Scroll**
- ✓ **Colores**: 40 usos del acento · 8 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 5 @media
- ✓ **Estados**: 23
- ✓ **Íconos**: 50 Icono · 0 <svg> propios
- ✓ **Oscuro**: 70 variables del kit · 6 reglas de oscuro
- ✓ **Gráficas 3D**: 2 con 2D · 3D

### mis-honorarios — 100%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 9 del kit · 0 <button> propios
- — **Listas**
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 8 usos
- ✓ **Apilado**: 1 página(s)
- — **Scroll**
- ✓ **Colores**: 0 usos del acento · 0 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ✓ **Estados**: 12
- ✓ **Íconos**: 1 Icono · 0 <svg> propios
- ✓ **Oscuro**: variables del kit
- — **Gráficas 3D**

### nomina — 90%

- ✓ **Pestañas**: 3 PestanasGoo
- ✓ **Botones**: 214 del kit · 1 <button> propios
- ⚠ **Listas**: 0 listas del kit y 2 <table> propia(s) (vista previa)
- ✓ **Paginación**: 5 Paginacion
- ✓ **Modales**: 181 usos
- — **Apilado**
- — **Scroll**
- ✓ **Colores**: 7 usos del acento · 16 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ✓ **Estados**: 98
- ✓ **Íconos**: 39 Icono · 0 <svg> propios
- ✓ **Oscuro**: variables del kit
- ✓ **Gráficas 3D**: 3 con 2D · 3D

### notas — 75%

- — **Pestañas**
- ✓ **Botones**: 49 del kit · 20 <button> propios
- ⚠ **Listas**: 3 listas del kit y 1 <table> propia(s) (vista previa)
- ✓ **Paginación**: 2 Paginacion
- ✓ **Modales**: 40 usos
- ✓ **Apilado**: 3 página(s)
- ⚠ **Scroll**: barra nativa posible en notas-2.css
- ✓ **Colores**: 32 usos del acento · 24 colores fijos en TSX
- ✓ **Responsive**: 1 @container · 18 @media
- ✓ **Estados**: 26
- ✓ **Íconos**: 77 Icono · 1 <svg> propios
- ⚠ **Oscuro**: 50 colores fijos y sin reglas de oscuro
- ✓ **Gráficas 3D**: 1 con 2D · 3D

### pacientes — 85%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 65 del kit · 25 <button> propios
- ✓ **Listas**: 3 listas del kit
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 40 usos
- ⚠ **Apilado**: sin ck-apilado: pacientes/PaginaPacientes.tsx, pacientes/form/PaginaFormPaciente.tsx
- ⚠ **Scroll**: barra nativa posible en pacientes-alta.css
- ✓ **Colores**: 152 usos del acento · 60 colores fijos en TSX
- ✓ **Responsive**: 1 @container · 53 @media
- ✓ **Estados**: 13
- ✓ **Íconos**: 149 Icono · 2 <svg> propios
- ✓ **Oscuro**: 456 variables del kit · 38 reglas de oscuro
- ✓ **Gráficas 3D**: 1 con 2D · 3D

### pacs — 91%

- ✓ **Pestañas**: 2 PestanasGoo
- ✓ **Botones**: 187 del kit · 59 <button> propios
- ✓ **Listas**: 6 listas del kit
- ✓ **Paginación**: 2 Paginacion
- ✓ **Modales**: 175 usos
- ✓ **Apilado**: 10 página(s)
- — **Scroll**
- ✓ **Colores**: 63 usos del acento · 59 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ✓ **Estados**: 20
- ⚠ **Íconos**: 126 Icono · 8 <svg> propios
- ✓ **Oscuro**: variables del kit
- ✓ **Gráficas 3D**: 2 con 2D · 3D

### perfil — 90%

- ✓ **Pestañas**: 2 PestanasGoo
- ✓ **Botones**: 51 del kit · 2 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 24 usos
- ⚠ **Apilado**: sin ck-apilado: perfil/PaginaPerfil.tsx, perfil/admin/PaginaUsuario.tsx
- ✓ **Scroll**: 1 hoja(s) con scroll cuidado
- ✓ **Colores**: 16 usos del acento · 16 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 10 @media
- ✓ **Estados**: 9
- ✓ **Íconos**: 46 Icono · 1 <svg> propios
- ✓ **Oscuro**: 55 variables del kit · 2 reglas de oscuro
- — **Gráficas 3D**

### plantillas — 100%

- ✓ **Pestañas**: 2 PestanasGoo
- ✓ **Botones**: 30 del kit · 8 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 34 usos
- ✓ **Apilado**: 1 página(s)
- ✓ **Scroll**: 1 hoja(s) con scroll cuidado
- ✓ **Colores**: 19 usos del acento · 21 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 8 @media
- ✓ **Estados**: 10
- ✓ **Íconos**: 25 Icono · 0 <svg> propios
- ✓ **Oscuro**: 83 variables del kit · 0 reglas de oscuro
- — **Gráficas 3D**

### ponchar — 100%

- — **Pestañas**
- ✓ **Botones**: 15 del kit · 0 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 19 usos
- ✓ **Apilado**: 2 página(s)
- — **Scroll**
- ✓ **Colores**: 0 usos del acento · 0 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ✓ **Estados**: 3
- ✓ **Íconos**: 8 Icono · 0 <svg> propios
- ✓ **Oscuro**: variables del kit
- — **Gráficas 3D**

### portal — 75%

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
- ✓ **Íconos**: 5 Icono · 0 <svg> propios
- ✓ **Oscuro**: variables del kit
- — **Gráficas 3D**

### pos — 100%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 38 del kit · 15 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 36 usos
- — **Apilado**
- ✓ **Scroll**: 1 hoja(s) con scroll cuidado
- ✓ **Colores**: 15 usos del acento · 0 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 6 @media
- ✓ **Estados**: 2
- ✓ **Íconos**: 25 Icono · 0 <svg> propios
- ✓ **Oscuro**: 98 variables del kit · 1 reglas de oscuro
- — **Gráficas 3D**

### reporte-salud — 91%

- — **Pestañas**
- ✓ **Botones**: 29 del kit · 16 <button> propios
- ⚠ **Listas**: 6 listas del kit y 1 <table> propia(s) (vista previa)
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 21 usos
- ✓ **Apilado**: 1 página(s)
- — **Scroll**
- ✓ **Colores**: 24 usos del acento · 57 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 10 @media
- ✓ **Estados**: 15
- ✓ **Íconos**: 57 Icono · 0 <svg> propios
- ✓ **Oscuro**: 75 variables del kit · 0 reglas de oscuro
- ✓ **Gráficas 3D**: 1 con 2D · 3D

### reportes — 100%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 29 del kit · 5 <button> propios
- ✓ **Listas**: 10 listas del kit
- — **Paginación**
- ✓ **Modales**: 6 usos
- — **Apilado**
- — **Scroll**
- ✓ **Colores**: 12 usos del acento · 22 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ✓ **Estados**: 20
- ✓ **Íconos**: 57 Icono · 0 <svg> propios
- ✓ **Oscuro**: variables del kit
- ✓ **Gráficas 3D**: 8 con 2D · 3D

### reservar — 83%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 0 del kit · 1 <button> propios
- — **Listas**
- — **Paginación**
- — **Modales**
- — **Apilado**
- — **Scroll**
- ✓ **Colores**: 8 usos del acento · 0 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ⚠ **Estados**: sin estado vacío / de carga del kit
- ✓ **Íconos**: 28 Icono · 0 <svg> propios
- ✓ **Oscuro**: variables del kit
- — **Gráficas 3D**

### seguros — 100%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 27 del kit · 0 <button> propios
- ✓ **Listas**: 3 listas del kit
- — **Paginación**
- ✓ **Modales**: 19 usos
- ✓ **Apilado**: 1 página(s)
- — **Scroll**
- ✓ **Colores**: 5 usos del acento · 0 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 1 @media
- ✓ **Estados**: 21
- ✓ **Íconos**: 16 Icono · 0 <svg> propios
- ✓ **Oscuro**: 13 variables del kit · 0 reglas de oscuro
- — **Gráficas 3D**

### tareas — 100%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 14 del kit · 12 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 29 usos
- — **Apilado**
- — **Scroll**
- ✓ **Colores**: 9 usos del acento · 0 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ✓ **Estados**: 1
- ✓ **Íconos**: 7 Icono · 4 <svg> propios
- ✓ **Oscuro**: variables del kit
- — **Gráficas 3D**

### tesoreria — 100%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 50 del kit · 1 <button> propios
- ✓ **Listas**: 12 listas del kit
- ✓ **Paginación**: 2 Paginacion
- ✓ **Modales**: 31 usos
- ✓ **Apilado**: 3 página(s)
- — **Scroll**
- ✓ **Colores**: 13 usos del acento · 0 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 11 @media
- ✓ **Estados**: 41
- ✓ **Íconos**: 34 Icono · 0 <svg> propios
- ✓ **Oscuro**: 36 variables del kit · 2 reglas de oscuro
- — **Gráficas 3D**

### usuarios — 90%

- ⚠ **Pestañas**: también hay pestañas propias: usuarios/Plantillas.tsx
- ✓ **Botones**: 25 del kit · 3 <button> propios
- ✓ **Listas**: 2 listas del kit
- — **Paginación**
- ✓ **Modales**: 42 usos
- ✓ **Apilado**: 1 página(s)
- — **Scroll**
- ✓ **Colores**: 13 usos del acento · 12 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 6 @media
- ✓ **Estados**: 12
- ✓ **Íconos**: 30 Icono · 1 <svg> propios
- ✓ **Oscuro**: 53 variables del kit · 4 reglas de oscuro
- — **Gráficas 3D**

### vademecum — 92%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 22 del kit · 5 <button> propios
- ⚠ **Listas**: 0 listas del kit y 1 <table> propia(s) (vista previa)
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 19 usos
- ✓ **Apilado**: 1 página(s)
- ✓ **Scroll**: 2 hoja(s) con scroll cuidado
- ✓ **Colores**: 21 usos del acento · 39 colores fijos en TSX
- ✓ **Responsive**: 2 @container · 8 @media
- ✓ **Estados**: 4
- ✓ **Íconos**: 35 Icono · 0 <svg> propios
- ✓ **Oscuro**: 84 variables del kit · 0 reglas de oscuro
- — **Gráficas 3D**

### validar — 75%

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
- — **Gráficas 3D**

### ventas — 100%

- ✓ **Pestañas**: 2 PestanasGoo
- ✓ **Botones**: 74 del kit · 3 <button> propios
- ✓ **Listas**: 14 listas del kit
- ✓ **Paginación**: 1 Paginacion
- ✓ **Modales**: 48 usos
- ✓ **Apilado**: 4 página(s)
- ✓ **Scroll**: 1 hoja(s) con scroll cuidado
- ✓ **Colores**: 17 usos del acento · 5 colores fijos en TSX
- ✓ **Responsive**: 1 @container · 11 @media
- ✓ **Estados**: 27
- ✓ **Íconos**: 63 Icono · 2 <svg> propios
- ✓ **Oscuro**: 52 variables del kit · 0 reglas de oscuro
- — **Gráficas 3D**

### marco/apps — 83%

- — **Pestañas**
- ✓ **Botones**: 0 del kit · 2 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 1 usos
- — **Apilado**
- — **Scroll**
- ✓ **Colores**: 0 usos del acento · 0 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ⚠ **Estados**: sin estado vacío / de carga del kit
- ✓ **Íconos**: 0 Icono · 0 <svg> propios
- ✓ **Oscuro**: variables del kit
- — **Gráficas 3D**

### marco/barra — 80%

- — **Pestañas**
- ✓ **Botones**: 0 del kit · 4 <button> propios
- — **Listas**
- — **Paginación**
- — **Modales**
- — **Apilado**
- — **Scroll**
- ✓ **Colores**: 42 usos del acento · 0 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ⚠ **Estados**: sin estado vacío / de carga del kit
- ✓ **Íconos**: 7 Icono · 2 <svg> propios
- ✓ **Oscuro**: variables del kit
- — **Gráficas 3D**

### marco/cuenta — 80%

- — **Pestañas**
- ✓ **Botones**: 0 del kit · 6 <button> propios
- — **Listas**
- — **Paginación**
- — **Modales**
- — **Apilado**
- — **Scroll**
- ✓ **Colores**: 5 usos del acento · 0 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ⚠ **Estados**: sin estado vacío / de carga del kit
- ✓ **Íconos**: 6 Icono · 0 <svg> propios
- ✓ **Oscuro**: variables del kit
- — **Gráficas 3D**

### marco/encabezado — 86%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 1 del kit · 7 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 3 usos
- — **Apilado**
- — **Scroll**
- ✓ **Colores**: 8 usos del acento · 0 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ⚠ **Estados**: sin estado vacío / de carga del kit
- ✓ **Íconos**: 11 Icono · 0 <svg> propios
- ✓ **Oscuro**: variables del kit
- — **Gráficas 3D**

### marco/legal — 80%

- — **Pestañas**
- ✓ **Botones**: 2 del kit · 0 <button> propios
- — **Listas**
- — **Paginación**
- — **Modales**
- — **Apilado**
- — **Scroll**
- ✓ **Colores**: 0 usos del acento · 0 colores fijos en TSX
- — **Responsive**: usa solo el kit
- ⚠ **Estados**: sin estado vacío / de carga del kit
- ✓ **Íconos**: 1 Icono · 0 <svg> propios
- ✓ **Oscuro**: variables del kit
- — **Gráficas 3D**

### marco/personalizar — 88%

- ✓ **Pestañas**: 1 PestanasGoo
- ✓ **Botones**: 26 del kit · 4 <button> propios
- — **Listas**
- — **Paginación**
- ✓ **Modales**: 13 usos
- — **Apilado**
- — **Scroll**
- ✓ **Colores**: 16 usos del acento · 69 colores fijos en TSX
- ✓ **Responsive**: 0 @container · 1 @media
- ⚠ **Estados**: sin estado vacío / de carga del kit
- ✓ **Íconos**: 23 Icono · 1 <svg> propios
- ✓ **Oscuro**: 2 variables del kit · 0 reglas de oscuro
- — **Gráficas 3D**

### marco/red — 75%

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
- — **Gráficas 3D**
