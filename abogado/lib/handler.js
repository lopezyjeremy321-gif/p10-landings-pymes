import { z } from 'zod';
import { createLimiter } from './ratelimit.js';

export const SAFE_LINE = /^[^\u0000-\u001F\u007F<>\u{2028}\u{2029}]*$/u;
export const SAFE_MULTI = /^[^\u0000-\u0009\u000B-\u001F\u007F<>\u{2028}\u{2029}]*$/u;
export const line = (min, max) => z.string().trim().min(min).max(max).regex(SAFE_LINE);
export const multi = (min, max) => z.string().trim().min(min).max(max).regex(SAFE_MULTI);
export const telefono = z.string().trim().regex(/^\+?[0-9 ()\-]{7,20}$/);
export const consentimiento = z.literal(true);

export const stripCRLF = (s) => String(s).replace(/[\u0000-\u001F\u007F\u{2028}\u{2029}]+/gu, ' ').trim();
const MAX_BODY = 8192;

const json = (res, status, body, extra = {}) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(extra)) res.setHeader(k, v);
  res.end(JSON.stringify(body));
};

async function readBody(req) {
  const len = Number(req.headers['content-length'] || 0);
  if (len > MAX_BODY) return { tooBig: true };
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) return { tooBig: true };
    chunks.push(c);
  }
  return { raw: Buffer.concat(chunks).toString('utf8') };
}

export async function verifyTurnstile({ token, secret, fetchImpl }) {
  try {
    const r = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(4000),
    });
    const j = await r.json();
    return j.success === true;
  } catch {
    return false;
  }
}

// Secreto de prueba publicado por Cloudflare (siempre aprueba). Solo se usa con TURNSTILE_MODE=test.
const CF_TEST_SECRET = '1x0000000000000000000000000000000AA';

export function createContactoHandler({
  landing,
  schema,
  resumen,
  env = process.env,
  fetchImpl = globalThis.fetch,
  limiter = createLimiter({ max: 5, windowMs: 60_000 }),
  log = (o) => console.log(JSON.stringify(o)),
}) {
  return async function handler(req, res) {
    const done = (status, body, extra) => {
      log({ evt: 'contacto', landing, status });
      return json(res, status, body, extra);
    };
    if (req.method !== 'POST') return done(405, { error: 'metodo_no_permitido' }, { Allow: 'POST' });

    // Solo el propio sitio puede enviar el formulario
    const host = String(req.headers.host || '').toLowerCase();
    const allowed = new Set([host, ...String(env.ALLOWED_HOSTS || '').toLowerCase().split(',').filter(Boolean)]);
    let originHost = '';
    try { originHost = new URL(String(req.headers.origin || '')).host.toLowerCase(); } catch { /* sin origen */ }
    if (!originHost || !allowed.has(originHost)) return done(403, { error: 'origen_no_permitido' });

    if (!/^application\/json\b/i.test(String(req.headers['content-type'] || ''))) return done(415, { error: 'tipo_no_soportado' });

    const rawIp = (env.VERCEL ? req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] : null) || req.socket?.remoteAddress || 'desconocida';
    const rl = limiter.hit(String(rawIp).split(',')[0].trim());
    if (!rl.ok) return done(429, { error: 'demasiadas_solicitudes', reintentar_en_s: rl.retryAfter }, { 'Retry-After': String(rl.retryAfter) });

    const b = await readBody(req);
    if (b.tooBig) return done(413, { error: 'cuerpo_demasiado_grande' });
    let data;
    try { data = JSON.parse(b.raw); } catch { return done(400, { error: 'json_invalido' }); }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return done(400, { error: 'json_invalido' });

    // Honeypot: respuesta neutra y no se hace nada
    if (typeof data.sitio_web === 'string' && data.sitio_web !== '') {
      return done(200, { ok: true, entregado: false, guardado: false, modo: 'ignorado' });
    }
    const { turnstile, sitio_web: _honeypot, ...campos } = data;

    if (typeof turnstile !== 'string' || turnstile.length < 1 || turnstile.length > 2048) return done(403, { error: 'verificacion_requerida' });
    const secret = env.TURNSTILE_SECRET || (env.TURNSTILE_MODE === 'test' ? CF_TEST_SECRET : '');
    if (!secret) return done(503, { error: 'servicio_no_configurado' });
    if (!(await verifyTurnstile({ token: turnstile, secret, fetchImpl }))) return done(403, { error: 'verificacion_fallida' });

    const parsed = schema.safeParse(campos);
    if (!parsed.success) {
      const campos422 = {};
      for (const i of parsed.error.issues) campos422[String(i.path[0] ?? 'formulario')] = 'valor no válido';
      return done(422, { error: 'datos_invalidos', campos: campos422 });
    }
    const v = parsed.data;

    // Guardado opcional en Supabase (clave publicable; RLS solo permite INSERT)
    let guardado = false;
    if (env.SUPABASE_URL && env.SUPABASE_PUBLISHABLE_KEY) {
      const { nombre, telefono: tel, consentimiento: c, ...detalle } = v;
      try {
        const r = await fetchImpl(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/p10_leads`, {
          method: 'POST',
          headers: {
            apikey: env.SUPABASE_PUBLISHABLE_KEY,
            Authorization: `Bearer ${env.SUPABASE_PUBLISHABLE_KEY}`,
            'Content-Type': 'application/json',
            Prefer: 'return=minimal',
          },
          body: JSON.stringify({ landing, nombre, telefono: tel, detalle, consentimiento: c }),
          signal: AbortSignal.timeout(5000),
        });
        guardado = r.status === 201;
      } catch { guardado = false; }
    }

    // Aviso por correo solo si hay clave; asunto fijo: ningun texto del usuario entra en cabeceras
    let entregado = false;
    if (env.RESEND_API_KEY && env.NOTIFY_TO && env.NOTIFY_FROM && ![env.NOTIFY_TO, env.NOTIFY_FROM].some((x) => /[\r\n]/.test(x))) {
      try {
        const r = await fetchImpl('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from: env.NOTIFY_FROM,
            to: [env.NOTIFY_TO],
            subject: stripCRLF(`[Demostración] Nueva solicitud (${landing})`),
            text: resumen(v).replace(/\r/g, '').slice(0, 2000),
          }),
          signal: AbortSignal.timeout(5000),
        });
        entregado = r.ok;
      } catch { entregado = false; }
    }
    return done(200, { ok: true, entregado, guardado, modo: entregado || guardado ? 'real' : 'demostracion' });
  };
}
