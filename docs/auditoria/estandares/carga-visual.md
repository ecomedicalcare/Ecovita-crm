# Estándar · Carga visual y color de cada campo (VIS)

Lo usa `auditor-carga-visual`. Los hallazgos siguen `_formato.md`; cada regla se cita como `carga-visual.md §N`.
Referencia: Linear, Attio y Twenty, que se ven limpios porque usan pocos colores, pocos bordes y una sola acción principal.

1. **Una idea por bloque:** cada tarjeta o sección tiene un título, su contenido y como máximo un botón primario.
2. **Topes por pantalla** (lo visible a 1366 px; en el celular, los mismos o menos):
   | Qué | Tope |
   |---|---|
   | Colores de fondo distintos (fuera de los semánticos) | 4 |
   | Colores de texto distintos | 4 (principal, secundario, acento sobre relleno y semántico) |
   | Elementos con sombra | solo tarjetas, menús y modales |
   | Niveles de caja dentro de caja | 1 (la tarjeta; dentro, filas o separadores, no otra caja) |
   | Insignias o píldoras por fila | 2 |
   | Íconos por fila de lista | 2 (más el menú ⋯) |
   | Botones primarios por bloque | 1 |
3. **Color de cada campo y estado:**
   - campos (input, select, fecha, búsqueda): fondo, borde y texto de los tokens del kit, foco con el anillo del kit y
     error con `destructive`; igual en todos los módulos;
   - estados e insignias: siempre el mismo color para el mismo significado en todo el CRM (Pendiente = aviso, Confirmada
     = info, Completada o Pagada = ok, Cancelada o Vencida = destructive), con fondo suave (`/12`) y texto `-texto`;
   - contraste AA (4.5:1 el texto, 3:1 los bordes de campos y los íconos) en claro y oscuro y con dos paletas.
4. **El acento no pinta texto ni íconos** (R7): solo rellenos, barras, indicadores y el anillo de foco.
5. **Jerarquía por tamaño y peso,** no por color: un título por bloque, cifras con números tabulares y texto secundario en
   `muted-foreground`.
6. **Espacio en blanco:** separación del kit entre bloques (`ck-apilado`); nada pegado ni apretado para que quepa más.
