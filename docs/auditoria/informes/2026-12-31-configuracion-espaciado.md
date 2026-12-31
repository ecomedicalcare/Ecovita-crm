# Auditoría de estilo, márgenes, scroll y espaciado · Configuración (31-dic-2026)

Pedido de Carlos: «auditoría de style, márgenes, scroll, espaciado al módulo de configuraciones». Se midió contra
`docs/reglas-espaciado.md` (E1–E5, T1–T5), las reglas de diseño de `CLAUDE.md` y el kit.

**Cómo se midió.** CRM local con datos ficticios (`tools/auditoria/levantar.sh`). Un script de Playwright abrió el
centro y las 35 secciones de las 9 áreas a 390, 768 y 1440 px (238 vistas en total). Midió el desborde de la página, el
scroll (anidado, barra nativa, filas deslizables), el texto cortado, el relleno y el radio de las tarjetas, las
separaciones (normalizadas a la letra raíz, que es 16 px a 390 y 14 px a 1440), los márgenes y los botones táctiles.
Además se leyeron los 115 archivos TSX del módulo, se probó cada enlace de los índices de sección y se tomaron
capturas en claro y oscuro. Las capturas están en `/mnt/project-files/configuracion-espaciado/` (no se suben al repo).

## Puntaje: 74 / 100

| Área | Nota | Resumen |
|---|---|---|
| Márgenes y alineación | 95 | Un solo margen en todas las vistas; nada se sale de la página a 390, 768 ni 1440. |
| Scroll | 62 | Sin scroll anidado ni barras gruesas, pero los índices de sección tapan el título, se cortan sin aviso y reservan 480 px de más. |
| Espaciado (escala 8/16/24) | 64 | 143 medidas fuera de escala en el código; el aire entre tarjetas es menor que el de adentro. |
| Tarjetas (relleno y radio) | 72 | Rellenos desiguales en filas y burbujas; radios interiores iguales o mayores que el de la tarjeta. |
| Estilo | 78 | CSS viejo en cero y sin valores arbitrarios; un botón de estado pintado como acción principal y cajas dentro de cajas. |
| Táctil y texto cortado | 76 | 19 controles de menos de 44 px en el celular; 4 textos cortados. |

## Lo que está bien (no tocar)
- **Cero desborde:** ninguna de las 238 vistas ensancha la página.
- **Cero scroll anidado:** no hay un scroll vertical dentro de otro. Las listas con alto máximo (Permisos, Inventario) usan la barra fina del kit.
- **Un solo margen (E3):** todos los bloques del panel empiezan en la misma línea, en las 3 medidas.
- **CSS viejo:** `npm run css-tope` sin subir, sin valores arbitrarios `x-[..]`. Los 32 `style={{}}` solo pasan variables (`--k`, `--p`) o medidas en mm del usuario.
- **Pestañas:** `PestanasGoo` con 3 o más secciones y `Alternar` con 2 (Comunicaciones), como pide la regla.

## Hallazgos

### Scroll
| ID | Gravedad | Qué pasa | Dónde | Arreglo propuesto |
|---|---|---|---|---|
| SCR-01 | Importante | Al tocar un enlace del índice de secciones, el título de la tarjeta queda **debajo** de la barra superior y del índice (medido: queda en y = 0 y el índice termina en y = 111). | Comunicaciones (12 enlaces), Certificados, Evaluaciones, Documentos legales, PACS. Horarios está bien porque tiene `scroll-mt-34`. | Poner el margen de scroll en una clase común (`DESTINO_SECCION` en `clases.ts`) y usarla en cada tarjeta enlazada. |
| SCR-02 | Importante | El índice se corta a la mitad de un enlace sin desvanecido ni flecha, así que no se nota que se puede deslizar. | Horarios y Documentos legales a 390; Comunicaciones también a 1440 («En…» cortado). | Usar el aviso de scroll del kit (`07-scroll-hint` / `Deslizable`) en `NAV_SECCIONES`. |
| SCR-03 | Mejora | El índice y el «de un vistazo» están dentro de `bloques-diferidos`, que reserva 30rem (480 px) por bloque hasta que se ve. El índice mide unos 56 px: la barra de scroll cambia de largo al bajar y en la captura de página completa queda un hueco de 480 px. | Todas las secciones con índice. | Marcar el índice y el vistazo con `data-sin-diferir` (ya existe en la regla). |
| SCR-04 | Mejora | En el celular el índice se pega a 72 px y la barra superior termina un poco antes: en la captura se ve pasar el contenido por una franja fina entre los dos. | Horarios, Legales y las demás con índice a 390. | Pegar el índice al borde inferior real de la barra (token de alto de la barra) en vez de `top-18`. |

