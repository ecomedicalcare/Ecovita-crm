# Plan de mejoras · Ítems (Carlos, 22-nov-2026)

> Estado: **propuesta para Carlos.** Primero se migra Ítems igual al CRM (`docs/modulos/item.md`); estas mejoras se hacen
> después, una por una, solo las que Carlos apruebe.

## La idea
Ítems es **la lista de precios y servicios de toda la clínica**: lo que se agenda, lo que se cobra, lo que se factura con
e-CF, lo que consume insumos y lo que se le cotiza a una empresa. Hoy es un catálogo aislado; la mejora es que cada
módulo lea de aquí y que aquí se vea qué pasa con cada ítem.

## 1 · Conexión con la Agenda
- **Lo que ya existe:** la Agenda ofrece los servicios activos con su duración y precio.
- **Mejoras:** preparación del paciente (ayuno, vejiga llena…) que se envía sola en el recordatorio de la cita; equipo o
  sala que ocupa (dos estudios no chocan en el mismo equipo); médicos que lo pueden hacer; días y horas en que se ofrece;
  estudios que van juntos (paquetes: «Chequeo ejecutivo» = 6 ítems con un precio).
- En la ficha del ítem: **cuántas veces se agendó** este mes, ingresos y su tendencia.

## 2 · Conexión con Facturación / Ventas (e-CF)
- Cada ítem lleva lo que la factura necesita: **tipo de bien o servicio de la DGII**, ITBIS (exento / 16 / 18 %), código
  para el e-CF y cuenta contable de venta (ya existe el campo).
- **Listas de precios**: particular, por ARS (cobertura y diferencia del paciente), por empresa (tarifario de
  `plan-empresas.md`) y promociones con fecha. La factura toma el precio de la lista que toca.
- **Historial de precios**: quién cambió el precio, cuándo y de cuánto a cuánto (con la bitácora).

## 3 · Conexión con Inventario médico
- Ya hecho: «Insumos por estudio» descuenta al completar la cita. **Mejora:** verlo también desde la ficha del ítem, con
  el **costo real del estudio** (insumos a costo promedio) y el **margen** contra el precio.
- Los productos que se venden (no solo se consumen) enlazados a su artículo del Inventario: un solo stock.

## 4 · Conexión con PACS, Laboratorio y Evaluación médica
- La subcategoría ya dice la modalidad PACS y si genera evaluación; **mejora:** plantilla de informe por defecto del
  estudio, tiempo de entrega prometido (y aviso si se pasa) y valores de referencia para laboratorio.

## 5 · El catálogo en sí
- Duplicar ítem; código de barras con escáner (ya existe el lector); fotos con recorte.
- Asistente de precios: avisa precios por debajo del costo, ítems sin vender en 90 días y servicios sin duración.
- Catálogo público (sitio web / WhatsApp de Eco) con los servicios que se marquen «públicos» y su preparación.
- Eco: «¿cuánto cuesta una sonografía abdominal?» responde con precio, ITBIS y preparación.

## 6 · Orden propuesto
1. Migración igual al CRM (item-1, item-2, item-3).
2. Preparación del paciente + paquetes (Agenda).
3. Listas de precios e historial (cuando arranque Ventas e-CF).
4. Costo real y margen por estudio (con Inventario).
5. Catálogo público y Eco.

## Respuestas de Carlos (22-nov-2026)
1. **Precios:** hoy son particulares. Hay que **añadir los de las ARS**, que dependen del módulo **Sistema ARS** (aún no existe):
   va al plan de módulos nuevos, conectado con Finanzas (`plan-modulos-nuevos.md` §12).
2. **Combos de estudios:** sí se venden → se agregan (paquete = varios ítems con un precio, se agenda y factura junto).
3. **Preparación del paciente:** sí, en el recordatorio por **WhatsApp y por correo**.
