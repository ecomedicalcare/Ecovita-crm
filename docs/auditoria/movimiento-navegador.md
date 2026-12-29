# Movimiento medido en el navegador (1366 px)

Generado por `MD=1 node tools/auditoria/movimiento-navegador.cjs` (ronda mov-0 de `docs/plan-auditoria-estilo-movimiento.md`)
con datos ficticios, tema claro, CPU normal y sin GPU (los milisegundos salen inflados; valen las comparaciones). No se
edita a mano.

- **Rutas medidas:** 45.
- **Al entrar:** 17 animaciones y transiciones de media; la última termina a 6720 ms de media.
- **En reposo (8 s):** 45 rutas con algo animando; 45 con animaciones infinitas; 49 cuadros por segundo pedidos por JS de media.
- **Con Movimiento apagado:** 0 rutas siguen animando algo por CSS o Web Animations; 45 siguen pidiendo cuadros por JS (más de 5 por segundo).
- **Saltos (CLS ≥ 0,05):** /agenda (0.179).

«rAF/s» = cuadros por segundo que pide el JavaScript (red neuronal, orbe de Eco, gráficas, cifras): 0 es quieto, 60 es
un cuadro por cada refresco de pantalla.

| Ruta | Al entrar | Última (ms) | CLS | Reposo (∞) | rAF/s | Apagado | rAF/s apagado | Lo que más arranca | Sigue con Movimiento apagado |
|---|---|---|---|---|---|---|---|---|---|
| /medicos | 56 | 9996 | 0 | 1 (1) | 47 | 0 | 103 | pulse×44, ecoAparece×4, mece×1, eco-flota×1, ckTabIco×1 | — |
| /inventario | 33 | 9627 | 0.001 | 1 (1) | 48 | 0 | 107 | ckRise×15, ecoAparece×4, crmShPulse×2, mece×1, ckTabIco×1 | — |
| /kit | 17 | 9583 | 0.002 | 1 (1) | 51 | 0 | 95 | ecoAparece×6, ckTabIco×1, mece×1, eco-flota×1, crmShPulse×1 | — |
| /reportes | 14 | 9550 | 0.003 | 1 (1) | 45 | 0 | 119 | ecoAparece×4, ckTabIco×1, mece×1, eco-flota×1, enter×1 | — |
| /evaluacion_medica | 13 | 9539 | 0.001 | 1 (1) | 56 | 0 | 106 | ecoAparece×4, mece×1, ckTabIco×1, eco-flota×1, enter×1 | — |
| /medico-legales | 27 | 9539 | 0 | 1 (1) | 45 | 0 | 110 | arena×5, ckRise×5, ecoAparece×4, mece×1, ckTabIco×1 | — |
| /certificados | 26 | 9530 | 0.001 | 1 (1) | 49 | 0 | 119 | ckRise×6, ecoAparece×4, pulse×3, mece×1, ckTabIco×1 | — |
| /ordenes | 22 | 9520 | 0 | 1 (1) | 53 | 0 | 120 | ckRise×6, ecoAparece×4, mece×1, ckTabIco×1, eco-flota×1 | — |
| /mis-honorarios | 11 | 9490 | 0 | 1 (1) | 31 | 0 | 91 | ecoAparece×3, mece×1, ckTabIco×1, eco-flota×1, enter×1 | — |
| /nomina | 15 | 9482 | 0.001 | 1 (1) | 47 | 0 | 115 | ecoAparece×5, mece×1, ckTabIco×1, eco-flota×1, enter×1 | — |
| /tareas | 16 | 9471 | 0.001 | 2 (2) | 62 | 0 | 131 | ecoAparece×5, sm-latido×1, sm-rango×1, mece×1, eco-flota×1 | — |
| /perfil | 13 | 9470 | 0.001 | 1 (1) | 55 | 0 | 116 | ecoAparece×5, mece×1, ckTabIco×1, eco-flota×1, enter×1 | — |
| /pacs | 12 | 9455 | 0.001 | 1 (1) | 51 | 0 | 118 | ecoAparece×4, mece×1, ckTabIco×1, eco-flota×1, enter×1 | — |
| /recetas | 25 | 9453 | 0.001 | 1 (1) | 53 | 0 | 120 | ckRise×9, ecoAparece×4, mece×1, ckTabIco×1, eco-flota×1 | — |
| /consultorio | 11 | 9450 | 0 | 1 (1) | 46 | 0 | 102 | ecoAparece×3, mece×1, ckTabIco×1, eco-flota×1, enter×1 | — |
| /notas-evolucion | 18 | 9433 | 0.01 | 1 (1) | 51 | 0 | 114 | ecoAparece×4, pulse×3, mece×1, ckTabIco×1, eco-flota×1 | — |
| /compras | 21 | 9430 | 0.001 | 1 (1) | 50 | 0 | 118 | ckRise×6, ecoAparece×4, ckTabIco×1, mece×1, eco-flota×1 | — |
| /contabilidad | 22 | 9423 | 0.002 | 1 (1) | 40 | 0 | 110 | ecoAparece×8, pz-sube×4, ckTabIco×1, mece×1, eco-flota×1 | — |
| /item | 20 | 9422 | 0.001 | 1 (1) | 51 | 0 | 120 | ckRise×7, ecoAparece×3, ckTabIco×1, mece×1, eco-flota×1 | — |
| /gestionar-usuarios | 13 | 9417 | 0.011 | 1 (1) | 45 | 0 | 106 | ecoAparece×3, ckRise×2, ckTabIco×1, mece×1, eco-flota×1 | — |
| /agenda | 14 | 9412 | 0.179 | 2 (2) | 44 | 0 | 119 | ecoAparece×5, ckTabIco×1, onda×1, mece×1, eco-flota×1 | — |
| /ayuda | 11 | 9394 | 0.003 | 1 (1) | 51 | 0 | 120 | ecoAparece×3, ckTabIco×1, mece×1, eco-flota×1, enter×1 | — |
| / | 28 | 9390 | 0.004 | 2 (2) | 48 | 0 | 120 | ecoAparece×11, crmShPulse×4, mece×1, late-v×1, ckTabIco×1 | — |
| /historia-clinica | 31 | 9366 | 0.003 | 2 (2) | 41 | 0 | 91 | ckRise×13, pac-entra×4, ecoAparece×3, ckPing×1, ckTabIco×1 | — |
| /empresas | 13 | 9365 | 0.001 | 1 (1) | 54 | 0 | 120 | ecoAparece×4, ckTabIco×1, mece×1, eco-flota×1, crmShPulse×1 | — |
| /contactos | 41 | 9363 | 0.001 | 1 (1) | 48 | 0 | 118 | ckRise×25, ecoAparece×3, pulse×3, ckTabIco×1, mece×1 | — |
| /vademecum | 13 | 9361 | 0.001 | 1 (1) | 49 | 0 | 114 | ecoAparece×3, ckTabIco×1, mece×1, eco-flota×1, enter×1 | — |
| /plantillas | 18 | 9361 | 0.001 | 1 (1) | 47 | 0 | 98 | ecoAparece×4, ckTabIco×1, mece×1, eco-flota×1, enter×1 | — |
| /ars | 30 | 9355 | 0.002 | 1 (1) | 51 | 0 | 120 | ckRise×17, ecoAparece×3, ckTabIco×1, mece×1, eco-flota×1 | — |
| /medico-legales/firmar | 6 | 1849 | 0 | 1 (1) | 42 | 0 | 92 | mece×1, ecoAparece×1, eco-flota×1, enter×1 | — |
| /gasto-express | 16 | 1816 | 0.019 | 1 (1) | 50 | 0 | 116 | ecoAparece×6, pulse×5, mece×1, eco-flota×1, enter×1 | — |
| /pacientes | 30 | 1778 | 0.001 | 1 (1) | 45 | 0 | 109 | pac-crece×10, ckRise×10, ecoAparece×4, mece×1, ckPop×1 | — |
| /pacientes/nuevo | 15 | 1764 | 0 | 2 (2) | 48 | 0 | 114 | pac-sube×6, pac-brillo×1, mece×1, eco-flota×1, enter×1 | — |
| /notas-evolucion/nueva | 4 | 1763 | 0 | 1 (1) | 51 | 0 | 109 | ecoAparece×1, mece×1, eco-flota×1, enter×1 | — |
| /certificacion-ecf | 9 | 1743 | 0 | 1 (1) | 50 | 0 | 119 | ecoAparece×4, mece×1, eco-flota×1, enter×1 | — |
| /reporte-salud | 7 | 1726 | 0.001 | 1 (1) | 46 | 0 | 102 | ecoAparece×4, mece×1, eco-flota×1, enter×1 | — |
| /base-datos | 7 | 1724 | 0 | 1 (1) | 55 | 0 | 113 | ecoAparece×4, mece×1, eco-flota×1, enter×1 | — |
| /evaluacion_medica/nueva | 4 | 1719 | 0 | 1 (1) | 52 | 0 | 108 | mece×1, ecoAparece×1, eco-flota×1, enter×1 | — |
| /conversaciones | 5 | 1711 | 0.002 | 1 (1) | 51 | 0 | 112 | ecoAparece×2, mece×1, eco-flota×1, enter×1 | — |
| /migracion | 7 | 1705 | 0 | 1 (1) | 50 | 0 | 116 | ecoAparece×3, mece×1, ckRise×1, eco-flota×1, enter×1 | — |
| /configuracion | 7 | 1700 | 0.003 | 1 (1) | 50 | 0 | 112 | ecoAparece×4, mece×1, eco-flota×1, enter×1 | — |
| /item/masivos | 16 | 1696 | 0.001 | 1 (1) | 53 | 0 | 109 | ckRise×7, ecoAparece×4, mece×1, eco-flota×1, enter×1 | — |
| /consultorio/atender | 6 | 1690 | 0 | 1 (1) | 47 | 0 | 93 | pulse×2, mece×1, ecoAparece×1, eco-flota×1, enter×1 | — |
| /apps | 13 | 1688 | 0.005 | 1 (1) | 50 | 0 | 113 | ecoAparece×10, mece×1, eco-flota×1, enter×1 | — |
| /ponchar | 5 | 1669 | 0 | 1 (1) | 47 | 0 | 115 | ecoAparece×2, mece×1, eco-flota×1, enter×1 | — |
