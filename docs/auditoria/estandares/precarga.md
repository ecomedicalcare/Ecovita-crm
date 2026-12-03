# Estándar · Precarga y fluidez percibida (PRE)

Lo usa `auditor-precarga`. Los hallazgos siguen `_formato.md`; cada regla se cita como `precarga.md §N`. Referencia:
Linear (actualización optimista, sin conexión), Twenty y Plane (caché de consultas). El peso del código lo mide
`auditor-rendimiento`; la forma del esqueleto, `auditor-estados`.

1. **Precarga por intención:** al pasar el cursor o enfocar un enlace del menú se descargan el código del módulo y sus
   datos principales (`precargarModulos`, `precargar` de `lib/consulta.ts`). En táctil, al tocar.
2. **Caché de consultas:** toda lectura va con `useConsulta` (no `fetch` sueltos). Al volver a un módulo ya visitado se
   ve lo guardado al instante y se actualiza detrás, sin esqueleto.
3. **Datos previos:** al paginar, filtrar u ordenar, la lista se queda con lo anterior (atenuado) hasta que llega lo
   nuevo; nunca parpadea en blanco.
4. **Respuesta inmediata:** en acciones de bajo riesgo (estado, marcar, archivar, ordenar, a la papelera), actualización
   optimista con «Deshacer» si el servidor falla: el cambio se ve en menos de 100 ms. Lo que toca dinero, NCF o firma
   espera al servidor con el botón ocupado y responde en menos de 1 s o explica la espera.
5. **Cambio de módulo:** el marco se queda; el contenido cambia en menos de 300 ms con caché y nunca deja la pantalla en
   blanco (si el código aún no llegó, se ve el esqueleto del módulo).
6. **Sin conexión:** se ve la última foto con «Sin conexión · datos de las HH:MM» y las acciones avisan que no se pueden
   hacer; nunca una pantalla vacía.
7. **Lo nuevo no mueve la pantalla:** los datos que llegan por detrás no cambian el scroll ni el foco.
