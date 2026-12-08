/**
 * Hilo neuronal de las pantallas de acceso (id-4, Carlos 8-dic-2026): reemplaza al electrocardiograma, que hablaba de
 * salud en general y no de Ecognia. Nodos unidos por una curva suave, ramas cortas y un pulso que lo recorre, como la red
 * neuronal del CRM y el punto de luz. Conserva los estados del latido (.is-rapido / .is-error / .is-ok de useEcg).
 */
const NODOS: [number, number][] = [[0, 34], [60, 30], [120, 38], [185, 26], [250, 36], [315, 22], [380, 34], [445, 28], [510, 38], [575, 30], [640, 34]];
const RAMAS: [number, number, number, number][] = [[120, 38, 132, 52], [250, 36, 238, 12], [315, 22, 330, 8], [445, 28, 458, 48], [510, 38, 498, 14]];
const TRAZO = `M${NODOS.map((p) => p.join(' ')).join(' L')}`;

function Hilo({ clase }: { clase?: string }) {
  return (
    <g className={`au-hilo${clase ? ` ${clase}` : ''}`}>
      <path d={TRAZO} />
      {RAMAS.map(([x1, y1, x2, y2]) => <line key={`${x2}-${y2}`} x1={x1} y1={y1} x2={x2} y2={y2} />)}
      {[...NODOS, ...RAMAS.map(([, , x, y]) => [x, y] as [number, number])].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={2.6} />)}
    </g>
  );
}

/** Panel de marca del login: el hilo tenue y encima el pulso que lo barre (clip-path de .au-ecg__on). */
export function HiloPanel() {
  return (
    <>
      <svg className="au-ecg__linea" viewBox="0 0 640 60" preserveAspectRatio="none"><Hilo /></svg>
      <div className="au-ecg__on"><svg viewBox="0 0 640 60" preserveAspectRatio="none"><Hilo /></svg></div>
    </>
  );
}

/** Tarjetas de acceso (recuperar, 2FA…): el hilo de base y el mismo hilo que respira encima. */
export function HiloTarjeta() {
  return (
    <svg viewBox="0 0 640 60" preserveAspectRatio="none">
      <Hilo clase="au-ecg__base" />
      <Hilo clase="au-ecg__pulse" />
    </svg>
  );
}
