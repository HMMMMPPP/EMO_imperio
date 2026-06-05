'use strict';
/**
 * Builds + imports the EMO_imperio_subscribe n8n workflow into staging.
 * Reads config from env (never commit secrets). Writes the workflow JSON to
 * EMO_imperio_subscribe.json for version control, then creates + activates it.
 *
 * Required env:
 *   N8N_BASE              e.g. https://n8n.staging.arellanoglobal.cloud
 *   N8N_API_KEY           n8n public API key
 *   HMAC_SECRET           shared secret (matches Express N8N_WEBHOOK_SECRET)
 *   NOCODB_BASE_URL       e.g. https://data.staging.arellanoglobal.cloud
 *   NOCODB_TABLE_ID       imperio_leads table id
 *   NOCODB_CRED_ID        n8n httpHeaderAuth credential id (xc-token)
 *   NOCODB_CRED_NAME
 *   POSTMARK_CRED_ID      n8n httpHeaderAuth credential id (X-Postmark-Server-Token)
 *   POSTMARK_CRED_NAME
 *   EMAIL_FROM            e.g. Emotion ... <notifications@arellanoglobal.org>
 *   EMAIL_HTML_PATH       path to material-email.html
 *   WEBHOOK_PATH          e.g. emo-imperio-subscribe
 */
const fs = require('fs');
const https = require('https');
const path = require('path');

const env = process.env;
function need(k){ if(!env[k]) { console.error('Missing env: '+k); process.exit(1);} return env[k]; }

const N8N_BASE   = need('N8N_BASE');
const API_KEY    = need('N8N_API_KEY');
const WH_CRED_ID = need('WEBHOOK_TOKEN_CRED_ID');
const WH_CRED_NM = need('WEBHOOK_TOKEN_CRED_NAME');
const NC_BASE    = need('NOCODB_BASE_URL');
const NC_TABLE   = need('NOCODB_TABLE_ID');
const NC_CRED_ID = need('NOCODB_CRED_ID');
const NC_CRED_NM = need('NOCODB_CRED_NAME');
const PM_CRED_ID = need('POSTMARK_CRED_ID');
const PM_CRED_NM = need('POSTMARK_CRED_NAME');
const EMAIL_FROM = need('EMAIL_FROM');
const HTML_PATH  = need('EMAIL_HTML_PATH');
const WH_PATH    = env.WEBHOOK_PATH || 'emo-imperio-subscribe';
const EMAIL_SUBJECT = 'Tu material de la conferencia «Imperio de Llantas en TikTok» 🚀';

const emailHtml = fs.readFileSync(HTML_PATH, 'utf8');

// ── Code node: validate, build email + lead fields ───────────────────────────
// (Auth is enforced upstream by the Webhook node's Header Auth — x-ag-webhook-token.)
const verifyCode =
`const req = $input.first().json;
const body = req.body || {};
const email = String(body.email || '').trim().toLowerCase();
if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(email)) { throw new Error('invalid email'); }
if (body.consent !== true) { throw new Error('consent required'); }
const submitted_at = body.submitted_at || new Date().toISOString();
const purge = new Date(submitted_at); purge.setMonth(purge.getMonth() + 24);
const email_html = ${JSON.stringify(emailHtml)};
return [{ json: {
  email,
  consent: true,
  consent_version: body.consent_version || '',
  consent_text_hash: body.consent_text_hash || '',
  source: body.source || 'emo-imperio-landing',
  phone: body.phone || '',
  expectativas: body.expectativas || '',
  producto_dificultad: body.producto_dificultad || '',
  aportar_conocimiento: body.aportar_conocimiento || '',
  submitted_at,
  purge_due_at: purge.toISOString(),
  email_subject: ${JSON.stringify(EMAIL_SUBJECT)},
  email_from: ${JSON.stringify(EMAIL_FROM)},
  email_html
}}];`;

const nocoInsertBody =
`={{ JSON.stringify({ email: $json.email, consent: $json.consent, consent_version: $json.consent_version, consent_text_hash: $json.consent_text_hash, source: $json.source, phone: $json.phone, expectativas: $json.expectativas, producto_dificultad: $json.producto_dificultad, aportar_conocimiento: $json.aportar_conocimiento, submitted_at: $json.submitted_at, purge_due_at: $json.purge_due_at, status: 'pending' }) }}`;

const postmarkBody =
`={{ JSON.stringify({ From: $('Verify & Build').first().json.email_from, To: $('Verify & Build').first().json.email, Subject: $('Verify & Build').first().json.email_subject, HtmlBody: $('Verify & Build').first().json.email_html, ReplyTo: 'notifications@arellanoglobal.org', MessageStream: 'outbound' }) }}`;

const nocoUpdateBody =
`={{ JSON.stringify([{ Id: $('NocoDB Insert Lead').first().json.Id, status: 'sent', material_sent_at: $now.toISO(), message_id: $json.MessageID }]) }}`;

