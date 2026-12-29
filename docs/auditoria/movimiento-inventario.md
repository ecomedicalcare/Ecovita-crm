# Inventario de movimiento de Ecognia

Generado por `node tools/auditoria/movimiento-inventario.mjs --md` (ronda mov-0 de
`docs/plan-auditoria-estilo-movimiento.md`). Lee el código, no el navegador: lo que corre de verdad en cada pantalla está
en `docs/auditoria/movimiento-navegador.md`. No se edita a mano.

## Contadores

| Contador | Hoy |
|---|---|
| `@keyframes` en total | 169 |
| `@keyframes` en hojas de módulo (MOV-11) | 106 |
| Animaciones infinitas (MOV-7) | 25 |
| Duraciones escritas a mano (MOV-1) | 294 |
| Duraciones distintas | 48 |
| `transition-all` / `transition: all` (MOV-3) | 40 |
| Transiciones de tamaño o posición (MOV-3) | 8 |
| Animaciones de JS que no miran `sinMovimiento()` (MOV-6) | 3 |
| Usos de `--ck-dur-*` / `--ck-ease` (sube = bien) | 31 |

Duraciones escritas a mano, de la más usada a la menos: 200 ms (81), 300 ms (52), 250 ms (34), 150 ms (31), 400 ms (17), 500 ms (17), 350 ms (15), 280 ms (10), 0.01 ms (10), 180 ms (7), 320 ms (6), 450 ms (6), 550 ms (6), 700 ms (6), 2000 ms (6), 220 ms (5), 600 ms (5), 900 ms (5), 1000 ms (5), 1200 ms (5), 120 ms (4), 1600 ms (4), 160 ms (3), 380 ms (3), 650 ms (3), 2400 ms (3), 2600 ms (3), 38000 ms (3), 100 ms (2), 140 ms (2), 800 ms (2), 46000 ms (2), 52000 ms (2), 80 ms (1), 170 ms (1), 360 ms (1), 520 ms (1), 620 ms (1), 640 ms (1), 1100 ms (1), 1400 ms (1), 2200 ms (1), 3200 ms (1), 4000 ms (1), 6000 ms (1), 26000 ms (1), 58000 ms (1), 64000 ms (1).

## Por dueño

Lo que anima el CSS lo apagan las reglas globales de Movimiento apagado (`41-shell-v2.css`) y de reducir movimiento
(`11-animations.css`). «JS sin guarda» = `element.animate()` en un archivo que no mira `sinMovimiento()`: eso no lo
apaga ninguna regla global.

