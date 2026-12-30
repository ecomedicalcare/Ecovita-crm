// La página de pausa: lo que dice Eco, el marcador, los controles y la revisión de si Ecognia ya volvió.
/* global crearJuego */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var quieto = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var CLAVE = 'ecognia-pausa-record', volvio = false, ultimo = 0, finEn = 0;
  var record = 0;
  try { record = parseInt(localStorage.getItem(CLAVE) || '0', 10) || 0; } catch (e) { record = 0; }
  $('anio').textContent = String(new Date().getFullYear());
  var cinco = function (n) { return ('00000' + Math.min(99999, n)).slice(-5); };
  $('record').textContent = cinco(record);

  // ---------- Lo que dice Eco ----------
  var FRASES = {
    saludo: ['Hola, soy <strong>Eco</strong>. Estoy ayudando con la actualización. ¿Jugamos mientras tanto?'],
    empieza: ['Salta los nudos y junta las luces. ¡Vamos!', 'Yo corro, tú saltas. Trato hecho.', 'Toca para saltar; si lo mantienes, salto más alto.'],
    hito100: ['¡Cien! Buen ritmo.'],
    hito250: ['Doscientas cincuenta. La red ya va más rápido, atento.'],
    hito500: ['¡Quinientas! Esto es trabajo en equipo.'],
    hito1000: ['¡Mil sinapsis! <strong>Tu clínica, conectada.</strong>'],
    hito: ['Sigues sumando. Yo no me canso, ¿y tú?', 'Vas muy bien. La red está encendida.'],
    luces: ['Cada luz que juntas enciende un poco más la red.', 'Diez luces más. Me siento más despierto.'],
    choque: ['Ese nudo me enredó. ¿Otra vez?', 'Casi. La próxima lo saltamos.', 'Uy, interferencia. Vamos de nuevo.'],
    record: ['¡Nuevo récord! <strong>{n}</strong> sinapsis.'],
    pausa: ['Te espero aquí. Toca para seguir.'],
    espera: ['Sigo revisando. Te aviso apenas esté listo.', 'Ordenando, revisando y guardando. Ya casi.', 'Mientras tanto, la red sigue encendida.'],
    volvio: ['¡Ecognia volvió! Ya puedes entrar.']
  };
  var globo = $('globo'), portada = $('portada'), tapa = 0;
  function decir(clave, datos, ms) {
    var lista = FRASES[clave] || FRASES.hito, txt = lista[Math.floor(Math.random() * lista.length)];
    globo.innerHTML = txt.replace('{n}', datos && datos.n != null ? String(datos.n) : '');
    var a = juego.ancla(), caja = globo.parentNode;
    globo.style.left = Math.max(12, Math.min(a.x - 28, caja.clientWidth - globo.offsetWidth - 12)) + 'px';
    var arriba = a.y - globo.offsetHeight, boton = $('jugar');
    if (!portada.hidden) arriba = Math.max(arriba, boton.offsetTop + boton.offsetHeight + 8);
    globo.style.top = Math.max(8, arriba) + 'px';
    globo.classList.add('ve'); caja.classList.add('habla'); juego.hablando(); ultimo = Date.now();
    clearTimeout(tapa);
    if (ms !== 0) tapa = setTimeout(function () { globo.classList.remove('ve'); caja.classList.remove('habla'); }, ms || 4200);
  }

  // ---------- Juego ----------
  var jugarTexto = $('jugarTexto'), puntosEl = $('puntos'), despacio = $('despacio');
  if (quieto) despacio.checked = true;
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) $('ayuda').textContent = 'Toca la pantalla para saltar; mantén para saltar más alto';
  var juego = crearJuego($('lienzo'), {
    hablar: function (que, d) {
      if (que === 'hito') decir(FRASES['hito' + d.puntos] ? 'hito' + d.puntos : 'hito', d, 2600);
      else decir(que, d, que === 'empieza' ? 2600 : 3000);
    },
    puntos: function (n) { puntosEl.textContent = cinco(n); },
    fin: function (n) {
      finEn = Date.now();
      var nuevo = n > record;
      if (nuevo) { record = n; try { localStorage.setItem(CLAVE, String(n)); } catch (e) { /* sin memoria local */ } $('record').textContent = cinco(n); }
      decir(nuevo && n > 0 ? 'record' : 'choque', { n: n }, 0);
      jugarTexto.textContent = 'Jugar otra vez'; portada.hidden = false;
      setTimeout(function () { $('jugar').focus({ preventScroll: true }); }, 50);
    },
    pausa: function () { jugarTexto.textContent = 'Seguir jugando'; portada.hidden = false; decir('pausa', {}, 0); }
  });

  function empezar() {
    if (juego.estado() === 'juega' || Date.now() - finEn < 600) return;
    portada.hidden = true; juego.empezar(despacio.checked); $('lienzo').focus({ preventScroll: true });
  }
  $('jugar').addEventListener('click', function (e) { e.stopPropagation(); empezar(); });

  var lienzo = $('lienzo');
  lienzo.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    if (!juego.saltar()) empezar();
  });
  window.addEventListener('pointerup', function () { juego.soltar(); });
  window.addEventListener('pointercancel', function () { juego.soltar(); });
  document.addEventListener('keydown', function (e) {
    var t = e.target, enControl = t && (t.tagName === 'INPUT' || t.tagName === 'BUTTON');
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      if (enControl && juego.estado() !== 'juega') return;
      e.preventDefault();
      if (e.repeat) return;
      if (!juego.saltar()) empezar();
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      if (juego.estado() === 'juega') { e.preventDefault(); juego.bajar(true); }
    } else if (e.code === 'Enter' && t === lienzo) { empezar(); }
  });
  document.addEventListener('keyup', function (e) {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') juego.soltar();
    if (e.code === 'ArrowDown' || e.code === 'KeyS') juego.bajar(false);
  });

  setTimeout(function () { if (juego.estado() === 'portada') decir('saludo', {}, 6000); }, 700);
  setInterval(function () {
    if (volvio || juego.estado() === 'juega' || Date.now() - ultimo < 25000) return;
    decir('espera', {}, 4200);
  }, 30000);

  // ---------- ¿Ya volvió Ecognia? ----------
  // Mientras app_offline.htm esté en el servidor, cualquier dirección responde esta página con 503. Cuando se borra, /api/health
  // responde 200: entonces se avisa y, si no estás jugando, se entra sola a los pocos segundos.
  var cada = 20, cuenta = 0, enlace = location.pathname.indexOf('/api/') === 0 ? '/' : location.href;
  function revisar() {
    if (volvio || !/^https?:$/.test(location.protocol) || !window.fetch) return;
    fetch('/api/health?pausa=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' })
      .then(function (r) { if (r.ok && r.status === 200) listo(); })
      .catch(function () { /* sigue en pausa o sin conexión */ });
  }
  function listo() {
    volvio = true;
    $('estado').classList.add('listo'); $('estadoTexto').textContent = 'Ecognia está en línea';
    $('revision').textContent = 'Listo';
    $('aviso').hidden = false; decir('volvio', {}, 0);
    if (juego.estado() !== 'juega') {
      cuenta = 5;
      var reloj = setInterval(function () {
        if (juego.estado() === 'juega') { clearInterval(reloj); $('avisoSub').textContent = 'Puedes entrar cuando termines la partida.'; return; }
        $('avisoSub').textContent = 'Entrando en ' + cuenta + (cuenta === 1 ? ' segundo' : ' segundos') + '.';
        if (cuenta-- <= 0) { clearInterval(reloj); location.replace(enlace); }
      }, 1000);
    } else {
      $('avisoSub').textContent = 'Puedes entrar cuando termines la partida.';
    }
  }
  $('entrar').addEventListener('click', function () { location.replace(enlace); });
  setInterval(revisar, cada * 1000);
  setTimeout(revisar, 4000);

  // ---------- Red neuronal de fondo (muy suave) ----------
  var red = $('red'), rc = red.getContext('2d'), nodos = [], ancho = 0, alto = 0, oscuro = false;
  function medirRed() {
    var d = Math.min(window.devicePixelRatio || 1, 2);
    ancho = window.innerWidth; alto = window.innerHeight;
    red.width = ancho * d; red.height = alto * d; rc.setTransform(d, 0, 0, d, 0, 0);
    oscuro = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var n = ancho < 600 ? 22 : 44;
    nodos = [];
    for (var i = 0; i < n; i++) nodos.push({ x: Math.random() * ancho, y: Math.random() * alto, vx: (Math.random() - 0.5) * 0.12, vy: (Math.random() - 0.5) * 0.12 });
    pintarRed();
  }
  function pintarRed() {
    rc.clearRect(0, 0, ancho, alto);
    var linea = oscuro ? '94,234,212' : '13,148,136', punto = oscuro ? '125,211,252' : '79,70,229';
    for (var i = 0; i < nodos.length; i++) {
      var a = nodos[i];
      for (var j = i + 1; j < nodos.length; j++) {
        var b = nodos[j], d2 = (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
        if (d2 < 26000) { rc.strokeStyle = 'rgba(' + linea + ',' + (0.1 * (1 - d2 / 26000)).toFixed(3) + ')'; rc.lineWidth = 1; rc.beginPath(); rc.moveTo(a.x, a.y); rc.lineTo(b.x, b.y); rc.stroke(); }
      }
      rc.fillStyle = 'rgba(' + punto + ',' + (oscuro ? 0.35 : 0.22) + ')';
      rc.beginPath(); rc.arc(a.x, a.y, 1.6, 0, Math.PI * 2); rc.fill();
    }
  }
  function moverRed() {
    if (!document.hidden) {
      nodos.forEach(function (n) { n.x += n.vx; n.y += n.vy; if (n.x < 0 || n.x > ancho) n.vx *= -1; if (n.y < 0 || n.y > alto) n.vy *= -1; });
      pintarRed();
    }
    setTimeout(function () { requestAnimationFrame(moverRed); }, 66);
  }
  window.addEventListener('resize', medirRed);
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', medirRed);
  }
  medirRed();
  if (!quieto) moverRed();
})();
