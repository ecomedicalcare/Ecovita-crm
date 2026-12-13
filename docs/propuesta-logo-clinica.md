# Propuesta · El logo de la clínica solo en lo que sale de la clínica

Pedido de Carlos (12-dic-2026): quitar la opción de subir logo para el CRM. El logo de la clínica solo va en lo que la
clínica entrega o publica: recetas, documentos legales, página de reserva, etc. El marco del CRM (menú, encabezado,
login) es siempre Ecognia, porque Ecognia se va a vender como CRM. **Estado: aprobada; L1–L3 decididos (13-dic). logo-1, logo-2 y logo-3 hechas (13-dic).** Decidido el 13-dic (Carlos: «como en
los CRM modernos»): los logos tienen una sola fuente, Mi empresa › Identidad en documentos, con el permiso de la
clínica; la migración 100 pasó el logo propio de la TV al de fondos oscuros, y en Turnos solo se ve (el enlace sale a
quien puede cambiarlo; ocultarlo de la TV = «Solo el nombre» en Encabezado).

## 1. Hoy

En Configuración › Mi empresa › Datos y logos hay dos juegos de imágenes:

| Juego | Dónde se ve hoy | Qué pasa con él |
|---|---|---|
| **Logos del menú** (`marca_logo_*` y `marca_icono_*`, claro y oscuro, abierto y colapsado, con 4 medidas) | Menú lateral; si no hay, sale Ecognia | **Se quita** |
| **Logo de la clínica** (`clinic_logo_path`, `clinic_logo_white_path`, tamaño en mm, «mostrar») | Ya sale en los PDF (recetas, indicaciones, certificados, evaluación, PACS, médico-legales, facturas), la reserva en línea, la pantalla TV y los correos | **Se queda, ordenado** |
| Logo de la pantalla TV (`tv_logo_path`, en Turnos) | Pantalla de turnos | Pasa a ser el «logo para fondos oscuros» |

## 2. Propuesta

### 2.1 Marco del CRM: siempre Ecognia
- Menú lateral, encabezado del celular, login, selector de empresa y pantallas de carga: **siempre la marca Ecognia**.
  No se puede cambiar.
- La clínica se reconoce por su **nombre y RNC** junto a una **inicial** (como hoy bajo el logo). En el celular, el nombre
  va en el encabezado (ver `plan-vista-app.md`, app-1).
- Se borra la tarjeta «Logos del menú» con sus 4 imágenes y 4 medidas. Los archivos ya subidos no se borran; solo dejan
  de usarse. Una migración posterior limpia las columnas.

### 2.2 Configuración › Mi empresa › nueva sección «Identidad en documentos»
Una sola tarjeta, con vista previa en vivo:

1. **Logo principal** (obligatorio para imprimir con logo): PNG o SVG con fondo transparente.
2. **Logo para fondos oscuros** (opcional): para la pantalla TV, la reserva en modo oscuro y el correo oscuro. Reemplaza
   el logo de la TV de Turnos. Si falta, se usa el principal sobre una placa clara.
3. **Ícono cuadrado** (opcional): para la tarjeta de la reserva en línea, la vista previa al compartir el enlace
   (WhatsApp) y la cabecera de los correos. Si falta, se recorta del principal.
4. **Tamaño y posición en el papel**: alto en mm (con un tope por papel: carta, media carta, A5, ticket de 80 y 58 mm)
   y alineación izquierda, centro o derecha.
5. **Dónde sale el logo**, con un interruptor por grupo:
   - documentos clínicos: recetas, indicaciones, certificados, evaluación médica, notas e informes de PACS;
   - documentos médico-legales y consentimientos;
   - facturas, cotizaciones y recibos;
   - tickets térmicos (con «convertir a blanco y negro» automático, que imprime mejor);
   - correos a pacientes;
   - página de reserva en línea;
   - pantalla TV y turnos.
6. **Vista previa** con un selector: Receta carta · Ticket 80 mm · Correo · Reserva (celular). Usa las mismas piezas que
   imprimen, así lo que se ve es lo que sale.

### 2.3 Lo que Ecognia firma (decisión de Carlos)
- **Recomendado:** la página de reserva y los correos llevan al pie una línea pequeña, fija, «con tecnología de Ecognia»
  (ya existe el pie con el logo y `PuntoLuz`).
- Los PDF clínicos y fiscales **no** llevan marca de Ecognia: son documentos de la clínica.

## 3. Rondas

| Ronda | Qué | Hecho cuando |
|---|---|---|
| **logo-1** ✅ (12-dic) | El marco ignora `marca_logo_*` (siempre Ecognia); se quita la tarjeta «Logos del menú»; el selector de empresa y el menú muestran inicial + nombre + RNC | Ninguna pantalla del CRM muestra un logo de clínica en el marco |
| **logo-2** ✅ (13-dic) | Tarjeta «Identidad en documentos» (§2.2, puntos 1–4) y vista previa; el logo de TV pasa a «fondos oscuros» | Subir, cambiar y quitar los 3 logos, en claro y oscuro. La vista previa muestra las 4 a la vez (sin selector) |
| **logo-3** ✅ | Interruptores por grupo (§2.2, punto 5) aplicados en cada PDF, ticket, correo, reserva y TV; blanco y negro del ticket | `auditor-impresos` sin fallas en carta, media carta, A5, 80 y 58 mm |
| **logo-4** | Migración que limpia las columnas viejas; textos de ayuda | `npm run verificar` y e2e en verde |

## 4. Preguntas a Carlos
- **L1.** ~~¿La reserva en línea y los correos llevan al pie «con tecnología de Ecognia»?~~ **Decidido (Carlos, 12-dic): sí.**
- **L2.** ~~¿El ícono cuadrado opcional (§2.2, punto 3) entra, o basta con el logo principal?~~ **Decidido (Carlos, 13-dic): A,
  entra el ícono cuadrado opcional** (WhatsApp, cabecera del correo y tarjeta de la reserva; si falta, se encaja el logo
  principal). Maqueta: https://claude.ai/artifact/U66R8YTBCKozDctpDxr3hD
- **L3.** ~~¿En el menú, la clínica con su inicial o con su ícono cuadrado?~~ **Decidido (Carlos, 13-dic): A, la inicial,
  como hoy.** El ícono cuadrado no se usa en el marco.