| Dueño | keyframes | infinitas | a mano | all | tamaño/posición | animate-* | JS sin guarda |
|---|---|---|---|---|---|---|---|
| kit | 59 | 9 | 64 | 0 | 4 | 65 | 0 |
| marco | 4 | 0 | 51 | 1 | 0 | 16 | 0 |
| modulo:acceso | 7 | 0 | 0 | 0 | 0 | 0 | 0 |
| modulo:agenda | 29 | 8 | 60 | 4 | 2 | 23 | 0 |
| modulo:apps | 0 | 0 | 1 | 0 | 0 | 1 | 0 |
| modulo:ayuda | 0 | 0 | 2 | 0 | 0 | 0 | 0 |
| modulo:certificados | 2 | 0 | 0 | 1 | 0 | 3 | 0 |
| modulo:configuracion | 1 | 0 | 9 | 6 | 0 | 3 | 0 |
| modulo:consultorio | 0 | 0 | 0 | 0 | 0 | 2 | 0 |
| modulo:dashboard | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| modulo:docmed | 0 | 0 | 0 | 1 | 0 | 2 | 0 |
| modulo:empresas | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| modulo:evaluaciones | 0 | 0 | 0 | 0 | 0 | 2 | 0 |
| modulo:finanzas | 3 | 0 | 0 | 0 | 0 | 0 | 0 |
| modulo:gastoexpress | 0 | 0 | 1 | 0 | 0 | 3 | 0 |
| modulo:historia | 2 | 0 | 0 | 0 | 0 | 16 | 0 |
| modulo:inicio | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| modulo:inventario | 4 | 0 | 0 | 0 | 0 | 2 | 0 |
| modulo:items | 0 | 0 | 7 | 4 | 0 | 5 | 0 |
| modulo:kit | 0 | 0 | 0 | 0 | 0 | 1 | 0 |
| modulo:login | 0 | 0 | 1 | 0 | 0 | 10 | 1 |
| modulo:medicolegal | 26 | 6 | 46 | 4 | 0 | 7 | 0 |
| modulo:medicos | 0 | 0 | 0 | 0 | 0 | 1 | 0 |
| modulo:nomina | 0 | 0 | 0 | 0 | 0 | 1 | 0 |
| modulo:pacientes | 17 | 1 | 8 | 15 | 0 | 26 | 0 |
| modulo:pacs | 5 | 0 | 10 | 0 | 0 | 6 | 0 |
| modulo:perfil | 0 | 0 | 1 | 1 | 0 | 1 | 0 |
| modulo:plantillas | 0 | 0 | 1 | 0 | 0 | 2 | 0 |
| modulo:pos | 2 | 0 | 3 | 0 | 0 | 5 | 0 |
| modulo:reporte-salud | 0 | 0 | 1 | 1 | 0 | 1 | 0 |
| modulo:reservar | 0 | 0 | 2 | 0 | 0 | 3 | 0 |
| modulo:tareas | 7 | 1 | 22 | 1 | 1 | 3 | 2 |
| modulo:tesoreria | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| modulo:usuarios | 0 | 0 | 1 | 1 | 0 | 0 | 0 |
| modulo:vademecum | 0 | 0 | 0 | 0 | 0 | 1 | 0 |
| modulo:ventas | 0 | 0 | 0 | 0 | 1 | 0 | 0 |

## Animaciones infinitas

- `estilos/tokens-agenda-anio.css:57` `agLate 1.6s ease-in-out infinite`
- `estilos/tokens-agenda-tv-fila.css:46` `tv-latido 1.4s ease-out infinite`
- `estilos/tokens-agenda-tv-fila.css:67` `tv-onda 2.4s cubic-bezier(0.2,0.7,0.3,1) infinite`
- `estilos/tokens-agenda-tv-fila.css:152` `tv-campana 2.2s ease-in-out infinite`
- `estilos/tokens-agenda-tv.css:58` `tv-deriva 38s ease-in-out infinite alternate`
- `estilos/tokens-agenda-tv.css:133` `tv-parpadeo 2s steps(1) infinite`
- `estilos/tokens-agenda.css:101` `agArrLate 1s ease-in-out infinite`
- `estilos/tokens-agenda.css:178` `agOnda 2s ease-out infinite`
- `estilos/tokens-medicolegal-kiosco-2.css:41` `dlfFlota 4s ease-in-out infinite`
- `estilos/tokens-medicolegal-kiosco-2.css:78` `dlfGira 0.9s linear infinite`
- `estilos/tokens-medicolegal-kiosco-4.css:12` `dlfLate 2.4s ease-in-out infinite`
- `estilos/tokens-medicolegal-kiosco.css:134` `dlfOnda 1.6s ease-out infinite`
- `estilos/tokens-medicolegal-papel-3.css:49` `dlfLate 2.6s ease-in-out infinite`
- `estilos/tokens-medicolegal-sello.css:81` `dlsLate 2.6s ease-in-out infinite`
- `estilos/tokens-pacientes.css:103` `pac-late 2.4s 1.6s ease-out infinite`
- `estilos/tokens-tareas-semana.css:140` `sm-latido 2s ease-out infinite`
- `kit/estilos/03-ck-base.css:78` `ckPing 2s ease-out infinite`
- `kit/estilos/04-ck-pestanas-tabla.css:84` `ckShimmer 1.2s linear infinite`
- `kit/estilos/ecovita/marca.css:26` `eco-luz-late 3.2s ease-in-out 2s infinite`
- `kit/estilos/global/21-helpers.css:43` `spinner 0.55s linear infinite`
- `kit/estilos/global/22-modern.css:30` `crmFloat 6s ease-in-out infinite`
- `kit/estilos/marco-vidrio/41-shell-v2.css:66` `ecoLoop 46s linear infinite`
- `kit/estilos/marco-vidrio/41-shell-v2.css:70` `ecoStream 26s linear infinite`
- `kit/estilos/marco-vidrio/42-corriente.css:23` `ecoAurora 38s ease-in-out infinite alternate`
- `kit/estilos/marco-vidrio/42-corriente.css:29` `ecoLinea var(--d, 18s) linear infinite`

