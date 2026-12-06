// Build estático sin dependencias. Uso (dentro de la carpeta de una landing): node build.mjs [--base]
// Variables: SITE_URL, CAL_URL, WHATSAPP (solo dígitos con prefijo país). Vacías = botón alternativo.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, extname } from 'node:path';

const BASE = process.argv.includes('--base');
const root = process.cwd();
const out = join(root, BASE ? 'dist-base' : 'dist');
const cfg = JSON.parse(readFileSync(join(root, 'site.json'), 'utf8'));
const SITE_URL = (process.env.SITE_URL || cfg.siteUrlDefault).replace(/\/$/, '');
const CAL_URL = process.env.CAL_URL || '';
const WA = (process.env.WHATSAPP || '').replace(/\D/g, '');
const WA_URL = WA ? `https://wa.me/${WA}` : '';

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const block = (html, name, on) =>
  html
    .replace(new RegExp(`<!--IF:${name}-->([\\s\\S]*?)<!--/IF(?:NOT)?-->`, "g"), on ? '$1' : '')
    .replace(new RegExp(`<!--IFNOT:${name}-->([\\s\\S]*?)<!--/IF(?:NOT)?-->`, "g"), on ? '' : '$1');

const minCss = (c) =>
  c.replace(/\/\*[\s\S]*?\*\//g, (m) => (m.startsWith('/*!') ? m : '')).replace(/\s+/g, ' ').replace(/\s*([{};:,>])\s*/g, '$1').replace(/;}/g, '}').trim();

// Preguntas frecuentes (fuente única: seo/faq.json, clave "/"): se pintan en <!--FAQ--> como <details>
// y en <!--FAQ-LD--> como FAQPage. Así lo visible y el JSON-LD no se desincronizan.
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const FAQ = existsSync(join(root, 'seo/faq.json')) ? JSON.parse(readFileSync(join(root, 'seo/faq.json'), 'utf8'))['/'] || [] : [];
const faqHtml = FAQ.map((p) => `<details><summary>${esc(p.q)}</summary><p>${esc(p.a)}</p></details>`).join('\n    ');
const faqLd = JSON.stringify({ '@type': 'FAQPage', mainEntity: FAQ.map((p) => ({ '@type': 'Question', name: p.q, acceptedAnswer: { '@type': 'Answer', text: p.a } })) }).replace(/</g, '\\u003c');

const cssSrc = readFileSync(join(root, 'src/styles.css'), 'utf8');
const cssMin = minCss(cssSrc.replace(/\/\* Hallmark[\s\S]*?\*\//g, ''));
const cssHash = createHash('sha256').update(cssMin).digest('base64');

function page(file) {
  let h = readFileSync(join(root, 'src', file), 'utf8');
  h = block(h, 'CAL', !!CAL_URL);
  h = block(h, 'WA', !!WA_URL);
  h = h.replace('<!--FAQ-->', () => faqHtml).replace('<!--FAQ-LD-->', () => faqLd);
  h = h.replaceAll('{{SITE_URL}}', SITE_URL).replaceAll('{{CAL_URL}}', CAL_URL).replaceAll('{{WA_URL}}', WA_URL).replaceAll('{{TS_SITEKEY}}', process.env.TURNSTILE_SITEKEY || '1x00000000000000000000AA');
  if (BASE) {
    h = h.replace(/<link rel="preload"[^>]*>\s*/g, '').replace('<!--CSS-->', '<link rel="stylesheet" href="/styles.css">').replace(/ defer/g, '');
    h = h.replace(/<img\b[^>]*>/g, (tag) => {
      const m = tag.match(/data-orig="([^"]+)"/);
      if (!m) return tag;
      const alt = (tag.match(/alt="([^"]*)"/) || [, ''])[1];
      const cls = (tag.match(/class="([^"]*)"/) || [, ''])[1];
      return `<img src="/img/${m[1]}" alt="${alt}" class="${cls}">`;
    });
    h = h.replace(/<source\b[^>]*>\s*/g, '');
  } else {
    h = h.replace('<!--CSS-->', `<style>${cssMin}</style>`).replace(/ data-orig="[^"]*"/g, '');
  }
  return h;
}

for (const f of readdirSync(join(root, 'src')).filter((x) => x.endsWith('.html'))) writeFileSync(join(out, f), page(f));
if (BASE) writeFileSync(join(out, 'styles.css'), cssSrc.replace(/font-display:\s*swap/g, 'font-display: block'));
for (const d of ['img', 'fonts']) if (existsSync(join(root, 'src', d))) cpSync(join(root, 'src', d), join(out, d), { recursive: true });
if (existsSync(join(root, 'src/app.js'))) cpSync(join(root, 'src/app.js'), join(out, 'app.js'));
if (BASE && existsSync(join(root, 'src/orig'))) cpSync(join(root, 'src/orig'), join(out, 'img'), { recursive: true });
for (const f of ['robots.txt', 'sitemap.xml', 'llms.txt', 'index.md', 'favicon.svg', 'og.jpg', '404.html', 'google894f9d2bb0749bda.html', '82a7a7e989141bcb33c8e323d47e9f6c.txt'].filter((x) => existsSync(join(root, 'src', x)))) {
  if (['.txt', '.xml', '.svg', '.html', '.md'].includes(extname(f))) {
    const t = readFileSync(join(root, 'src', f), 'utf8').replaceAll('{{SITE_URL}}', SITE_URL);
    if (f !== '404.html') writeFileSync(join(out, f), t);
  } else cpSync(join(root, 'src', f), join(out, f));
}
if (existsSync(join(root, 'src/404.html'))) writeFileSync(join(out, '404.html'), page('404.html'));

if (!BASE) {
  const csp = [
    "default-src 'self'",
    "script-src 'self' https://challenges.cloudflare.com",
    `style-src 'self' 'sha256-${cssHash}'`,
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    'frame-src https://challenges.cloudflare.com',
    "form-action 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
  // Con `routes` (no headers/cleanUrls): «/» con Accept: text/markdown tiene que servir index.md ANTES de buscar el archivo,
  // y eso solo se puede en routes. Se imitan cleanUrls y trailingSlash:false (redirecciones 308 y reescritura a .html).
  const seguridad = {
    'Content-Security-Policy': csp,
    'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
  };
  const md = { 'Content-Type': 'text/markdown; charset=utf-8', Vary: 'Accept', 'X-Robots-Tag': 'noindex' };
  const link = '</llms.txt>; rel="describedby"; type="text/plain", </sitemap.xml>; rel="sitemap"; type="application/xml", </index.md>; rel="alternate"; type="text/markdown"';
  const vercel = {
    framework: null,
    buildCommand: 'node build.mjs',
    outputDirectory: 'dist',
    routes: [
      { src: '/(.*)', headers: seguridad, continue: true },
      { src: '/(fonts|img)/(.*)', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
      { src: '/app.js', headers: { 'Cache-Control': 'public, max-age=3600' }, continue: true },
      { src: '/', headers: { Link: link, Vary: 'Accept' }, continue: true },
      { src: '/', has: [{ type: 'header', key: 'accept', value: '.*text/markdown.*' }], dest: '/index.md', headers: md },
      { src: '/(.*)\\.md', headers: { 'Content-Type': 'text/markdown; charset=utf-8', 'X-Robots-Tag': 'noindex' }, continue: true },
      { src: '/(.+)/', status: 308, headers: { Location: '/$1' } },
      { src: '/(?!google894f9d2bb0749bda)(.+)\\.html', status: 308, headers: { Location: '/$1' } },
      { handle: 'filesystem' },
      { src: '/(.+)', dest: '/$1.html', check: true },
      { handle: 'error' },
      { src: '/.*', dest: '/404.html', status: 404 },
    ],
  };
  writeFileSync(join(root, 'vercel.json'), JSON.stringify(vercel, null, 2) + '\n');
}
let total = 0;
(function walk(d) { for (const e of readdirSync(d)) { const p = join(d, e); statSync(p).isDirectory() ? walk(p) : (total += statSync(p).size); } })(out);
console.log(`build ${BASE ? 'BASE' : 'final'} ok -> ${out} (${(total / 1024).toFixed(0)} KB) SITE_URL=${SITE_URL} CAL=${CAL_URL ? 'si' : 'vacio'} WA=${WA ? 'si' : 'vacio'}`);
