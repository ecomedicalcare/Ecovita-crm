# Movimiento medido en el navegador (1366 px)

Generado por `MD=1 node tools/auditoria/movimiento-navegador.cjs` (ronda mov-0 de `docs/plan-auditoria-estilo-movimiento.md`)
con datos ficticios, tema claro, CPU normal y sin GPU (los milisegundos salen inflados; valen las comparaciones). No se
edita a mano.

- **Rutas medidas:** 45.
- **Al entrar:** 14 animaciones y transiciones de media; la última termina a 9084 ms de media.
- **En reposo (8 s):** 4 rutas con algo animando; 4 con animaciones infinitas; 21 cuadros por segundo pedidos por JS de media.
- **Con Movimiento apagado:** 0 rutas siguen animando algo por CSS o Web Animations; 1 siguen pidiendo cuadros por JS (más de 5 por segundo).
- **Saltos (CLS ≥ 0,05):** ninguno.

«rAF/s» = cuadros por segundo que pide el JavaScript (red neuronal, orbe de Eco, gráficas, cifras): 0 es quieto, 60 es
un cuadro por cada refresco de pantalla.

| Ruta | Al entrar | Última (ms) | CLS | Reposo (∞) | rAF/s | Apagado | rAF/s apagado | Lo que más arranca | Sigue con Movimiento apagado |
|---|---|---|---|---|---|---|---|---|---|
| /pacientes/nuevo | 15 | 12626 | 0 | 0 (0) | 19 | 0 | 2 | ckRise×6, pac-brillo×1, mece×1, eco-flota×1, enter×1 | — |
| /kit | 17 | 10210 | 0.002 | 0 (0) | 24 | 0 | 2 | ecoAparece×6, ckTabIco×1, mece×1, crmShPulse×1, enter×1 | — |
| /medicos | 56 | 9978 | 0 | 0 (0) | 21 | 0 | 2 | pulse×44, ecoAparece×4, mece×1, eco-flota×1, ckTabIco×1 | — |
| /ordenes | 16 | 9824 | 0.001 | 0 (0) | 17 | 0 | 2 | ecoAparece×4, mece×1, ckTabIco×1, eco-flota×1, enter×1 | — |
| /pacs | 12 | 9778 | 0.001 | 0 (0) | 22 | 0 | 2 | ecoAparece×4, mece×1, ckTabIco×1, eco-flota×1, enter×1 | — |
| /evaluacion_medica | 13 | 9749 | 0 | 0 (0) | 21 | 0 | 2 | ecoAparece×4, mece×1, ckTabIco×1, eco-flota×1, enter×1 | — |
| /medico-legales | 26 | 9738 | 0 | 0 (0) | 20 | 0 | 2 | arena×5, ecoAparece×4, mece×1, ckTabIco×1, eco-flota×1 | — |
| /inventario | 16 | 9726 | 0.002 | 0 (0) | 20 | 0 | 2 | ecoAparece×4, crmShPulse×2, mece×1, ckTabIco×1, ckPop×1 | — |
| /vademecum | 13 | 9718 | 0.001 | 0 (0) | 18 | 0 | 2 | ecoAparece×3, ckTabIco×1, mece×1, eco-flota×1, crmShPulse×1 | — |
| /certificados | 16 | 9717 | 0.001 | 0 (0) | 18 | 0 | 2 | ecoAparece×4, mece×1, ckTabIco×1, eco-flota×1, enter×1 | — |
| /recetas | 16 | 9703 | 0.001 | 0 (0) | 19 | 0 | 2 | ecoAparece×4, mece×1, ckTabIco×1, eco-flota×1, enter×1 | — |
| /agenda | 14 | 9644 | 0.014 | 1 (1) | 21 | 0 | 2 | ecoAparece×5, mece×1, ckTabIco×1, onda×1, eco-flota×1 | — |
| /mis-honorarios | 11 | 9642 | 0 | 0 (0) | 22 | 0 | 2 | ecoAparece×3, mece×1, ckTabIco×1, eco-flota×1, enter×1 | — |
| /nomina | 15 | 9626 | 0.001 | 0 (0) | 21 | 0 | 2 | ecoAparece×5, mece×1, ckTabIco×1, eco-flota×1, enter×1 | — |
| /ars | 13 | 9595 | 0.003 | 0 (0) | 18 | 0 | 2 | ecoAparece×3, ckTabIco×1, mece×1, eco-flota×1, crmShPulse×1 | — |
| /perfil | 13 | 9595 | 0.001 | 0 (0) | 23 | 0 | 2 | ecoAparece×5, mece×1, ckTabIco×1, eco-flota×1, enter×1 | — |
| /contactos | 14 | 9566 | 0.003 | 0 (0) | 22 | 0 | 2 | ecoAparece×3, ckTabIco×1, mece×1, ckPop×1, eco-flota×1 | — |
| /consultorio | 11 | 9553 | 0 | 0 (0) | 23 | 0 | 2 | ecoAparece×3, mece×1, ckTabIco×1, eco-flota×1, enter×1 | — |
| /notas-evolucion | 15 | 9552 | 0.01 | 0 (0) | 19 | 0 | 2 | ecoAparece×4, mece×1, ckTabIco×1, eco-flota×1, enter×1 | — |
| /item | 13 | 9527 | 0.002 | 0 (0) | 20 | 0 | 2 | ecoAparece×3, ckTabIco×1, mece×1, eco-flota×1, crmShPulse×1 | — |
| /plantillas | 18 | 9508 | 0.001 | 0 (0) | 22 | 0 | 2 | ecoAparece×4, ckTabIco×1, mece×1, eco-flota×1, enter×1 | — |
| /historia-clinica | 19 | 9508 | 0.003 | 1 (1) | 21 | 0 | 2 | pac-entra×4, ecoAparece×3, ckPing×1, ckRise×1, ckTabIco×1 | — |
| /contabilidad | 23 | 9501 | 0.002 | 0 (0) | 21 | 0 | 2 | ecoAparece×8, ckRise×5, ckTabIco×1, mece×1, eco-flota×1 | — |
| /empresas | 13 | 9498 | 0.001 | 0 (0) | 19 | 0 | 2 | ecoAparece×4, ckTabIco×1, mece×1, eco-flota×1, enter×1 | — |
| /ayuda | 11 | 9486 | 0.003 | 0 (0) | 19 | 0 | 2 | ecoAparece×3, ckTabIco×1, mece×1, eco-flota×1, enter×1 | — |
| /reportes | 14 | 9483 | 0.003 | 0 (0) | 19 | 0 | 2 | ecoAparece×4, ckTabIco×1, mece×1, eco-flota×1, enter×1 | — |
| /compras | 15 | 9456 | 0.002 | 0 (0) | 20 | 0 | 2 | ecoAparece×4, ckTabIco×1, mece×1, eco-flota×1, enter×1 | — |
| /tareas | 16 | 9456 | 0.001 | 1 (1) | 39 | 0 | 41 | ecoAparece×5, sm-latido×1, sm-rango×1, mece×1, eco-flota×1 | — |
| /gestionar-usuarios | 11 | 9445 | 0.012 | 0 (0) | 17 | 0 | 2 | ecoAparece×3, ckTabIco×1, mece×1, eco-flota×1, enter×1 | — |
| /pacientes | 20 | 8164 | 0.002 | 0 (0) | 19 | 0 | 2 | ckCreceX×10, ecoAparece×4, mece×1, ckPop×1, eco-flota×1 | — |
| /evaluacion_medica/nueva | 7 | 8021 | 0 | 0 (0) | 19 | 0 | 2 | pulse×3, mece×1, ecoAparece×1, eco-flota×1, enter×1 | — |
| /gasto-express | 16 | 8013 | 0.019 | 0 (0) | 18 | 0 | 2 | ecoAparece×6, pulse×5, mece×1, eco-flota×1, enter×1 | — |
| /item/masivos | 9 | 7986 | 0.002 | 0 (0) | 20 | 0 | 2 | ecoAparece×4, mece×1, eco-flota×1, enter×1 | — |
| /configuracion | 7 | 7958 | 0.003 | 0 (0) | 17 | 0 | 2 | ecoAparece×4, mece×1, eco-flota×1, enter×1 | — |
| /reporte-salud | 11 | 7957 | 0.001 | 0 (0) | 19 | 0 | 2 | ecoAparece×4, pulse×3, mece×1, eco-flota×1, enter×1 | — |
| /medico-legales/firmar | 6 | 7940 | 0 | 0 (0) | 20 | 0 | 2 | mece×1, ecoAparece×1, eco-flota×1, enter×1 | — |
| /certificacion-ecf | 9 | 7912 | 0 | 0 (0) | 21 | 0 | 2 | ecoAparece×4, mece×1, eco-flota×1, enter×1 | — |
| /base-datos | 7 | 7863 | 0 | 0 (0) | 22 | 0 | 2 | ecoAparece×4, mece×1, eco-flota×1, enter×1 | — |
| /apps | 21 | 7838 | 0.005 | 0 (0) | 20 | 0 | 2 | ecoAparece×10, pulse×8, mece×1, eco-flota×1, enter×1 | — |
| /notas-evolucion/nueva | 4 | 7834 | 0 | 0 (0) | 22 | 0 | 2 | ecoAparece×1, mece×1, eco-flota×1, enter×1 | — |
| /ponchar | 5 | 7812 | 0 | 0 (0) | 22 | 0 | 2 | ecoAparece×2, mece×1, eco-flota×1, enter×1 | — |
| /conversaciones | 5 | 7811 | 0.002 | 0 (0) | 22 | 0 | 2 | ecoAparece×2, mece×1, eco-flota×1, enter×1 | — |
| /migracion | 8 | 7810 | 0 | 0 (0) | 19 | 0 | 2 | ecoAparece×3, pulse×2, mece×1, eco-flota×1, enter×1 | — |
| /consultorio/atender | 4 | 7782 | 0 | 0 (0) | 22 | 0 | 2 | mece×1, ecoAparece×1, eco-flota×1, enter×1 | — |
| / | 28 | 7679 | 0.004 | 5 (1) | 26 | 0 | 2 | ecoAparece×11, crmShPulse×4, ckTabIco×1, mece×1, late-v×1 | — |
