# Identidad Ecognia (`identidad`)

Plan: [`../plan-identidad-ecognia.md`](../plan-identidad-ecognia.md). Guía de marca obligatoria: [`../marca-ecognia.md`](../marca-ecognia.md).
No es un módulo del menú: es la marca de la plataforma (paleta, red neuronal, letra, login y páginas públicas).

## Destino en Ecognia
| Parte | Archivo(s) |
|---|---|
| Paletas Ecognia, Bruma y Marea | `apps/web/src/kit/estilos/ecovita/paleta-*.css`, `kit/usePaleta.ts` |
| Red neuronal de fondo (A) y pulso de entrada | `apps/web/src/marco/corriente-neuronal.ts`, `corriente.ts`, `Marco.tsx`, `barra/PuntoLuz.tsx` |
| Hoja pública (paleta Ecognia, tema, red) | `apps/web/src/marco/hojaPublica.ts` (`useHojaAcceso`) |
| Login y pantallas de acceso | `apps/web/src/modulos/login/` (`Marca`, `HiloNeuronal`, `TarjetaAcceso`, `clases.ts`) |
| Validaciones públicas | `apps/web/src/components/ecognia/Validacion.tsx` y `ValidacionPartes.tsx`; páginas en `modulos/*/validar/` |
| Pruebas | `e2e/flujos/6-acceso-inventario.spec.ts`, `e2e/flujos/7-validaciones.spec.ts` |

## Lo que Carlos aprobó (id-0 a id-6)
- [x] **id-1** Paleta Ecognia, primera y por defecto; también Bruma y Marea. Quien ya eligió paleta la conserva.
- [x] **id-2** Red neuronal A de fondo por defecto, con pausa si se pide movimiento reducido; pulso de entrada (telón, punto a la «i», onda).
- [x] **id-3** Guía `docs/marca-ecognia.md`; «Ecognia» de respaldo, sin «ECOMEDICC»; una sola letra, la del sistema.
- [x] **id-4** Auditoría del login L1–L9; hilo neuronal en lugar del ECG; lema «Tu clínica, conectada.».
- [x] **id-5** Login y acceso en Tailwind + shadcn; red neuronal y punto fugaz en todas las pantallas de acceso (−489 líneas de CSS).
- [x] **id-6** Las 7 validaciones con una sola pieza (cabecera de la clínica, estado con sello, datos y «con tecnología de Ecognia»; −205 líneas de CSS).

### Validaciones y reglas
- [x] Las páginas públicas fuerzan la paleta Ecognia y la red mientras se ven, y devuelven lo del usuario al salir.
- [x] Solo se muestra lo que ya era público: sin datos clínicos de más ni firmas fuera del documento.
- [x] El CSP sigue sin JS en línea; el captcha se conserva.

### Diseño
- [x] Celular · [x] Tablet · [x] Escritorio · [x] Claro · [x] Oscuro (240, 390, 768 y 1440 px sin desborde; axe sin hallazgos).

## Cierre id-7 (8-dic-2026): repaso final

`unslop-ui --surface` y `critique` + `polish` de `ecovita-diseno` sobre el login, el acceso y las 7 validaciones.
⚠️ Revisión en un solo contexto (sin los dos subagentes de `critique`), apoyada en las capturas, axe y las pruebas de id-5 e id-6.

**Veredicto: liviano.** El estilo pasa limpio:
- sin degradados de color (el panel de marca va de noche-1 a noche-2, un solo tono);
- sin `transition-all` ni pesos 800 o 900;
- sin valores fuera de escala, flechas decorativas ni insignias falsas.

Lo que queda son textos. Carlos aprobó las 4 propuestas el 8-dic-2026 y ya están aplicadas (P1 incluye los mensajes de la API
pública: «desde su conexión. Espere unos minutos…» y «Verifique que lo escribió correctamente»):

| # | Hoy | Propuesta | Por qué |
|---|---|---|---|
| P1 | Las validaciones hablan de tú («Solicita un informe actualizado», «¿Tienes el PDF?», «Descárgalas», «contacta»); la médico-legal, de usted. | Todas de usted («Solicite…», «¿Tiene el PDF?», «Descárguelas», «comuníquese»). | Las lee el paciente o un tercero; la guía de marca §8 pide usted con el paciente. Unos 12 textos en 6 páginas y en `ErrorValidacion`. |
| P2 | «Fue invalidado/invalidada» (certificado, evaluación, reporte de salud) junto a «anulado». | «Fue anulado/anulada…». | Un mismo término para lo mismo: el título dice «anulado». |
| P3 | Títulos de estado distintos: «Certificado válido», «Informe verificado», «Documento auténtico», «Comprobante auténtico». | «… válido» en todos («Informe válido», «Documento válido», «Comprobante válido»). | La misma pieza, el mismo estado y la misma palabra. |
| P4 | Login, botón al entrar: «¡Bienvenido!». | «Entrando…». | Sin signos de exclamación (`.unslop-ui/taste.md`) y sin género. |

**Se queda a propósito:**
- «CRM clínico» en mayúsculas bajo «Ecognia» (lo pide la guía de marca §1).
- Los «—» como valor vacío.
- Los títulos de sección en versalitas de las validaciones: son los títulos mismos, no etiquetas encima de un título.
- Las notas de privacidad: son el aviso legal de la página.

## Diferencias aceptadas
- La red B del plan quedó descartada para el login: va el hilo neuronal (Carlos, id-4).

## Notas para soporte
- Una pantalla pública nueva usa `PaginaValidacion` + `TarjetaValidacion` y las piezas de `ValidacionPartes.tsx`; no lleva CSS propio.
- Las pruebas de validación simulan `/api/publico/**` con `page.route`: la base de prueba no tiene documentos.
