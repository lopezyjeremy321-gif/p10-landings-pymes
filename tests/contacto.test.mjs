import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHmac } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const P10 = resolve(import.meta.dirname, '..');
const valid = {
  clinica: { nombre: 'Ana Pérez', telefono: '+1 809 555 0100', franja: 'manana', consentimiento: true },
  abogado: { nombre: 'Ana Pérez', telefono: '+1 809 555 0100', area: 'laboral', mensaje: 'Me despidieron sin aviso previo.', consentimiento: true },
  taller: { nombre: 'Ana Pérez', telefono: '+1 809 555 0100', matricula: 'A123456', servicio: 'frenos', consentimiento: true },
};
const FULL_ENV = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'pk_test', RESEND_API_KEY: 'rk', NOTIFY_TO: 'a@b.c', NOTIFY_FROM: 'd@e.f' };

async function boot(landing, { tsOk = true, env = {}, max = 5 } = {}) {
  const fetchLog = [];
  const { createContactoHandler } = await import(pathToFileURL(`${P10}/${landing}/lib/handler.js`).href);
  const { createLimiter } = await import(pathToFileURL(`${P10}/${landing}/lib/ratelimit.js`).href);
  const { schema, resumen } = await import(pathToFileURL(`${P10}/${landing}/api/contacto.js`).href);
  const fetchImpl = async (url, opts) => {
    fetchLog.push({ url: String(url), opts });
    if (String(url).includes('siteverify')) return { json: async () => ({ success: tsOk }) };
    return { ok: true, status: 201 };
  };
  const handler = createContactoHandler({ landing, schema, resumen, env: { TURNSTILE_MODE: 'test', ...env }, fetchImpl, limiter: createLimiter({ max, windowMs: 60000 }), log: () => {} });
  const srv = http.createServer(handler);
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const post = (body, headers = {}, raw) =>
    fetch(base + '/', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base, ...headers }, body: raw ?? JSON.stringify(body) });
  return { srv, base, post, fetchLog };
}

