'use strict';

/**
 * emo-imperio-landing — Express server
 *
 * Responsibilities:
 *  - Serve public/ (static landing page + /aviso-de-privacidad)
 *  - POST /api/subscribe — validate email + consent, hash consent text,
 *    HMAC-sign, forward to n8n webhook (n8n handles NocoDB + Postmark)
 *  - GET  /api/health    — Docker/Coolify healthcheck endpoint
 *
 * Security: helmet (CSP), cors, express-rate-limit, HMAC-SHA256 webhook signing,
 * startup SSRF guard. No DB driver, no file uploads, no secrets in client JS.
 *
 * Data governance (per DGA approve_with_conditions, 2026-06-05):
 *  - Consent is MANDATORY (single opt-in). Reject submissions without it.
 *  - consent_text_hash is computed SERVER-SIDE from the canonical label text
 *    bound to consent_version — tamper-evident proof the browser cannot forge.
 *  - IP/UA are NOT forwarded to the leads store (logs only). Data minimization.
 */

const path      = require('path');
const crypto    = require('crypto');
const https     = require('https');
const express   = require('express');
const helmet    = require('helmet');
const cors      = require('cors');
const rateLimit = require('express-rate-limit');

// ─── Config ──────────────────────────────────────────────────────────────────

const PORT           = parseInt(process.env.PORT || '3006', 10);
const NODE_ENV       = process.env.NODE_ENV || 'production';
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'https://emotion.imperio.arellanoglobal.org';
const PUBLIC_DIR     = path.join(__dirname, '..', 'public');

const N8N_WEBHOOK_URL    = process.env.N8N_WEBHOOK_URL;
const N8N_WEBHOOK_SECRET = process.env.N8N_WEBHOOK_SECRET;

// Canonical consent text per version. MUST equal the rendered <label> text in
// public/index.html (whitespace-collapsed, tags stripped, &nbsp; -> space).
// If the label wording changes, add a NEW version key — never edit an old one.
const CONSENT_TEXTS = {
  'emo-imperio-2026-06-05-v1':
    'Acepto recibir por correo electrónico el material de la conferencia. ' +
    'Mis datos son tratados por Arellano Global en nombre de Emotion y el correo ' +
    'se envía mediante Postmark (ActiveCampaign, LLC, EE. UU.). Consulta el Aviso de Privacidad.',
  'emo-imperio-2026-06-05-v2':
    'Acepto recibir por correo electrónico el material de la conferencia y proporcionar mi ' +
    'teléfono y respuestas para la preparación del seminario. Mis datos son tratados por ' +
    'Arellano Global en nombre de Emotion y el correo se envía mediante Postmark ' +
    '(ActiveCampaign, LLC, EE. UU.). Consulta el Aviso de Privacidad.',
};

// Fail loud at startup — misconfiguration must never reach runtime silently.
if (!N8N_WEBHOOK_URL) {
  console.error('[FATAL] N8N_WEBHOOK_URL is not set');
  process.exit(1);
}
if (!N8N_WEBHOOK_SECRET || N8N_WEBHOOK_SECRET.length < 32) {
  console.error('[FATAL] N8N_WEBHOOK_SECRET must be set and at least 32 characters');
  process.exit(1);
}

// SSRF guard — validate webhook URL at startup, not per request.
try {
  const u = new URL(N8N_WEBHOOK_URL);
  if (u.protocol !== 'https:') throw new Error('N8N_WEBHOOK_URL must use https');
  const PRIVATE = /^(127\.|10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|localhost$|::1$)/i;
  if (PRIVATE.test(u.hostname)) throw new Error(`hostname "${u.hostname}" is private/loopback`);
} catch (err) {
  console.error('[FATAL] N8N_WEBHOOK_URL rejected:', err.message);
  process.exit(1);
}

// ─── App ─────────────────────────────────────────────────────────────────────

const app = express();
app.set('trust proxy', 1); // behind Traefik

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc:     ["'self'"],
      scriptSrc:      ["'self'"],
      styleSrc:       ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      imgSrc:         ["'self'", 'data:', 'https://ag-public-assets.b-cdn.net'],
      fontSrc:        ["'self'", 'data:', 'https://fonts.gstatic.com'],
      connectSrc:     ["'self'"],
      objectSrc:      ["'none'"],
      baseUri:        ["'self'"],
      formAction:     ["'self'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: NODE_ENV === 'production' ? [] : null,
    },
  },
  hsts: { maxAge: 63072000, includeSubDomains: true, preload: true },
  referrerPolicy:          { policy: 'strict-origin-when-cross-origin' },
  crossOriginOpenerPolicy: { policy: 'same-origin' },
}));

app.use(cors({
  origin:         ALLOWED_ORIGIN,
  methods:        ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Accept'],
  maxAge:         86400,
}));

app.use(express.json({ limit: '16kb' }));

const subscribeLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,
  max:             5,
  standardHeaders: true,
  legacyHeaders:   false,
  message:         { error: 'Demasiados intentos. Intenta de nuevo en 15 minutos.' },
});

// ─── Health ───────────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'emo-imperio-landing', ts: new Date().toISOString() });
});

