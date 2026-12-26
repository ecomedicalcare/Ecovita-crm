import type { InferenceSession, Tensor } from 'onnxruntime-web';

/**
 * eco-13 · De lo que se dijo a su texto, con Whisper base (OpenAI, 8 bits). Igual que `voz/motor.ts`, no sabe dónde corre: lo usa el
 * trabajador del navegador y la prueba de Node. El audio nunca sale del equipo.
 */
interface Ort { InferenceSession: typeof InferenceSession; Tensor: typeof Tensor }
type Leer = (archivo: string) => Promise<Uint8Array<ArrayBuffer>>;
/** `muestras`: mono, a 16 kHz. */
export type Entender = (muestras: Float32Array) => Promise<string>;

export const HZ = 16_000;
/** Ventanas de 25 ms cada 10 ms, en 80 bandas de tono. Cada dos cuadros son una posición de lo que oye. */
const VENTANA = 400, SALTO = 160, FRECS = VENTANA / 2 + 1, BANDAS = 80, CAPAS = 6, CABEZAS = 8, ANCHO = 64, HONDO = 512;
/** Cuánto oye según lo que duró: 10, 15, 20 o 30 segundos. Con menos de 10 se confunde. */
const POSICIONES = [500, 750, 1000, 1500] as const;
export const posicionesDe = (muestras: number) => POSICIONES.find((p) => p >= (muestras / HZ + 1) * 50) ?? 1500;
const FIN = 50257, INICIO = 50258, ES = 50262, TRANSCRIBE = 50359, ANTES = 50361, SIN_TIEMPOS = 50363, TOPE = 96;
/** « Eco, ¿cuántas citas quedan hoy? Mueve la cita de Yokasta Jiménez para el jueves a las 3. […] Sí, hazlo. No, déjalo.» (nombres inventados):
 * cómo se habla aquí, para que escriba «cita» y no «sita». Sin «Sí, hazlo» en el ejemplo, dicho solo nunca lo entendía. */
const EJEMPLO: number[] = [40263, 11, 3841, 12032, 27525, 296, 4814, 296, 13617, 282, 13775, 30, 376, 622, 303, 635, 269, 2786, 368, 18480, 12468, 6637, 526, 28018, 1690, 806, 27833, 977, 257, 2439, 805, 13, 2725, 34577, 1220, 2002, 1872, 19815, 2686, 257, 17064, 430, 526, 17693, 13, 3841, 48, 3077, 3516, 385, 27422, 27923, 30, 3841, 28342, 364, 13455, 2002, 1186, 2991, 30, 9647, 84, 4198, 67, 529, 16848, 289, 33573, 257, 2439, 1722, 13, 12375, 11, 11008, 752, 13, 883, 11, 2795, 73, 10334, 13];

/** De hercios a la escala de tono de Slaney, y al revés. */
const aMel = (h: number) => (h < 1000 ? (h * 3) / 200 : 15 + Math.log(h / 1000) / (Math.log(6.4) / 27));
const aHz = (m: number) => (m < 15 ? (m * 200) / 3 : 1000 * Math.exp((m - 15) * (Math.log(6.4) / 27)));
const filtros = (() => {
  const p = Array.from({ length: BANDAS + 2 }, (_, i) => aHz((aMel(HZ / 2) * i) / (BANDAS + 1)));
  return Array.from({ length: BANDAS }, (_, b) => {
    const [a, c, z] = [p[b]!, p[b + 1]!, p[b + 2]!];
    return Array.from({ length: FRECS }, (_, k) => { const f = (k * HZ) / VENTANA; return (Math.max(0, Math.min((f - a) / (c - a), (z - f) / (z - c))) * 2) / (z - a); })
      .flatMap((v, k) => (v > 0 ? [[k, v] as const] : []));
  });
})();
const COS = Float32Array.from({ length: VENTANA }, (_, i) => Math.cos((2 * Math.PI * i) / VENTANA));