## Transiciones de tamaño o posición

- `components/ecognia/puente-kit-2.css:32` `transform 0.35s var(--ck-spring),width 0.35s var(--ck-ease)`
- `components/ecognia/puente-kit-3.css:107` `transform 0.35s var(--ck-ease),width 0.35s var(--ck-ease),height 0.35s var(--ck-ease)`
- `estilos/tokens-agenda-arrastre.css:41` `left 0.32s cubic-bezier(0.34,1.56,0.64,1),top 0.32s cubic-bezier(0.34,1.56,0.64,1),width 0.3s,height 0.3s,scale 0.32s,ro`
- `estilos/tokens-agenda-arrastre.css:114` `transform 0.35s cubic-bezier(0.34,1.56,0.64,1),width 0.3s,height 0.3s,background-color 0.15s,color 0.15s,opacity 0.2s`
- `estilos/tokens-tareas-efectos.css:27` `opacity 0.18s,
      transform 0.16s var(--sm-curva),
      width 0.16s var(--sm-curva),
      height 0.16s var(--sm-cur`
- `estilos/tokens-ventas.css:31` `height 0.3s var(--ck-ease)`
- `kit/estilos/03-ck-base.css:97` `width 1s var(--ck-ease)`
- `kit/estilos/04-ck-pestanas-tabla.css:73` `width .9s var(--ck-ease)`

## `transition-all`

- `estilos/tokens-medicolegal-kiosco-3.css:29` 
- `estilos/tokens-medicolegal-kiosco-3.css:47` 
- `estilos/tokens-medicolegal-kiosco.css:170` 
- `estilos/tokens-medicolegal-kiosco.css:173` 
- `marco/barra/Seccion.tsx:126` 
- `modulos/agenda/Pie.tsx:12` 
- `modulos/agenda/vistas/clases.ts:35` 
- `modulos/agenda/vistas/clases.ts:52` 
- `modulos/agenda/vistas/clases.ts:57` 
- `modulos/certificados/Host.tsx:64` 
- `modulos/configuracion/finanzas/PreviaFactura.tsx:91` 
- `modulos/configuracion/hub/ProvRanura.tsx:48` 
- `modulos/configuracion/secciones/Medicos.tsx:35` 
- `modulos/configuracion/secciones/Medicos.tsx:62` 
- `modulos/configuracion/secciones/Medicos.tsx:63` 
- `modulos/configuracion/secciones/PacsFirma.tsx:14` 
- `modulos/docmed/envio/Host.tsx:50` 
- `modulos/items/TablaItems.tsx:107` 
- `modulos/items/arrastre/Dock.tsx:17` 
- `modulos/items/arrastre/Dock.tsx:26` 
- `modulos/items/arrastre/Dock.tsx:32` 
- `modulos/pacientes/FilaPaciente.tsx:73` 
- `modulos/pacientes/Pulso.tsx:88` 
- `modulos/pacientes/Pulso.tsx:91` 
- `modulos/pacientes/Pulso.tsx:104` 
- `modulos/pacientes/ficha/Hero.tsx:36` 
- `modulos/pacientes/ficha/LineaVida.tsx:91` 
- `modulos/pacientes/ficha/Otras.tsx:28` 
- `modulos/pacientes/ficha/piezas.tsx:61` 
- `modulos/pacientes/ficha/piezas.tsx:69` 
- `modulos/pacientes/ficha/piezas.tsx:78` 
- `modulos/pacientes/form/Carnet.tsx:55` 
- `modulos/pacientes/form/Carnet.tsx:85` 
- `modulos/pacientes/form/Carnet.tsx:95` 
- `modulos/pacientes/form/Carnet.tsx:96` 
- `modulos/pacientes/lector/LectorDocumento.tsx:99` 
- `modulos/perfil/seguridad/Chequeo.tsx:40` 
- `modulos/reporte-salud/Pulso.tsx:27` 
- `modulos/tareas/clases.ts:24` 
- `modulos/usuarios/permisos/Area.tsx:84` 

