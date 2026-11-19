(function () {
  var f = document.querySelector('form[data-endpoint]');
  if (!f) return;
  var status = f.querySelector('[data-status]');
  var btn = f.querySelector('button[type=submit]');
  var label = btn.textContent;
  var token = '';
  var loaded = false;
  var MSG = {
    nombre: 'Escribe tu nombre (mínimo 2 letras).',
    telefono: 'Escribe un teléfono válido, por ejemplo +1 809 555 0100.',
    consentimiento: 'Marca la casilla para poder enviar la solicitud.',
    matricula: 'Escribe la matrícula con letras y números (de 4 a 10 caracteres).',
    mensaje: 'Cuéntanos tu situación en al menos 10 caracteres.',
    franja: 'Elige una franja.',
    area: 'Elige un área.',
    servicio: 'Elige un servicio.'
  };

  function loadTurnstile() {
    if (loaded) return;
    loaded = true;
    var s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = function () {
      var box = f.querySelector('[data-ts]');
      if (window.turnstile && box) {
        window.turnstile.render(box, {
          sitekey: f.getAttribute('data-sitekey'),
          callback: function (t) { token = t; },
          'expired-callback': function () { token = ''; }
        });
      }
    };
    document.head.appendChild(s);
  }
  f.addEventListener('focusin', loadTurnstile, { once: true });
  f.addEventListener('pointerdown', loadTurnstile, { once: true });

  function setError(name, text) {
    var el = f.querySelector('#e-' + name);
    var field = f.elements[name];
    var node = field && field.length && !field.tagName ? field[0] : field;
    if (el) { el.textContent = text || ''; el.hidden = !text; }
    if (node && node.setAttribute) {
      if (text) { node.setAttribute('aria-invalid', 'true'); if (el) node.setAttribute('aria-describedby', el.id); }
      else { node.removeAttribute('aria-invalid'); }
    }
  }
  function clearErrors() { Object.keys(MSG).forEach(function (n) { setError(n, ''); }); }
  function say(text) { status.textContent = text; }

  function collect() {
    var d = {};
    Array.prototype.forEach.call(f.elements, function (el) {
      if (!el.name || el.name === 'cf-turnstile-response') return;
      if (el.type === 'radio') { if (el.checked) d[el.name] = el.value; return; }
      if (el.type === 'checkbox') { d[el.name] = el.checked; return; }
      if (el.value !== '' || el.name === 'sitio_web') d[el.name] = el.value;
    });
    d.turnstile = token;
    return d;
  }

  function validate(d) {
    var bad = [];
    if (!d.nombre || d.nombre.trim().length < 2) bad.push('nombre');
    if (!/^\+?[0-9 ()\-]{7,20}$/.test((d.telefono || '').trim())) bad.push('telefono');
    if (f.elements.matricula && !/^[A-Za-z0-9 -]{4,10}$/.test((d.matricula || '').trim())) bad.push('matricula');
    if (f.elements.mensaje && (d.mensaje || '').trim().length < 10) bad.push('mensaje');
    if (d.consentimiento !== true) bad.push('consentimiento');
    return bad;
  }

  f.addEventListener('submit', function (e) {
    e.preventDefault();
    clearErrors();
    say('');
    var d = collect();
    var bad = validate(d);
    if (bad.length) {
      bad.forEach(function (n) { setError(n, MSG[n]); });
      var first = f.elements[bad[0]];
      if (first && first.focus) first.focus();
      say('Revisa ' + (bad.length === 1 ? 'el campo marcado.' : 'los campos marcados.'));
      return;
    }
    if (!d.turnstile) { loadTurnstile(); say('Falta la verificación de seguridad. Espera un momento e inténtalo otra vez.'); return; }
    btn.disabled = true;
    btn.setAttribute('aria-disabled', 'true');
    btn.textContent = 'Enviando';
    fetch(f.getAttribute('data-endpoint'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (r) {
        if (r.s === 200 && r.j.ok) {
          if (r.j.modo === 'real') say('Recibimos tu solicitud. Te contactaremos pronto.');
          else say('Solicitud recibida en modo demostración. Este negocio es ficticio: no se envió a nadie.');
          f.reset();
          token = '';
          if (window.turnstile) window.turnstile.reset();
        } else if (r.s === 422 && r.j.campos) {
          Object.keys(r.j.campos).forEach(function (n) { setError(n, MSG[n] || 'Revisa este campo.'); });
          say('Revisa los campos marcados.');
        } else if (r.s === 429) say('Hiciste demasiados intentos. Espera un minuto y vuelve a enviar.');
        else if (r.s === 403) { say('No pudimos verificar que eres una persona. Recarga la página y vuelve a enviar.'); token = ''; }
        else say('No pudimos enviar la solicitud. Inténtalo en un minuto o llama por teléfono.');
      })
      .catch(function () { say('Sin conexión con el servidor. Inténtalo de nuevo o llama por teléfono.'); })
      .then(function () { btn.disabled = false; btn.removeAttribute('aria-disabled'); btn.textContent = label; });
  });
})();