### Espaciado (E1, E2)
| ID | Gravedad | Qué pasa | Dónde | Arreglo propuesto |
|---|---|---|---|---|
| ESP-01 | Importante | **El aire está invertido:** dentro de cada tarjeta los grupos van a 24 px (`Tarjeta` usa `gap-6`), pero entre una tarjeta y la siguiente solo hay 16 px (`gap-4` del panel). La regla E2 pide 24 entre grupos, así que las tarjetas se ven más pegadas entre sí que sus partes. | Todas las secciones (`PaginaArea.tsx`, el `tabpanel`). | `gap-6` (o `ck-apilado`) en el panel. Es una línea. |
| ESP-02 | Importante | **143 medidas fuera de la escala** 8/16/24 en el código. Las que más se repiten: `gap-1.5` (28), `px-3` (25), `gap-3` (19), `gap-0.5` (14), `mt-0.5` (8), `py-3` (6), `p-1.5` (5) y `gap-2.5` (4). En vivo salen como separaciones de 6, 10 y 12 px. | Las peores: Comunicaciones, Horarios, Bitácora, Comprobantes y el Monitor de seguridad; por archivo, `Legales`, `MonitorSeg`, `Evaluaciones`, `Certificados`, `Correos`, `Semana`, `FacturacionElectronica`. | Pasarlas a 8/16/24 (4 solo para ajustes ópticos de íconos), por archivo, con antes/después. |

### Tarjetas (E4, T2, T4)
| ID | Gravedad | Qué pasa | Dónde | Arreglo propuesto |
|---|---|---|---|---|
| TAR-01 | Mejora | Relleno distinto arriba y a los lados (8/12, 12/16). | Filas de plantillas de Documentos legales, burbuja «Así lo recibe» de WhatsApp, fila del certificado `CERT-…`. | El mismo relleno en los 4 lados (`p-2` o `p-4`). |
| TAR-02 | Mejora | Cajas con el **mismo radio** que la tarjeta que las contiene (16 dentro de 16), y 43 usos de `rounded-xl`/`2xl`/`3xl` dentro de tarjetas (24 px dentro de 16 px: el de adentro queda más redondo que el de afuera). | Vistazo de Documentos legales e Inventario, «Mostrar sello» en Firma, avisos de Nómina › Banco, íconos de Bitácora, serie de comprobantes. | Interior un escalón menor: `rounded-md` (8) dentro de la tarjeta (16), con los radios de `tokens-linea.css`. |

### Estilo y composición
| ID | Gravedad | Qué pasa | Dónde | Arreglo propuesto |
|---|---|---|---|---|
| EST-01 | Importante | El botón del canal «Correo · Sin configurar» va **relleno de naranja saturado**: es lo más llamativo de la pantalla, en claro y en oscuro, aunque es un aviso y no una acción (T5). | Comunicaciones › Notificaciones, vistazo. | Botón con borde como los demás canales y la insignia «Sin configurar» en ámbar. |
| EST-02 | Mejora | **Caja dentro de caja:** la celda principal del vistazo lleva una tarjeta blanca con borde adentro. | Documentos legales e Inventario. | Quitar la caja interior; el texto va directo sobre el tinte, como en Mi empresa. |
| EST-03 | Mejora | Celda del vistazo estirada: «Viaje del paciente · 4 de 9» mide lo mismo que la de Canales y deja unos 200 px vacíos a 1440. | Comunicaciones. | `items-start` en el vistazo, o pasar Canales a su propia fila. |