## `@keyframes` de módulo

- `estilos/tokens-acceso.css:19` `entra` (acceso)
- `estilos/tokens-acceso.css:27` `sube` (acceso)
- `estilos/tokens-acceso.css:35` `carga` (acceso)
- `estilos/tokens-acceso.css:50` `tiembla` (acceso)
- `estilos/tokens-acceso.css:64` `hilo` (acceso)
- `estilos/tokens-acceso.css:81` `respira` (acceso)
- `estilos/tokens-acceso.css:92` `late` (acceso)
- `estilos/tokens-agenda-anio.css:59` `agMesSube` (agenda)
- `estilos/tokens-agenda-anio.css:65` `agAnioPasa` (agenda)
- `estilos/tokens-agenda-anio.css:71` `agLate` (agenda)
- `estilos/tokens-agenda-arrastre.css:91` `agArrAnillo` (agenda)
- `estilos/tokens-agenda-arrastre.css:101` `agArrChispa` (agenda)
- `estilos/tokens-agenda-arrastre.css:125` `agZafaSale` (agenda)
- `estilos/tokens-agenda-arrastre.css:130` `agZafaPop` (agenda)
- `estilos/tokens-agenda-cierre.css:106` `agCzEtq` (agenda)
- `estilos/tokens-agenda-cierre.css:112` `agCzCrece` (agenda)
- `estilos/tokens-agenda-cierre.css:117` `agCzSube` (agenda)
- `estilos/tokens-agenda-cierre.css:122` `agCzAsienta` (agenda)
- `estilos/tokens-agenda-cierre.css:127` `agCzCarga` (agenda)
- `estilos/tokens-agenda-cierre.css:150` `agRvEntra6b` (agenda)
- `estilos/tokens-agenda-cierre.css:156` `agRvCarta` (agenda)
- `estilos/tokens-agenda-cierre.css:190` `agTarEntra` (agenda)
- `estilos/tokens-agenda-cierre.css:196` `agTarSube` (agenda)
- `estilos/tokens-agenda-tv-anim.css:2` `tv-entra` (agenda)
- `estilos/tokens-agenda-tv-anim.css:8` `tv-pop` (agenda)
- `estilos/tokens-agenda-tv-anim.css:21` `tv-latido` (agenda)
- `estilos/tokens-agenda-tv-anim.css:29` `tv-onda` (agenda)
- `estilos/tokens-agenda-tv-anim.css:39` `tv-sube` (agenda)
- `estilos/tokens-agenda-tv-anim.css:46` `tv-crece` (agenda)
- `estilos/tokens-agenda-tv-anim.css:51` `tv-aparece` (agenda)
- `estilos/tokens-agenda-tv-anim.css:56` `tv-campana` (agenda)
- `estilos/tokens-agenda-tv.css:184` `tv-deriva` (agenda)
- `estilos/tokens-agenda-tv.css:189` `tv-parpadeo` (agenda)
- `estilos/tokens-agenda.css:103` `agArrLate` (agenda)
- `estilos/tokens-agenda.css:130` `agEntra` (agenda)
- `estilos/tokens-agenda.css:180` `agOnda` (agenda)
- `estilos/tokens-certificados.css:18` `sellar` (certificados)
- `estilos/tokens-certificados.css:35` `sellar-suave` (certificados)
- `estilos/tokens-configuracion.css:93` `latido-cfg` (configuracion)
- `estilos/tokens-dashboard.css:147` `dtvEntra` (dashboard)
- `estilos/tokens-finanzas.css:40` `gx-barrer` (finanzas)
- `estilos/tokens-finanzas.css:48` `gx-onda` (finanzas)
- `estilos/tokens-finanzas.css:58` `gx-latir` (finanzas)
- `estilos/tokens-historia.css:19` `hc-destello` (historia)
- `estilos/tokens-historia.css:27` `hc-gira` (historia)
- `estilos/tokens-inventario.css:74` `it-etiqueta` (inventario)
- `estilos/tokens-inventario.css:82` `it-codigo` (inventario)
- `estilos/tokens-inventario.css:91` `it-recibe` (inventario)
- `estilos/tokens-inventario.css:101` `it-barra` (inventario)
- `estilos/tokens-medicolegal-anim.css:7` `dlfAbre` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:18` `dlfLate` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:28` `dlfTinta` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:39` `dlfOnda` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:48` `dlfAnillo` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:57` `dlfTiembla` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:68` `dlfPaso` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:79` `dlfFlota` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:89` `dlfListoBtn` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:95` `dlfGira` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:101` `dlfSube` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:112` `dlsDibuja` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:118` `dlfTrazo` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:124` `dlfSello` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:135` `dlsLate` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:145` `dlsSella` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:167` `dlsOnda` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:173` `dlsQuita` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:184` `dlsTag` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:198` `dlsTraza` (medicolegal)
- `estilos/tokens-medicolegal-anim.css:204` `dlsTimbre` (medicolegal)
- `estilos/tokens-medicolegal-firmas.css:128` `tinta-dl` (medicolegal)
- `estilos/tokens-medicolegal-firmas.css:133` `tinta-img-dl` (medicolegal)
- `estilos/tokens-medicolegal.css:34` `arena` (medicolegal)
- `estilos/tokens-medicolegal.css:44` `latido` (medicolegal)
- `estilos/tokens-medicolegal.css:53` `sello-dl` (medicolegal)
- `estilos/tokens-pacientes-ficha.css:6` `ficha-alerta` (pacientes)
- `estilos/tokens-pacientes-ficha.css:11` `ficha-destello` (pacientes)
- `estilos/tokens-pacientes-ficha.css:16` `ficha-forma` (pacientes)
- `estilos/tokens-pacientes-form.css:6` `pac-brillo` (pacientes)
- `estilos/tokens-pacientes-lector.css:9` `lec-barre` (pacientes)
- `estilos/tokens-pacientes-lector.css:17` `lec-destello` (pacientes)
- `estilos/tokens-pacientes-lector.css:25` `lec-sello` (pacientes)
- `estilos/tokens-pacientes-lector.css:38` `lec-tiembla` (pacientes)
- `estilos/tokens-pacientes-lector.css:52` `lec-punto` (pacientes)
- `estilos/tokens-pacientes.css:14` `pac-sube` (pacientes)
- `estilos/tokens-pacientes.css:20` `pac-entra` (pacientes)
- `estilos/tokens-pacientes.css:26` `pac-brilla` (pacientes)
- `estilos/tokens-pacientes.css:31` `pac-crece` (pacientes)
- `estilos/tokens-pacientes.css:36` `pac-aparece` (pacientes)
- `estilos/tokens-pacientes.css:42` `pac-dibuja` (pacientes)
- `estilos/tokens-pacientes.css:47` `pac-funde` (pacientes)
- `estilos/tokens-pacientes.css:52` `pac-late` (pacientes)
- `estilos/tokens-pacs-plantillas.css:34` `pacs-entra` (pacs)
- `estilos/tokens-pacs.css:122` `pacs-traga` (pacs)
- `estilos/tokens-pacs.css:136` `pacs-lado-a` (pacs)
- `estilos/tokens-pacs.css:145` `pacs-lado-c` (pacs)
- `estilos/tokens-pacs.css:154` `pacs-cae` (pacs)
- `estilos/tokens-pos.css:21` `pos-entra` (pos)
- `estilos/tokens-pos.css:27` `pos-pop` (pos)
- `estilos/tokens-tareas-anio.css:25` `sm-rango` (tareas)
- `estilos/tokens-tareas-mes.css:192` `smEntra` (tareas)
- `estilos/tokens-tareas-semana.css:148` `sm-latido` (tareas)
- `estilos/tokens-tareas-semana.css:157` `sm-entra` (tareas)
- `estilos/tokens-tareas.css:117` `tarAviso` (tareas)
- `estilos/tokens-tareas.css:123` `tarEntra` (tareas)
- `estilos/tokens-tareas.css:129` `tarLate` (tareas)
