# Cómo habla Eco

Regla de Carlos (27-dic-2026): «que investigues cómo optimizar el lenguaje que usa al expresar, que sea más fino». Vale para todo lo que
Eco dice o escribe: saludos, recorridos, respuestas, avisos y globito.

Fuentes: [Conversation Design de Google](https://developers.google.com/assistant/conversation-design/language) (lenguaje) y
[Frigade](https://frigade.com/blog/a-good-animation-disappears) (movimiento en los recorridos).

## Las reglas

1. **Una idea por frase y pocas frases.** Una conversación no es un monólogo: Eco dice lo justo y deja hablar.
2. **La persona va primero.** «Desde aquí registras una cita», no «Este botón permite registrar citas».
3. **El motivo antes de la acción.** «Para verla más tarde, guárdala», no «Pulsa Guardar para…».
4. **Palabras de todos los días.** Nada de «módulo de gestión», «parámetros» ni «funcionalidad». Lo que se oye no es un rótulo.
5. **De tú, amable y sereno.** Sin exclamaciones de más, sin chistes, sin disculpas largas.
6. **Variar.** El saludo no se repite igual al volver a abrirlo (`FRASES_ECO.vuelve_*`).
7. **Al abrirse, saluda y pregunta.** Al tocar la esfera, pregunta en qué ayuda. El estado del día solo si se lo preguntan; los montos, nunca en voz alta sin que los pidan.
8. **Solo promete lo que ya pasó.** «Ya le avisé al administrador» se dice cuando el servidor contestó.
9. **En voz alta, solo cuentas:** nunca nombres de pacientes, ni el de quien usa el CRM (se escribe, no se dice).
10. **Se prueba oyéndola.** Los números, las siglas y las comas cambian cómo suena.

## Dónde están los textos

| Qué | Archivo |
|---|---|
| Saludos, «¿Te sirvió?» y sus respuestas | `packages/shared/src/eco-dichos.ts` |
| Presentación de cada recorrido | `packages/shared/src/recorridos/intros.ts` |
| Los pasos | `packages/shared/src/recorridos/*.ts` |
| Respuestas de la guía | `apps/api/src/modulos/eco/guia/` |

Si cambia un texto de los tres primeros, se graba otra vez con `node tools/grabar-voz.mjs` (solo hace lo que falta).
