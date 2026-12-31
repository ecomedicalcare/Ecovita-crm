// «Eco en la red»: Eco recorre el hilo neuronal de Ecognia, salta los nudos y junta luces (sinapsis).
// Se juega con un toque, Espacio o la flecha arriba (más tiempo pulsado = salto más alto); la flecha abajo baja rápido.
/* global crearEco */
/* exported crearJuego */
function crearJuego(lienzo, avisos) {
  var ctx = lienzo.getContext('2d'), dibujarEco = crearEco();
  var W = 0, H = 0, suelo = 0, ecoX = 0, R = 15, dpr = 1;
  var quieto = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var estado = 'portada'; // portada | juega | fin | pausa
  var reloj = 0, antes = 0, cuadro = 0;
  var vel = 0, dist = 0, bono = 0, luces = 0, proximo = 0, proximaLuz = 0, hitoDicho = 0, despacio = false;
  var eco = { y: 0, vy: 0, enSuelo: true, pulsado: false, tiempoPulsado: 0, bajar: false, brillo: 0, golpe: 0, habla: 0 };
  var nudos = [], chispas = [], destellos = [], estela = [];
  var HITOS = [100, 250, 500, 1000, 2000, 3500, 5000];

  // Fondo: dos capas de nodos lejanos, en un mosaico que se repite.
  function capa(cuantos, ancho, semilla) {
    var s = semilla, rnd = function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    var n = [];
    for (var i = 0; i < cuantos; i++) n.push({ x: rnd() * ancho, y: rnd(), r: 0.6 + rnd() * 1.4, f: rnd() * 6 });
    return { n: n, ancho: ancho };
  }
  var lejos = capa(26, 720, 7), medio = capa(14, 720, 19);

  function medir() {
    var caja = lienzo.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(200, caja.width); H = Math.max(160, caja.height);
    lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    suelo = H - 52; R = W < 480 ? 16 : 18; ecoX = Math.max(52, Math.min(W * 0.16, 140));
    if (eco.enSuelo) eco.y = reposo();
    pintar(0);
  }
  function reposo() { return suelo - R - 8; }

  function reiniciar() {
    vel = despacio ? 280 : 380; dist = 0; bono = 0; luces = 0; hitoDicho = 0;
    nudos = []; chispas = []; destellos = []; estela = [];
    proximo = W * 0.9; proximaLuz = W * 0.6;
    eco.y = reposo(); eco.vy = 0; eco.enSuelo = true; eco.golpe = 0; eco.brillo = 0;
  }
  function puntos() { return Math.floor(dist / 40) + bono; }

  function crearNudos(x) {
    var p = puntos(), grupo = 1 + (vel > 470 && Math.random() < 0.35 ? 1 : 0) + (vel > 600 && Math.random() < 0.25 ? 1 : 0);
    if (p > 300 && Math.random() < 0.28) {
      var alto = Math.random() < 0.5;
      chispas.push({ x: x, y: alto ? suelo - 78 : suelo - 34, r: 10, f: Math.random() * 6 });
      return;
    }
    for (var i = 0; i < grupo; i++) {
      var s = 11 + Math.random() * 8;
      var picos = [];
      for (var k = 0; k < 9; k++) picos.push(0.55 + Math.random() * 0.6);
      nudos.push({ x: x + i * (s * 1.7), s: s, picos: picos, giro: Math.random() * 6 });
    }
  }

  function avanzar(dt) {
    vel = Math.min(820, vel + (despacio ? 6 : 9) * dt);
    var dx = vel * dt;
    dist += dx;
    // Salto con altura variable
    var g = 2600;
    if (!eco.enSuelo) {
      if (eco.pulsado && eco.vy < 0 && eco.tiempoPulsado < 0.24) { g *= 0.42; eco.tiempoPulsado += dt; }
      if (eco.bajar) g *= 2.4;
      eco.vy += g * dt; eco.y += eco.vy * dt;
      if (eco.y >= reposo()) { eco.y = reposo(); eco.vy = 0; eco.enSuelo = true; }
    }
    // Obstáculos y luces
    proximo -= dx; proximaLuz -= dx;
    if (proximo <= 0) {
      crearNudos(W + 30);
      var hueco = vel * (0.62 + Math.random() * 0.75) + 170;
      proximo = hueco;
    }
    if (proximaLuz <= 0) {
      destellos.push({ x: W + 20, y: suelo - 34 - Math.random() * 84, f: Math.random() * 6, tomada: 0 });
      proximaLuz = 260 + Math.random() * 520;
    }
    nudos.forEach(function (n) { n.x -= dx; n.giro += dt * 1.5; });
    chispas.forEach(function (c) { c.x -= dx * 1.15; c.f += dt * 10; });
    destellos.forEach(function (d) { d.x -= dx; if (d.tomada) d.tomada += dt * 3; });
    nudos = nudos.filter(function (n) { return n.x > -40; });
    chispas = chispas.filter(function (c) { return c.x > -40; });
    destellos = destellos.filter(function (d) { return d.x > -30 && d.tomada < 1; });
    // Estela de Eco
    estela.push({ x: ecoX, y: eco.y, v: 1 });
    estela.forEach(function (e) { e.x -= dx * 0.6; e.v -= dt * 6; });
    estela = estela.filter(function (e) { return e.v > 0; });
    // Choques (con algo de perdón)
    var rEco = R * 0.78;
    for (var i = 0; i < nudos.length; i++) {
      var n = nudos[i], dxn = n.x - ecoX, dyn = (suelo - n.s * 0.9) - eco.y;
      if (dxn * dxn + dyn * dyn < Math.pow(rEco + n.s * 0.72, 2)) return chocar();
    }
    for (var j = 0; j < chispas.length; j++) {
      var c = chispas[j], dxc = c.x - ecoX, dyc = c.y - eco.y;
      if (dxc * dxc + dyc * dyc < Math.pow(rEco + c.r * 0.8, 2)) return chocar();
    }
    destellos.forEach(function (d) {
      if (d.tomada) return;
      var dxd = d.x - ecoX, dyd = d.y - eco.y;
      if (dxd * dxd + dyd * dyd < Math.pow(R + 12, 2)) {
        d.tomada = 0.01; bono += 25; luces++; eco.brillo = 1;
        if (luces % 10 === 0) avisos.hablar('luces', { luces: luces });
      }
    });
    var p = puntos();
    if (hitoDicho < HITOS.length && p >= HITOS[hitoDicho]) { avisos.hablar('hito', { puntos: HITOS[hitoDicho] }); hitoDicho++; }
    avisos.puntos(p);
  }

  function chocar() {
    estado = 'fin'; eco.golpe = 1;
    if (navigator.vibrate) { try { navigator.vibrate(40); } catch (e) { /* sin vibración */ } }
    avisos.fin(puntos());
  }

  // ---------- Dibujo ----------
  function pintarFondo(t, mov) {
    ctx.clearRect(0, 0, W, H);
    [[lejos, 0.08, 0.35], [medio, 0.22, 0.6]].forEach(function (cfg) {
      var c = cfg[0], des = (mov * cfg[1]) % c.ancho;
      for (var rep = -1; rep * c.ancho < W + c.ancho; rep++) {
        var base = rep * c.ancho - des;
        c.n.forEach(function (n, i) {
          var x = base + n.x, y = 16 + n.y * (suelo - 40);
          if (x < -20 || x > W + 20) return;
          var sig = c.n[(i + 3) % c.n.length], x2 = base + sig.x, y2 = 16 + sig.y * (suelo - 40);
          if (Math.abs(x2 - x) < 140) {
            ctx.strokeStyle = 'rgba(129,140,248,' + (cfg[2] * 0.16).toFixed(3) + ')'; ctx.lineWidth = 0.6;
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
          }
          var lat = quieto ? 0.7 : 0.5 + 0.5 * Math.sin(t * 1.3 + n.f);
          ctx.fillStyle = 'rgba(125,211,252,' + (cfg[2] * (0.35 + lat * 0.5)).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(x, y, n.r, 0, Math.PI * 2); ctx.fill();
        });
      }
    });
  }

  function pintarHilo(t, mov) {
    var g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, 'rgba(45,212,191,0)'); g.addColorStop(0.08, 'rgba(45,212,191,0.85)');
    g.addColorStop(0.92, 'rgba(129,140,248,0.85)'); g.addColorStop(1, 'rgba(129,140,248,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, suelo); ctx.lineTo(W, suelo); ctx.stroke();
    var paso = 84, des = mov % paso;
    for (var x = -des, k = Math.floor(mov / paso); x < W + paso; x += paso, k++) {
      var arriba = k % 2 === 0, largo = 10 + (Math.abs(k * 7) % 5) * 4;
      ctx.strokeStyle = 'rgba(94,234,212,0.28)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x, suelo);
      ctx.lineTo(x + (arriba ? 12 : -10), suelo + (arriba ? largo : largo * 0.8)); ctx.stroke();
      ctx.fillStyle = 'rgba(94,234,212,0.55)';
      ctx.beginPath(); ctx.arc(x + (arriba ? 12 : -10), suelo + (arriba ? largo : largo * 0.8), 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0B1530'; ctx.strokeStyle = 'rgba(94,234,212,0.9)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, suelo, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // Pulsos de luz que corren por el hilo
    if (!quieto) {
      for (var p = 0; p < 2; p++) {
        var px = W - ((t * 260 + p * W * 0.55) % (W + 120));
        var gp = ctx.createRadialGradient(px, suelo, 0, px, suelo, 26);
        gp.addColorStop(0, 'rgba(125,211,252,0.85)'); gp.addColorStop(1, 'rgba(125,211,252,0)');
        ctx.fillStyle = gp; ctx.fillRect(px - 26, suelo - 26, 52, 52);
      }
    }
  }

  function pintarNudo(n) {
    var cx = n.x, cy = suelo - n.s * 0.9;
    var h = ctx.createRadialGradient(cx, cy, 0, cx, cy, n.s * 1.8);
    h.addColorStop(0, 'rgba(251,113,133,0.28)'); h.addColorStop(1, 'rgba(251,113,133,0)');
    ctx.fillStyle = h; ctx.beginPath(); ctx.arc(cx, cy, n.s * 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    n.picos.forEach(function (pk, i) {
      var a = n.giro + (i / n.picos.length) * Math.PI * 2, r1 = n.s * pk, a2 = a + Math.PI / n.picos.length;
      var x1 = cx + Math.cos(a) * r1, y1 = cy + Math.sin(a) * r1;
      if (i === 0) ctx.moveTo(x1, y1); else ctx.lineTo(x1, y1);
      ctx.lineTo(cx + Math.cos(a2) * n.s * 0.42, cy + Math.sin(a2) * n.s * 0.42);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(76,5,25,0.9)'; ctx.fill();
    ctx.strokeStyle = '#FB7185'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = '#FDA4AF'; ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, Math.PI * 2); ctx.fill();
    // Raíz en el hilo
    ctx.strokeStyle = 'rgba(251,113,133,0.6)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(cx, cy + n.s * 0.4); ctx.lineTo(cx, suelo); ctx.stroke();
  }

  function pintarChispa(c) {
    ctx.strokeStyle = '#FB7185'; ctx.lineWidth = 2; ctx.lineJoin = 'miter';
    ctx.beginPath();
    for (var i = 0; i <= 6; i++) {
      var x = c.x - c.r * 1.4 + i * (c.r * 2.8 / 6), y = c.y + (i % 2 ? -1 : 1) * c.r * 0.55 * Math.sin(c.f + i);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    var h = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r * 2.2);
    h.addColorStop(0, 'rgba(251,113,133,0.25)'); h.addColorStop(1, 'rgba(251,113,133,0)');
    ctx.fillStyle = h; ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 2.2, 0, Math.PI * 2); ctx.fill();
  }

  function pintarLuz(d, t) {
    var k = d.tomada, r = 5 + Math.sin(t * 4 + d.f) * 1.2 + k * 14, al = 1 - k;
    var h = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, r * 3);
    h.addColorStop(0, 'rgba(94,234,212,' + (0.55 * al).toFixed(3) + ')'); h.addColorStop(1, 'rgba(94,234,212,0)');
    ctx.fillStyle = h; ctx.beginPath(); ctx.arc(d.x, d.y, r * 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(240,253,250,' + al.toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(d.x, d.y, k ? r * 0.4 : 3, 0, Math.PI * 2); ctx.fill();
    if (k) { ctx.strokeStyle = 'rgba(94,234,212,' + al.toFixed(3) + ')'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(d.x, d.y, r, 0, Math.PI * 2); ctx.stroke(); }
  }

  function pintar(t) {
    if (!W) return;
    var mov = dist + t * (estado === 'portada' && !quieto ? 40 : 0);
    pintarFondo(t, mov); pintarHilo(t, mov);
    destellos.forEach(function (d) { pintarLuz(d, t); });
    nudos.forEach(pintarNudo); chispas.forEach(pintarChispa);
    estela.forEach(function (e) {
      ctx.fillStyle = 'rgba(94,234,212,' + (e.v * 0.12).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(e.x - 6, e.y, R * 0.45 * e.v, 0, Math.PI * 2); ctx.fill();
    });
    var flota = estado === 'juega' || quieto ? 0 : Math.sin(t * 2) * 3;
    dibujarEco(ctx, ecoX, eco.y + flota, R, quieto && estado !== 'juega' ? 0 : t, eco);
  }

  // ---------- Bucle ----------
  function bucle(ahora) {
    cuadro = 0;
    var dt = Math.min(0.033, (ahora - antes) / 1000 || 0.016);
    antes = ahora; reloj += dt;
    eco.brillo = Math.max(0, eco.brillo - dt * 2.5);
    eco.habla = Math.max(0, eco.habla - dt * 0.6);
    if (estado === 'fin') eco.golpe = Math.max(0.25, eco.golpe - dt * 1.5);
    if (estado === 'juega') avanzar(dt);
    pintar(reloj);
    var sigue = estado === 'juega' || (!quieto && !document.hidden) || eco.golpe > 0.26;
    if (sigue) cuadro = requestAnimationFrame(bucle);
  }
  function arrancar() { if (!cuadro) { antes = performance.now(); cuadro = requestAnimationFrame(bucle); } }

  if (window.ResizeObserver) new ResizeObserver(medir).observe(lienzo); else window.addEventListener('resize', medir);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && estado === 'juega') { estado = 'pausa'; avisos.pausa(); }
    if (!document.hidden) arrancar();
  });
  medir(); arrancar();

  return {
    empezar: function (lento) {
      if (estado !== 'pausa') { despacio = !!lento; reiniciar(); avisos.hablar('empieza', {}); }
      estado = 'juega'; arrancar();
    },
    saltar: function () {
      if (estado !== 'juega') return false;
      if (eco.enSuelo) { eco.vy = -760; eco.enSuelo = false; eco.pulsado = true; eco.tiempoPulsado = 0; eco.bajar = false; }
      return true;
    },
    soltar: function () { eco.pulsado = false; },
    bajar: function (si) { eco.bajar = si; },
    hablando: function () { eco.habla = 1; arrancar(); },
    estado: function () { return estado; },
    ancla: function () { return { x: ecoX, y: reposo() - R - 14 }; }
  };
}
