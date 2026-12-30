// Eco, el asistente de Ecognia, dibujado en un lienzo 2D: un núcleo que respira dentro de una red neuronal en 3D que gira.
// Es una versión ligera de apps/web/src/marco/eco/esfera.ts para la página de pausa (no puede cargar nada del sitio).
/* exported crearEco */
function crearEco() {
  var LUZ = [94, 234, 212], LUZ2 = [129, 140, 248], PULSO = [125, 211, 252], ROJO = [251, 113, 133], N = 42;
  var pts = [], uniones = [];
  for (var i = 0; i < N; i++) {
    var y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), f = i * 2.39996323;
    pts.push({ x: Math.cos(f) * r, y: y, z: Math.sin(f) * r });
  }
  for (var a = 0; a < N; a++) {
    var cerca = [];
    for (var b = a + 1; b < N; b++) {
      var d = Math.pow(pts[a].x - pts[b].x, 2) + Math.pow(pts[a].y - pts[b].y, 2) + Math.pow(pts[a].z - pts[b].z, 2);
      cerca.push([b, d]);
    }
    cerca.sort(function (p, q) { return p[1] - q[1]; });
    cerca.slice(0, 3).forEach(function (c) { if (c[1] < 0.5) uniones.push([a, c[0]]); });
  }
  function mezcla(p, q, k) { return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]; }
  function tinta(c, al) { return 'rgba(' + c.map(Math.round).join(',') + ',' + Math.max(0, Math.min(1, al)).toFixed(3) + ')'; }

  // estado: { brillo 0..1 (luz recogida), golpe 0..1 (choque), habla 0..1 }
  return function dibujar(ctx, cx, cy, R, t, estado) {
    var golpe = estado.golpe || 0, brillo = estado.brillo || 0, habla = estado.habla || 0;
    var base = golpe > 0 ? mezcla(LUZ, ROJO, golpe) : LUZ, base2 = golpe > 0 ? mezcla(LUZ2, ROJO, golpe * 0.7) : LUZ2;
    if (golpe > 0) { cx += Math.sin(t * 90) * golpe * 3; }
    var resp = 1 + Math.sin(t * 2.4) * 0.03 + habla * Math.sin(t * 18) * 0.04 + brillo * 0.08;

    // Halo
    var h = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 2.1);
    h.addColorStop(0, tinta(base, 0.32 + brillo * 0.3));
    h.addColorStop(0.45, tinta(base2, 0.12 + brillo * 0.12));
    h.addColorStop(1, tinta(base2, 0));
    ctx.fillStyle = h;
    ctx.beginPath(); ctx.arc(cx, cy, R * 2.1, 0, Math.PI * 2); ctx.fill();

    // Red 3D que gira
    var giro = t * 0.9, inc = 0.45, cg = Math.cos(giro), sg = Math.sin(giro), ci = Math.cos(inc), si = Math.sin(inc);
    var proy = pts.map(function (p) {
      var x = p.x * cg + p.z * sg, z = -p.x * sg + p.z * cg, y = p.y * ci - z * si;
      z = p.y * si + z * ci;
      return { x: cx + x * R * resp, y: cy + y * R * resp, z: z };
    });
    ctx.lineWidth = Math.max(0.6, R / 26);
    uniones.forEach(function (u) {
      var p = proy[u[0]], q = proy[u[1]], prof = (p.z + q.z) / 2;
      ctx.strokeStyle = tinta(mezcla(base, base2, (p.y - cy) / (2 * R) + 0.5), 0.12 + (prof + 1) * 0.22 + brillo * 0.2);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    });
    proy.forEach(function (p, k) {
      var lat = 0.5 + 0.5 * Math.sin(t * 3 + k * 1.7), al = 0.25 + (p.z + 1) * 0.35;
      ctx.fillStyle = tinta(k % 5 === 0 ? PULSO : base, al * (0.6 + lat * 0.4) + brillo * 0.3);
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.8, R / 18) * (0.7 + (p.z + 1) * 0.4), 0, Math.PI * 2); ctx.fill();
    });

    // Núcleo que respira
    var nr = R * (0.46 + Math.sin(t * 2.4) * 0.03 + habla * 0.05 + brillo * 0.1);
    var n = ctx.createRadialGradient(cx - nr * 0.3, cy - nr * 0.35, nr * 0.1, cx, cy, nr);
    n.addColorStop(0, 'rgba(255,255,255,0.95)');
    n.addColorStop(0.35, tinta(base, 0.95));
    n.addColorStop(1, tinta(base2, 0.85));
    ctx.fillStyle = n;
    ctx.beginPath();
    for (var s = 0; s <= 48; s++) {
      var ang = (s / 48) * Math.PI * 2, ond = 1 + Math.sin(ang * 4 + t * 3) * 0.035 + Math.sin(ang * 7 - t * 2.2) * 0.02 * (1 + habla * 2);
      var px = cx + Math.cos(ang) * nr * ond, py = cy + Math.sin(ang) * nr * ond;
      if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    // Brillo del núcleo
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(cx - nr * 0.32, cy - nr * 0.38, nr * 0.22, nr * 0.13, -0.6, 0, Math.PI * 2); ctx.fill();
  };
}