const nodes = [
  {
    parameters: { httpMethod: 'POST', path: WH_PATH, responseMode: 'lastNode', authentication: 'headerAuth', options: {} },
    id: 'node-webhook', name: 'Webhook', type: 'n8n-nodes-base.webhook', typeVersion: 2, position: [220, 300], webhookId: 'emo-imperio-subscribe-wh',
    credentials: { httpHeaderAuth: { id: WH_CRED_ID, name: WH_CRED_NM } }
  },
  {
    parameters: { jsCode: verifyCode },
    id: 'node-verify', name: 'Verify & Build', type: 'n8n-nodes-base.code', typeVersion: 2, position: [460, 300]
  },
  {
    parameters: {
      method: 'POST', url: `${NC_BASE}/api/v2/tables/${NC_TABLE}/records`,
      authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth',
      sendBody: true, specifyBody: 'json', jsonBody: nocoInsertBody,
      options: { timeout: 15000 }
    },
    id: 'node-noco-insert', name: 'NocoDB Insert Lead', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [700, 300],
    credentials: { httpHeaderAuth: { id: NC_CRED_ID, name: NC_CRED_NM } }
  },
  {
    parameters: {
      method: 'POST', url: 'https://api.postmarkapp.com/email',
      authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth',
      sendHeaders: true, headerParameters: { parameters: [ { name: 'Content-Type', value: 'application/json' }, { name: 'Accept', value: 'application/json' } ] },
      sendBody: true, specifyBody: 'json', jsonBody: postmarkBody,
      options: { timeout: 15000 }
    },
    id: 'node-postmark', name: 'Postmark Send', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [940, 300],
    credentials: { httpHeaderAuth: { id: PM_CRED_ID, name: PM_CRED_NM } }
  },
  {
    parameters: {
      method: 'PATCH', url: `${NC_BASE}/api/v2/tables/${NC_TABLE}/records`,
      authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth',
      sendBody: true, specifyBody: 'json', jsonBody: nocoUpdateBody,
      options: { timeout: 15000 }
    },
    id: 'node-noco-update', name: 'NocoDB Mark Sent', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [1180, 300],
    onError: 'continueRegularOutput',
    credentials: { httpHeaderAuth: { id: NC_CRED_ID, name: NC_CRED_NM } }
  },
  {
    parameters: { jsCode: "return [{ json: { status: 'subscribed' } }];" },
    id: 'node-respond', name: 'Respond', type: 'n8n-nodes-base.code', typeVersion: 2, position: [1420, 300]
  }
];

const connections = {
  'Webhook':            { main: [[{ node: 'Verify & Build',    type: 'main', index: 0 }]] },
  'Verify & Build':     { main: [[{ node: 'NocoDB Insert Lead', type: 'main', index: 0 }]] },
  'NocoDB Insert Lead': { main: [[{ node: 'Postmark Send',     type: 'main', index: 0 }]] },
  'Postmark Send':      { main: [[{ node: 'NocoDB Mark Sent',  type: 'main', index: 0 }]] },
  'NocoDB Mark Sent':   { main: [[{ node: 'Respond',           type: 'main', index: 0 }]] }
};

const workflow = {
  name: 'EMO_imperio_subscribe',
  nodes,
  connections,
  settings: { executionOrder: 'v1', saveManualExecutions: true, saveDataErrorExecution: 'all', saveDataSuccessExecution: 'all' }
};

// Save for version control
const outPath = path.join(__dirname, 'EMO_imperio_subscribe.json');
fs.writeFileSync(outPath, JSON.stringify(workflow, null, 2));
console.log('Wrote ' + outPath);

// ── API helper ────────────────────────────────────────────────────────────────
function api(method, urlPath, bodyObj) {
  return new Promise((resolve, reject) => {
    const u = new URL(N8N_BASE + urlPath);
    const data = bodyObj ? JSON.stringify(bodyObj) : null;
    const req = https.request({
      hostname: u.hostname, port: 443, path: u.pathname + u.search, method,
      headers: Object.assign({ 'X-N8N-API-KEY': API_KEY, 'Accept': 'application/json' },
        data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {})
    }, (res) => {
      let buf = '';
      res.on('data', c => buf += c);
      res.on('end', () => resolve({ status: res.statusCode, body: buf }));
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

(async () => {
  const create = await api('POST', '/api/v1/workflows', workflow);
  console.log('CREATE status=' + create.status);
  if (create.status >= 300) { console.error(create.body); process.exit(1); }
  const wf = JSON.parse(create.body);
  console.log('WORKFLOW_ID=' + wf.id);
  const act = await api('POST', '/api/v1/workflows/' + wf.id + '/activate');
  console.log('ACTIVATE status=' + act.status);
  if (act.status >= 300) console.error(act.body);
  console.log('WEBHOOK_URL=' + N8N_BASE + '/webhook/' + WH_PATH);
})().catch(e => { console.error(e); process.exit(1); });