/** El dibujo del sonido que lee el modelo. Lo que sobra es silencio y no se calcula. */
export function espectro(x: Float32Array, CUADROS: number): Float32Array {
  const m = VENTANA / 2, y = new Float32Array(x.length + VENTANA), r = new Float32Array(BANDAS * CUADROS).fill(-10), pot = new Float32Array(FRECS), v = new Float32Array(VENTANA);
  y.set(x, m);
  for (let i = 0; i < m && x.length > m; i++) y[i] = x[m - i]!; // el borde, en espejo
  let alto = -10;
  for (let q = 0, n = Math.min(CUADROS, Math.ceil(x.length / SALTO) + 1); q < n; q++) {
    for (let i = 0; i < VENTANA; i++) v[i] = (y[q * SALTO + i] ?? 0) * (0.5 - 0.5 * COS[i]!);
    for (let k = 0; k < FRECS; k++) {
      let re = 0, im = 0;
      for (let i = 0, f = 0; i < VENTANA; i++) { re += v[i]! * COS[f]!; im += v[i]! * COS[(f + 300) % VENTANA]!; f = (f + k) % VENTANA; }
      pot[k] = re * re + im * im;
    }
    filtros.forEach((f, b) => { let s = 0; for (const [k, w] of f) s += pot[k]! * w; const l = Math.log10(Math.max(1e-10, s)); r[b * CUADROS + q] = l; if (l > alto) alto = l; });
  }
  for (let i = 0; i < r.length; i++) r[i] = (Math.max(r[i]!, alto - 8) + 4) / 4;
  return r;
}

/** Cada letra del vocabulario del modelo es un byte disfrazado (los que no se ven van a partir del 256). */
const BYTES = (() => {
  const m = new Map<string, number>(); let n = 0;
  for (let b = 0; b < 256; b++) m.set(String.fromCodePoint((b > 32 && b < 127) || (b > 160 && b !== 173) ? b : 256 + n++), b);
  return m;
})();

export async function montarOido(o: Ort, leer: Leer): Promise<Entender> {
  const cod = await o.InferenceSession.create(await leer('codificador')), dec = await o.InferenceSession.create(await leer('decodificador'));
  const { letras, callar } = JSON.parse(new TextDecoder().decode(await leer('letras'))) as { letras: string[]; callar: number[] };
  const tabla = new Float32Array((await leer('posiciones')).buffer);
  const mudas = new Set(callar), f = (d: Float32Array, dims: number[]) => new o.Tensor('float32', d, dims);
  const capas = Array.from({ length: CAPAS }, (_, c) => ['decoder.key', 'decoder.value', 'encoder.key', 'encoder.value'].map((x) => `${c}.${x}`)).flat();
  const palabra = (l: number[]) => new TextDecoder().decode(Uint8Array.from(l.flatMap((i) => [...letras[i]!].map((c) => BYTES.get(c)!))));

  return async (muestras) => {
    const n = posicionesDe(muestras.length), entrada = { input_features: f(espectro(muestras.subarray(0, 30 * HZ), 2 * n), [1, BANDAS, 2 * n]), 'embed_positions.weight': f(tabla.slice(0, n * HONDO), [n, HONDO]) };
    const encoder_hidden_states = (await cod.run(entrada))[cod.outputNames[0]!]!;
    const memoria: Record<string, Tensor> = Object.fromEntries(capas.map((c) => [`past_key_values.${c}`, f(new Float32Array(0), [1, CABEZAS, 0, ANCHO])]));
    const dicho: number[] = [];
    let entra = [ANTES, ...EJEMPLO, INICIO, ES, TRANSCRIBE, SIN_TIEMPOS];
    for (let paso = 0; paso < TOPE; paso++) {
      const r = await dec.run({ input_ids: new o.Tensor('int64', BigInt64Array.from(entra, BigInt), [1, entra.length]), encoder_hidden_states, ...memoria, use_cache_branch: new o.Tensor('bool', [paso > 0], [1]) });
      const { data, dims } = r['logits']!, largo = dims[2]!, notas = (data as Float32Array).subarray((dims[1]! - 1) * largo);
      let gana = FIN, alto = -Infinity;
      for (let i = 0; i <= FIN; i++) if (notas[i]! > alto && !mudas.has(i) && !(paso === 0 && (i === FIN || i === 220))) { alto = notas[i]!; gana = i; }
      if (gana === FIN) break;
      dicho.push(gana);
      // Con ruido, el modelo a veces repite lo mismo sin parar
      if (dicho.length > 11 && [1, 2, 3, 4].some((n) => dicho.slice(-3 * n).every((x, i, l) => x === l[i % n]))) return '';
      // Lo que oyó no cambia: solo se guarda la primera vez
      for (const c of capas) if (!paso || c.includes('decoder')) memoria[`past_key_values.${c}`] = r[`present.${c}`]!;
      entra = [gana];
    }
    return palabra(dicho).trim();
  };
}
