# Modelos gratuitos de Eco: las voces (eco-9)

| Modelo | De dónde sale | Licencia |
|---|---|---|
| Kokoro 82M v1.0 (`hexgrad/Kokoro-82M`), 8 bits | npm `kokoro-q8-shards@1.0.0`; las voces `ef_dora`, `em_alex` y `em_santa` de esta carpeta, de `kokoro-js@1.2.1` | Apache 2.0 |
| Supertonic 3 (`Supertone/supertonic-3`), 8 bits | npm `@3sln/donki-lle-voice-multi` 1 a 3, `0.1.1` | Modelo OpenRAIL-M, código MIT |

OpenRAIL-M prohíbe usos dañinos (suplantar a alguien, engañar, dar consejo médico automático). Eco solo lee sus propios textos.

- `node tools/copiar-voz.mjs`: arma los modelos en `apps/web/public/voz/` (no se sube al repo; lo corre `npm run build`).
- `node tools/grabar-voz.mjs`: graba los recorridos con cada voz en `apps/web/public/dichos/` (sí se sube). Solo graba lo nuevo y borra
  lo que ya no se dice. Córrelo si cambias el texto de un recorrido; mientras tanto, ese paso se lee con la voz en vivo.
