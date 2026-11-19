import { createHmac, timingSafeEqual } from 'node:crypto';

const EVENTS = new Set(['BOOKING_CREATED', 'BOOKING_RESCHEDULED', 'BOOKING_CANCELLED']);

export function createCalWebhook({ env = process.env, log = (o) => console.log(JSON.stringify(o)) } = {}) {
  return async function handler(req, res) {
    const out = (s, b) => {
      res.statusCode = s;
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify(b));
    };
    if (req.method !== 'POST') return out(405, { error: 'metodo_no_permitido' });
    const secret = env.CAL_WEBHOOK_SECRET;
    if (!secret) return out(503, { error: 'servicio_no_configurado' });
    let size = 0;
    const chunks = [];
    for await (const c of req) {
      size += c.length;
      if (size > 65536) return out(413, { error: 'cuerpo_demasiado_grande' });
      chunks.push(c);
    }
    const raw = Buffer.concat(chunks);
    const sig = String(req.headers['x-cal-signature-256'] || '');
    const exp = createHmac('sha256', secret).update(raw).digest('hex');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(exp, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) return out(401, { error: 'firma_invalida' });
    let p;
    try { p = JSON.parse(raw.toString('utf8')); } catch { return out(400, { error: 'json_invalido' }); }
    if (!p || !EVENTS.has(p.triggerEvent)) return out(202, { ok: true, ignorado: true });
    log({ evt: 'cal', trigger: p.triggerEvent });
    return out(200, { ok: true });
  };
}
