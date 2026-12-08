# Auditoría de estilo del login (id-4, 8-dic-2026)

Plan: `docs/plan-identidad-ecognia.md` §6. Guía: `docs/marca-ecognia.md`.

## 1. Funciones fijadas

La prueba `e2e/flujos/6-acceso-inventario.spec.ts` (8 casos, en verde) cubre:

- **Login:**
  - autocompletar (`username`, `current-password`);
  - ver u ocultar la contraseña, «Recordar mi usuario», el botón de Google, los tres enlaces legales y el tema;
  - Enter envía y el error se anuncia.
- **Solicitar acceso:** el formulario completo, el medidor de fuerza y el campo trampa oculto.
- **Otras pantallas:**
  - se llega a «Recuperar contraseña» desde el login;
  - restablecer, verificar correo y verificar 2FA abren sin romperse aunque falte el enlace o la sesión;
  - la empresa se elige por su inicial y se llega al CRM.

Lo que la prueba no recorre, porque crea datos o bloquea al usuario de prueba: enviar la solicitud, el bloqueo por
intentos y el captcha con credenciales reales.

**Arreglado en esta ronda:** el botón de tema a veces necesitaba dos toques. Leía el tema del CRM que aún estaba en el
`<html>` al primer render.

## 2. Hallazgos

| # | Pieza | Hoy | Propuesta |
|---|---|---|---|
| L1 | Marca del panel | Nombre de la clínica arriba y en el pie («© 2026 Clínica…») | «Ecognia · CRM clínico» y «© 2026 Ecognia»: el login es de la plataforma (guía §2) |
| L2 | Colores | Paleta propia `--au-*`: azul marino `#061630`/`#0F2F57` y verde `#0B7A60`/`#0F9F77` (74 colores fijos) | Los de Ecognia: noche `#0B1530`→`#0F1D3A`, aguamarina `#0F766E`/`#0D9488`, menta `#5EEAD4` |
| L3 | Botón «Ingresar» | Degradado azul marino → verde | Degradado de la marca, aguamarina → índigo (el mismo de los botones del CRM con la paleta Ecognia) |
| L4 | Oscuro | Fondo `#040B17` y tarjeta azul | Noche Ecognia `#0B1530` y tarjeta `#101D3D`, como el CRM en oscuro |
| L5 | Piezas fuera del kit | `.au-seg`, botones, campos y casilla hechos a mano (42 clases `au-*`) | Pasan a `Alternar`, `ck-btn`/`Button` y los campos del kit en id-5 (Tailwind + shadcn) |
| L6 | Enlaces pequeños | «¿Olvidaste tu contraseña?» mide 20 px de alto y los enlaces legales 15 px | Área táctil de al menos 24 px (WCAG 2.5.8) |
| L7 | Fondo | Liso; la corriente está oculta desde el PR #311 y `90-fondo-corriente.css` dice lo contrario | Fondo liso, sin red detrás del formulario, para no competir con él; se corrige el comentario y se borra la hoja en id-5 |

**Sin hallazgos:**

- axe (WCAG 2 A/AA y 2.2 AA) en claro y oscuro, en el login y en recuperar.
- Nada se desborda en 240, 320, 390, 768 y 1440 px, ni en el celular apaisado (844×390).

## 3. Qué se aplicó (Carlos aprobó todo, 8-dic-2026)

- **L1–L4 y L6** están aplicados, sin tocar ninguna función:
  - tokens `--au-*`, el botón y el ícono de las tarjetas;
  - `PanelMarca` y `TarjetaAcceso` siempre con Ecognia;
  - el pie «© Ecognia»;
  - enlaces de 28 px de alto o más.

  Las 11 pruebas de acceso siguen en verde. axe no da hallazgos y nada se desborda de 240 a 1440 px.
- **L5 y L7** quedaron hechos en id-5: piezas del kit (`components/ecognia/Acceso.tsx`, `Alternar`, `Casilla`, `Lista`,
  `Button`) y la red neuronal de Ecognia de fondo (se fuerza al entrar y se restaura al salir); se borraron las 4 hojas del login.

## 4. Hilo neuronal y texto del panel (Carlos aprobó L8 y L9, 8-dic-2026; aplicado)

- **L8 · Electrocardiograma.**
  - Hoy: un latido de electro. Habla de salud en general, no de Ecognia.
  - Propuesta: un hilo neuronal, con nodos unidos, ramas cortas y un pulso que viaja de nodo en nodo, en los colores
    de la marca. Es la misma idea de la red neuronal y del punto de luz.
  - Conserva sus estados: más rápido al enviar, rojo y temblor si falla, verde si entra.
  - Va en el login y en las tarjetas de acceso. En el CRM no hay electrocardiograma: el trazo de Configuración ›
    Evaluaciones es el dibujo de ese módulo y se queda.
- **L9 · Texto del panel.**
  - Hoy son cuatro bloques que dicen lo mismo: el lema, la frase, un párrafo y las 6 áreas.
  - Propuesta: un título que nombre lo que hace Ecognia («Tu clínica, conectada.»), la frase de la marca («Cada dato,
    cuidado como cada paciente.») y las 6 áreas.
  - Se quita el párrafo, que repite las áreas.

**Aplicado:**

- **Hilo neuronal.** `HiloNeuronal.tsx` reemplaza al latido en el login y en las tarjetas de acceso, con los mismos
  estados de `useEcg`.
- **Texto del panel.** El título es «Tu clínica, conectada.» y se quitó el párrafo.
- **Panel centrado.** `.au-brand__mid` lleva `margin-block: auto`, así que en pantallas grandes ya no queda el hueco entre
  el logo y el título.
- **CSS.** Se borraron la cruz de respaldo (el logo de Ecognia ya no falta) y `.au-brand__sub`; el contador de CSS bajó.
