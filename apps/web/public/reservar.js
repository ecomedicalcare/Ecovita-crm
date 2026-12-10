/*
 * Ecognia · reservas desde la página web de la clínica (lim-3). Se pone una sola vez en la página web:
 *   <script src="https://TU-ECOGNIA/reservar.js" data-api="https://TU-API" defer></script>
 * (data-api solo hace falta si la API vive en otro dominio que Ecognia).
 *
 * 1. Enlaces o botones con data-ecognia-reservar → abren la página /reservar de Ecognia.
 * 2. Un formulario con data-ecognia-cita → se envía a Ecognia sin salir de la página. Campos: nombre, email, telefono,
 *    fecha (AAAA-MM-DD o DD/MM/AAAA), estudio o item_id, y opcionales documento, hora, mensaje e imagen. La verificación
 *    (Turnstile o reCAPTCHA) debe usar las mismas claves que el login de Ecognia, con el dominio de la web agregado.
 *    El mensaje sale en el elemento data-ecognia-mensaje del formulario (si no hay, se crea al final).
 * El dominio de la página web debe estar en WEB_RESERVA_ORIGENES de la API. Sin JS en línea: todo vive en este archivo.
 */
(function () {
  'use strict';
  var yo = document.currentScript;
  var app = yo ? new URL(yo.src).origin : '';
  var api = ((yo && yo.getAttribute('data-api')) || app).replace(/\/$/, '');

  function enlazar() {
    document.querySelectorAll('[data-ecognia-reservar]').forEach(function (el) {
      var url = app + '/reservar';
      if (el.tagName === 'A') el.setAttribute('href', url);
      else el.addEventListener('click', function () { window.location.href = url; });
    });
  }

  function avisar(form, texto, ok) {
    var caja = form.querySelector('[data-ecognia-mensaje]');
    if (!caja) {
      caja = document.createElement('p');
      caja.setAttribute('data-ecognia-mensaje', '');
      form.appendChild(caja);
    }
    caja.setAttribute('role', ok ? 'status' : 'alert');
    caja.setAttribute('data-estado', ok ? 'ok' : 'error');
    caja.textContent = texto;
  }

  function reiniciarVerificacion() {
    try { if (window.grecaptcha && window.grecaptcha.reset) window.grecaptcha.reset(); } catch (e) { /* nada */ }
    try { if (window.turnstile && window.turnstile.reset) window.turnstile.reset(); } catch (e) { /* nada */ }
  }

  function conectar(form) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var boton = form.querySelector('[type=submit]');
      if (boton) boton.disabled = true;
      avisar(form, 'Enviando tu reserva…', true);
      fetch(api + '/api/publico/cita', { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; });
        })
        .then(function (x) {
          if (x.ok) {
            form.reset();
            avisar(form, (x.d.msg || '¡Tu cita fue registrada!') + (x.d.id ? ' Número de reserva: #' + x.d.id + '.' : ''), true);
          } else avisar(form, x.d.error || 'No se pudo registrar la cita. Inténtalo de nuevo.', false);
        })
        .catch(function () { avisar(form, 'No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.', false); })
        .then(function () {
          reiniciarVerificacion();
          if (boton) boton.disabled = false;
        });
    });
  }

  function iniciar() {
    enlazar();
    document.querySelectorAll('form[data-ecognia-cita]').forEach(conectar);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
