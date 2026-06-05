/* =============================================================================
   Emotion · Imperio de Llantas en TikTok — 2-step content-gate behavior
   Step 1: email + consent  ->  Step 2: phone + 3 seminar questions  ->  submit.
   Posts everything to same-origin /api/subscribe. The server enforces consent
   and hashes the canonical label text (consent proof) per consent_version.
   ========================================================================== */
(function () {
  'use strict';

  // Must match the rendered step-1 consent <label> text the server hashes for this version.
  var CONSENT_VERSION = 'emo-imperio-2026-06-05-v2';
  var SOURCE = 'emotion-imperio-tiktok-landing';
  var ENDPOINT = '/api/subscribe';
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  var $ = function (id) { return document.getElementById(id); };

  var form    = $('form');
  var email   = $('email');
  var consent = $('consent');
  var toStep2 = $('to-step-2');
  var step1   = $('step-1');
  var step2   = $('step-2');
  var dot1    = $('dot-1');
  var dot2    = $('dot-2');
  var barFill = $('step-bar-fill');
  var phone   = $('phone');
  var expect  = $('expectativas');
  var prod    = $('producto');
  var back    = $('back-step-1');
  var submit  = $('submit');
  var err1    = $('err1');
  var err2    = $('err2');
  var done    = $('done');
  var card    = $('gate');

  if (!form) return;

  function aportarValue() {
    var r = form.querySelector('input[name="aportar"]:checked');
    return r ? r.value : '';
  }
  function digits(s) { return (s || '').replace(/[^\d]/g, ''); }

  function showErr(el, msg) { el.textContent = msg; el.hidden = false; }
  function clearErr(el) { el.hidden = true; el.textContent = ''; }

  // ── Step 1 validity ──────────────────────────────────────────────────────
  function step1Valid() { return EMAIL_RE.test((email.value || '').trim()) && consent.checked; }
  function syncStep1() { toStep2.disabled = !step1Valid(); }
  email.addEventListener('input', function () { clearErr(err1); syncStep1(); });
  consent.addEventListener('change', function () { clearErr(err1); syncStep1(); });
  syncStep1();

  // ── Step 2 validity ──────────────────────────────────────────────────────
  function step2Valid() {
    return digits(phone.value).length >= 7 &&
           (expect.value || '').trim().length > 0 &&
           (prod.value || '').trim().length > 0 &&
           aportarValue() !== '';
  }
  function syncStep2() { submit.disabled = !step2Valid(); }
  [phone, expect, prod].forEach(function (el) { el.addEventListener('input', function () { clearErr(err2); syncStep2(); }); });
  form.querySelectorAll('input[name="aportar"]').forEach(function (r) { r.addEventListener('change', function () { clearErr(err2); syncStep2(); }); });

  // ── Navigation ───────────────────────────────────────────────────────────
  function goStep(n) {
    var toTwo = n === 2;
    step1.hidden = toTwo;
    step2.hidden = !toTwo;
    dot1.classList.toggle('is-done', toTwo);
    dot1.classList.toggle('is-active', !toTwo);
    dot2.classList.toggle('is-active', toTwo);
    if (barFill) barFill.style.width = toTwo ? '100%' : '0';
    var focusEl = toTwo ? phone : email;
    if (focusEl && typeof focusEl.focus === 'function') focusEl.focus();
    if (card && typeof card.scrollIntoView === 'function') card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  toStep2.addEventListener('click', function () {
    clearErr(err1);
    if (!EMAIL_RE.test((email.value || '').trim())) { showErr(err1, 'Ingresa un correo electrónico válido.'); email.focus(); return; }
    if (!consent.checked) { showErr(err1, 'Debes aceptar el Aviso de Privacidad para continuar.'); return; }
    goStep(2);
    syncStep2();
  });
  back.addEventListener('click', function () { clearErr(err2); goStep(1); });

  // ── Final submit ─────────────────────────────────────────────────────────
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    clearErr(err2);
    if (!step2Valid()) { showErr(err2, 'Completa todos los campos para recibir el material.'); return; }

    var value = (email.value || '').trim().toLowerCase();
    submit.setAttribute('aria-busy', 'true');
    submit.disabled = true;

    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 15000);

    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        email: value,
        consent: true,
        consent_version: CONSENT_VERSION,
        source: SOURCE,
        phone: (phone.value || '').trim(),
        expectativas: (expect.value || '').trim(),
        producto_dificultad: (prod.value || '').trim(),
        aportar_conocimiento: aportarValue()
      }),
      signal: controller.signal
    })
      .then(function (res) {
        clearTimeout(timeout);
        if (res.ok) return res.json().catch(function () { return {}; });
        if (res.status === 429) throw new Error('Demasiados intentos. Espera unos minutos e intenta de nuevo.');
        if (res.status === 422) throw new Error('Revisa tus datos e inténtalo otra vez.');
        throw new Error('No pudimos procesar tu solicitud. Inténtalo de nuevo en un momento.');
      })
      .then(function () { succeed(value); })
      .catch(function (e2) {
        clearTimeout(timeout);
        var msg = e2 && e2.name === 'AbortError'
          ? 'La conexión tardó demasiado. Revisa tu internet e intenta de nuevo.'
          : (e2 && e2.message) || 'Ocurrió un error. Inténtalo de nuevo.';
        showErr(err2, msg);
        submit.setAttribute('aria-busy', 'false');
        syncStep2();
      });
  });

  function succeed(emailValue) {
    var de = $('done-email');
    if (de && emailValue) de.textContent = emailValue;
    form.hidden = true;
    var sub = card.querySelector('.card-sub');
    var head = card.querySelector('.card-head');
    var steps = card.querySelector('.steps');
    if (sub) sub.hidden = true;
    if (head) head.hidden = true;
    if (steps) steps.hidden = true;
    done.hidden = false;
    if (typeof done.scrollIntoView === 'function') done.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
})();