### Táctil y texto (E5 y «nada cortado»)
| ID | Gravedad | Qué pasa | Dónde | Arreglo propuesto |
|---|---|---|---|---|
| TAC-01 | Importante | 19 controles de **menos de 44 px** en el celular. | Filtros por tabla de Bitácora (8 de 28 px), selector de color de Documentos legales (7 de 32 px), nombres de perfil en «Avisos al administrador» (3 enlaces de 18 px), casilla de Ponche (16 px). | `pointer-coarse:` a 48 px de alto (o un área táctil mayor) con 8 px entre ellos. |
| TXT-01 | Mejora | Texto cortado. | Compras: «02 · Gastos por trabajos, sumi…» cortado de golpe, sin puntos suspensivos, a 390 y 768. Comunicaciones: «Faltan datos» con puntos a 768. Permisos: nombres de módulo cortados a 768. Horarios: «8:00 – 1:00» en la barra a 390. | Dejar que pase a dos líneas (`wrap-anywhere` / `line-clamp-2`) o mostrar el texto completo debajo. |
| TXT-02 | Mejora | Textos. | En el celular, Documentos legales dice «la hoja de la derecha», pero ahí la hoja queda debajo. | Decir «la vista previa». |

### Fuera del módulo (no se cuenta en la nota)
- En el celular quedan unos 60 px vacíos entre la barra superior y el subtítulo, porque el `h1` está oculto. Pasa igual en Contactos, así que es del marco (`CabeceraPagina`), no de Configuración.
- El desborde de 4 px a 240 px que se anotó el 26-dic sigue siendo del marco.
- En el celular, el encabezado corta «Comunicaciones» sin puntos suspensivos (se lee «Comunicacion»): es del marco.
- El valor elegido de `components/ui/select.tsx` se corta de golpe (`line-clamp-1` no funciona junto con `flex`). Pasa en
  Compras, pero es de la pieza común y se arregla en el kit, no aquí.

## Tandas propuestas
- **S (rápida, ~1 h):** ESP-01, SCR-01, SCR-03, EST-01, TXT-02. Son 5 arreglos en pocas líneas, y se notan en todas las secciones.
- **M (~2 h):** SCR-02, SCR-04, TAC-01, TXT-01, EST-02, EST-03.
- **L (por archivo, ~4 h):** ESP-02 y TAR-01/TAR-02. Son las 143 medidas fuera de escala y los radios, con antes/después por área.

Cada tanda cierra con `guardian-espaciado`, capturas a 390/768/1440 en claro y oscuro y `npm run verificar`.

## Aplicado en esta ronda (31-dic-2026)
Con la aprobación permanente de Carlos (25-dic) se aplicaron las tres tandas en el mismo PR:
- **S:** ESP-01 (24 px entre tarjetas), SCR-01 (`DESTINO`: toda tarjeta con `id` lleva `scroll-mt-34`; medido, el título
  queda en y = 119 con el índice terminando en 111), SCR-03 (`data-sin-diferir` en los 6 índices), EST-01 (aviso suave)
  y TXT-02.
- **M:** TAC-01 (filas de `ListaBarras` del kit a 44 px en táctil, muestras de color a 48 px y enlaces del índice a 48 px),
  TXT-01 (insignia del proveedor sin encoger, nombres de Permisos en varias líneas), EST-02 (sin caja interior en Legales,
  Inventario y PACS) y EST-03.
- **L:** 175 medidas pasadas a 8/16/24 y radios interiores a `rounded-md`, en 47 archivos. Las celdas del vistazo y las
  tarjetas del centro pasan a `rounded-lg`, que es el radio del kit.
- **Correcciones al informe:** SCR-02 ya estaba resuelto, porque `Deslizable` desvanece el borde del índice. SCR-04 es
  como está diseñado: la barra flota con aire alrededor en todo el CRM.
- **Pasada de `guardian-espaciado`:** se aplicaron 9 de sus 10 puntos. Queda la lista «Horas exactas por día» de
  Horarios, que es una caja dentro de la tarjeta; la reorganización va aparte con antes/después.
- **Excepciones a propósito:** las barras de la semana de Horarios, las fichas tipo insignia (`FICHA`, `MONO`, `SERIE`), la
  hoja de ejemplo de Firma (simula márgenes de papel) y el teléfono de muestra de Legales.
- **Segunda vuelta (31-dic, «procede» de Carlos):** la tabla «Horas exactas por día» usa `Lista plana`, una opción nueva del kit
  que pone la tabla sin su propia caja. El valor elegido de `components/ui/select.tsx` termina en «…» en vez de cortarse.