for (const landing of ['clinica', 'abogado', 'taller']) {
  test(`${landing}: envio valido -> 200 modo demostracion y sin correo`, async () => {
    const t = await boot(landing);
    const r = await t.post({ ...valid[landing], turnstile: 'XXXX.DUMMY.TOKEN.XXXX' });
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.ok, true);
    assert.equal(j.entregado, false);
    assert.equal(j.modo, 'demostracion');
    assert.equal(t.fetchLog.filter((x) => x.url.includes('resend')).length, 0);
    t.srv.close();
  });
  test(`${landing}: sin token Turnstile -> 403`, async () => {
    const t = await boot(landing);
    assert.equal((await t.post(valid[landing])).status, 403);
    t.srv.close();
  });
  test(`${landing}: Turnstile rechazado -> 403`, async () => {
    const t = await boot(landing, { tsOk: false });
    assert.equal((await t.post({ ...valid[landing], turnstile: 'x' })).status, 403);
    t.srv.close();
  });
  test(`${landing}: campo extra role / __proto__ -> 422 (strict)`, async () => {
    const t = await boot(landing);
    assert.equal((await t.post({ ...valid[landing], role: 'admin', turnstile: 'x' })).status, 422);
    const proto = '{"turnstile":"x","__proto__":{"admin":true},"nombre":"Ana Perez","telefono":"8095550100","consentimiento":true}';
    assert.equal((await t.post(null, {}, proto)).status, 422);
    t.srv.close();
  });
  test(`${landing}: CRLF, NUL y HTML en nombre -> 422`, async () => {
    const t = await boot(landing);
    for (const nombre of ['Ana\r\nBcc: evil@x.com', 'Ana\nSubject: hola', '<script>alert(1)</script>', 'Ana Pérez', 'A\u0000na']) {
      const r = await t.post({ ...valid[landing], nombre, turnstile: 'x' });
      assert.equal(r.status, 422, JSON.stringify(nombre));
      assert.ok(!JSON.stringify(await r.json()).includes('script'));
    }
    t.srv.close();
  });
  test(`${landing}: sin consentimiento / telefono invalido -> 422`, async () => {
    const t = await boot(landing);
    assert.equal((await t.post({ ...valid[landing], consentimiento: false, turnstile: 'x' })).status, 422);
    assert.equal((await t.post({ ...valid[landing], telefono: 'abc<>', turnstile: 'x' })).status, 422);
    t.srv.close();
  });
  test(`${landing}: cuerpo de 10 MB -> 413`, async () => {
    const t = await boot(landing);
    const big = JSON.stringify({ ...valid[landing], nombre: 'a'.repeat(10 * 1024 * 1024), turnstile: 'x' });
    const r = await t.post(null, {}, big);
    assert.equal(r.status, 413);
    t.srv.close();
  });
  test(`${landing}: origen ajeno 403, tipo no JSON 415, GET 405`, async () => {
    const t = await boot(landing);
    assert.equal((await t.post({ ...valid[landing], turnstile: 'x' }, { Origin: 'https://evil.example' })).status, 403);
    assert.equal((await t.post(null, { 'Content-Type': 'text/plain' }, 'x')).status, 415);
    assert.equal((await fetch(t.base, { method: 'GET' })).status, 405);
    t.srv.close();
  });
  test(`${landing}: JSON roto o array -> 400`, async () => {
    const t = await boot(landing);
    assert.equal((await t.post(null, {}, '{no json')).status, 400);
    assert.equal((await t.post(null, {}, '[1,2]')).status, 400);
    t.srv.close();
  });
  test(`${landing}: honeypot lleno -> 200 neutro sin guardar ni enviar`, async () => {
    const t = await boot(landing, { env: FULL_ENV });
    const r = await t.post({ ...valid[landing], sitio_web: 'http://spam', turnstile: 'x' });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).modo, 'ignorado');
    assert.equal(t.fetchLog.length, 0);
    t.srv.close();
  });
  test(`${landing}: 20 envios en un minuto -> 429 desde el sexto`, async () => {
    const t = await boot(landing);
    const codes = [];
    for (let i = 0; i < 20; i++) codes.push((await t.post({ ...valid[landing], turnstile: 'x' })).status);
    assert.deepEqual(codes.slice(0, 5), [200, 200, 200, 200, 200]);
    assert.ok(codes.slice(5).every((c) => c === 429), codes.join(','));
    t.srv.close();
  });
  test(`${landing}: con Supabase y Resend guarda (clave publicable) y avisa con asunto fijo`, async () => {
    const t = await boot(landing, { env: FULL_ENV });
    const j = await (await t.post({ ...valid[landing], turnstile: 'x' })).json();
    assert.equal(j.guardado, true);
    assert.equal(j.entregado, true);
    const sb = t.fetchLog.find((x) => x.url.includes('/rest/v1/p10_leads'));
    assert.equal(sb.opts.headers.Prefer, 'return=minimal');
    assert.ok(!sb.opts.body.includes('turnstile'));
    const mail = JSON.parse(t.fetchLog.find((x) => x.url.includes('resend')).opts.body);
    assert.ok(!/[\r\n]/.test(mail.subject));
    t.srv.close();
  });
  test(`${landing}: sin secreto Turnstile fuera de modo prueba -> 503`, async () => {
    const t = await boot(landing, { env: { TURNSTILE_MODE: '' } });
    assert.equal((await t.post({ ...valid[landing], turnstile: 'x' })).status, 503);
    t.srv.close();
  });
}

test('webhook Cal.com: firma valida 200, invalida 401, sin secreto 503', async () => {
  const { createCalWebhook } = await import(pathToFileURL(`${P10}/clinica/lib/cal-webhook.js`).href);
  const run = async (env, headers, body) => {
    const srv = http.createServer(createCalWebhook({ env, log: () => {} }));
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const r = await fetch(`http://127.0.0.1:${srv.address().port}`, { method: 'POST', headers, body });
    srv.close();
    return r.status;
  };
  const body = JSON.stringify({ triggerEvent: 'BOOKING_CREATED', payload: {} });
  const good = createHmac('sha256', 's3cr3t').update(body).digest('hex');
  assert.equal(await run({ CAL_WEBHOOK_SECRET: 's3cr3t' }, { 'x-cal-signature-256': good }, body), 200);
  assert.equal(await run({ CAL_WEBHOOK_SECRET: 's3cr3t' }, { 'x-cal-signature-256': 'deadbeef' }, body), 401);
  assert.equal(await run({ CAL_WEBHOOK_SECRET: 's3cr3t' }, {}, body), 401);
  assert.equal(await run({}, { 'x-cal-signature-256': good }, body), 503);
});