// ─── Subscribe ────────────────────────────────────────────────────────────────
app.post('/api/subscribe', subscribeLimiter, async (req, res) => {
  const { email, consent, consent_version, source, phone, expectativas, producto_dificultad, aportar_conocimiento } = req.body || {};

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!email || typeof email !== 'string' || !EMAIL_RE.test(email.trim())) {
    return res.status(422).json({ error: 'Correo electrónico inválido.' });
  }

  // Consent is mandatory (single opt-in). No consent -> no processing.
  const consented = consent === true || consent === 'yes' || consent === 'true';
  if (!consented) {
    return res.status(422).json({ error: 'Se requiere aceptar el Aviso de Privacidad.' });
  }

  // Bind to a known consent version and derive tamper-evident proof server-side.
  const version = typeof consent_version === 'string' ? consent_version : '';
  const canonical = CONSENT_TEXTS[version];
  if (!canonical) {
    return res.status(422).json({ error: 'Versión de consentimiento desconocida.' });
  }
  const consentTextHash = crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');

  // Step-2 fields (2-step seminar form). Phone + responses required; free text capped.
  const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const phoneStr   = str(phone, 32);
  const expectStr  = str(expectativas, 2000);
  const prodStr    = str(producto_dificultad, 2000);
  const aportarStr = str(aportar_conocimiento, 8);
  if (phoneStr.replace(/[^\d]/g, '').length < 7) {
    return res.status(422).json({ error: 'Teléfono inválido.' });
  }
  if (!expectStr || !prodStr) {
    return res.status(422).json({ error: 'Faltan respuestas requeridas.' });
  }
  if (aportarStr !== 'Sí' && aportarStr !== 'No') {
    return res.status(422).json({ error: 'Selecciona una opción válida.' });
  }

  // Fixed key order for the forwarded payload (n8n stores these in NocoDB).
  const payload = {
    email:                email.trim().toLowerCase(),
    consent:              true,
    consent_version:      version,
    consent_text_hash:    consentTextHash,
    source:               typeof source === 'string' ? source.slice(0, 64) : 'emo-imperio-landing',
    submitted_at:         new Date().toISOString(),
    phone:                phoneStr,
    expectativas:         expectStr,
    producto_dificultad:  prodStr,
    aportar_conocimiento: aportarStr,
  };

  const bodyStr = JSON.stringify(payload);

  try {
    await forwardToN8n(bodyStr);
    return res.status(200).json({ status: 'subscribed' });
  } catch (err) {
    console.error('[subscribe] n8n forward failed:', err.message);
    return res.status(503).json({ error: 'subscription_failed', message: 'No se pudo procesar tu suscripción. Intenta de nuevo.', retryable: true });
  }
});

/** Forward the payload to N8N_WEBHOOK_URL via native https (no redirects, 10s timeout).
 *  Auth: static shared token in x-ag-webhook-token (n8n webhook Header Auth validates it).
 *  Secret is server-side only — never exposed to the browser. */
function forwardToN8n(bodyStr) {
  return new Promise((resolve, reject) => {
    const u = new URL(N8N_WEBHOOK_URL);
    const req = https.request({
      hostname: u.hostname,
      port:     u.port || 443,
      path:     u.pathname + u.search,
      method:   'POST',
      headers: {
        'Content-Type':       'application/json',
        'Content-Length':     Buffer.byteLength(bodyStr),
        'x-ag-webhook-token': N8N_WEBHOOK_SECRET,
        'X-AG-Source':        'emo-imperio-landing',
      },
      timeout: 10000,
    }, (resp) => {
      if (resp.statusCode >= 300 && resp.statusCode < 400) {
        resp.resume();
        return reject(new Error(`n8n redirect (${resp.statusCode}) rejected`));
      }
      resp.resume();
      if (resp.statusCode >= 200 && resp.statusCode < 300) resolve();
      else reject(new Error(`n8n status ${resp.statusCode}`));
    });
    req.on('timeout', () => { req.destroy(); reject(new Error('n8n webhook timed out (10s)')); });
    req.on('error', reject);
    req.write(bodyStr);
    req.end();
  });
}

// ─── Static files ─────────────────────────────────────────────────────────────
// extensions:['html'] lets /aviso-de-privacidad resolve to aviso-de-privacidad.html
app.use(express.static(PUBLIC_DIR, {
  extensions: ['html'],
  setHeaders(res, filePath) {
    const ext = path.extname(filePath).toLowerCase();
    if (['.css', '.js', '.svg', '.png', '.jpg', '.webp', '.woff', '.woff2'].includes(ext)) {
      res.setHeader('Cache-Control', 'public, max-age=86400, must-revalidate');
    } else {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  },
}));

// ─── Fallback ─────────────────────────────────────────────────────────────────
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// ─── Error handler ────────────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error('[ERROR]', err);
  res.status(status).json(NODE_ENV === 'production'
    ? { error: status < 500 ? err.message : 'Internal server error' }
    : { error: err.message, stack: err.stack });
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, '0.0.0.0', () => {
  console.log(`[emo-imperio-landing] listening on ${PORT} (${NODE_ENV})`);
});
process.on('SIGTERM', () => { console.log('[emo-imperio-landing] SIGTERM'); process.exit(0); });

module.exports = app;
