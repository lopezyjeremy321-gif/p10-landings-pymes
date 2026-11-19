# P10 · Tres landings locales con SEO y GEO (clínica, abogado, taller)

Tres landings estáticas **distintas** para negocios locales **ficticios y rotulados «demostración»**. Cada una es un proyecto Vercel nuevo con su propia función serverless de contacto.

| Landing | Mundo visual | URL desplegada | Puerto local |
|---|---|---|---|
| `clinica/` Clínica Dental Alba (Santo Domingo) | niebla y verde azulado, Atkinson Hyperlegible, formulario de cita en la primera pantalla | https://p10-clinica-alba.vercel.app | 3100 |
| `abogado/` Estudio Jurídico Meridiano (Santiago) | marino y oro con una banda burdeos, Libre Baskerville + Public Sans, ficha de consulta a la derecha | https://p10-abogado-meridiano.vercel.app | 3101 |
| `taller/` Taller Mecánico Los Hermanos Peña (San Cristóbal) | negro, hueso y naranja, Barlow Condensed, pila de seis capas SVG con paralaje, teléfono grande | https://p10-taller-pena.vercel.app | 3102 |

Capturas (`docs/capturas/`): `<landing>-desktop-1440.png`, `-desktop-1440-full.png`, `-mobile-390.png`, `-mobile-390-full.png`.

![clinica](docs/capturas/clinica-desktop-1440.png)
![abogado](docs/capturas/abogado-desktop-1440.png)
![taller](docs/capturas/taller-desktop-1440.png)
![taller móvil](docs/capturas/taller-mobile-390.png)

## Cómo ejecutar

```powershell
cd <ruta-local>
node _tools/sync.mjs                         # copia el código compartido a cada landing
cd clinica; node build.mjs; cd ..             # igual en abogado y taller (genera dist/ y vercel.json)
$env:TURNSTILE_MODE='test'
node _tools/dev-server.mjs clinica 3100       # abogado 3101, taller 3102
node --test tests/contacto.test.mjs           # 40 pruebas de la función de contacto
```


## Qué incluye cada landing

- HTML y CSS a mano, CSS crítico inline con tokens en 3 capas, tipografías autoalojadas (subset latino, `font-display: swap`, ≤2 familias, ≤3 pesos), imágenes WebP con `srcset` y dimensiones fijas, un único JS de 4 KB con `defer`.
- SEO/GEO: `title` y descripción únicos, un solo `h1`, JSON-LD (`MedicalClinic`/`LegalService`/`AutoRepair` + `LocalBusiness`) con el mismo NAP que el pie, `FAQPage` solo con preguntas visibles, sin valoraciones ni reseñas, `robots.txt`, `sitemap.xml`, `llms.txt`, Open Graph con `og.jpg`.
- Formulario con función Node: `zod .strict()`, Turnstile (modo prueba), honeypot, rate limit 5/min por IP, origen propio, límite 8 KB, sin CR/LF ni `<>` en campos, errores genéricos, sin PII en logs. Opcionalmente guarda en Supabase (`p10_leads`, solo INSERT anónimo por RLS) y avisa por Resend. Webhook de Cal.com con firma HMAC (`/api/cal-webhook`).
- Cabeceras: CSP sin `unsafe-inline` (hash del CSS calculado en el build), HSTS, nosniff, frame-ancestors, Referrer-Policy, Permissions-Policy, COOP/CORP. Sin source maps. Enlaces externos con `rel="noopener noreferrer"`.
- Cal.com por enlace: variable vacía = botón «Llamar» (y WhatsApp si hay variable).

## Resultados medidos

**Lighthouse móvil** (paquete `lighthouse` 13.6.0, Chromium headless de Playwright, 4G simulado y CPU x4, 3 ejecuciones por URL desplegada; la PC estaba compartida y al 100 % de CPU, de ahí la dispersión). JSON en `informes/lh-runs/live-*.json`.

| Landing (URL desplegada) | Rendimiento (3 ejecuciones) | Accesibilidad / Buenas prácticas / SEO | LCP | CLS | Peso transferido |
|---|---|---|---|---|---|
| clínica | 98, 100, 100 | 100 / 100 / 100 | 1,0 a 1,9 s | 0 | 76 KB |
| abogado | 100, 99, 100 | 100 / 100 / 100 | 1,2 a 1,8 s | 0 | 118 KB |
| taller | 100, 99, 100 | 100 / 100 / 100 | 1,2 a 1,3 s | 0 | 126 KB |

En local, con la misma herramienta, hubo ejecuciones sueltas de 38 y 89 puntos coincidiendo con picos de CPU de otros procesos de la PC (TBT de 430 a 1.410 ms con 79 a 122 KB de página): no son del sitio y se descartaron como ruido, pero se conservan los JSON. La herramienta `lighthouse_audit` de chrome-devtools no incluye rendimiento, por eso se usó el paquete.

**Antes/después (clínica, local, móvil, mismo servidor con gzip).** La versión «base» es la misma página sin optimizar: CSS externo bloqueante sin minificar, `font-display: block`, sin precargas, JPEG original de 1920 px (713 KB) sin `srcset` ni dimensiones, script síncrono.

| | Base | Final |
|---|---|---|
| Rendimiento Lighthouse | 83 y 83 (2 ejecuciones) | 100, 100, 100 y 92 (4 ejecuciones; la de 92 coincidió con carga de CPU) |
| LCP | 4,8 s y 4,8 s | 0,9 a 1,0 s (2,5 s en la ejecución con carga) |
| Peso transferido | 736 KB | 79 KB (−89 %) |
| Peticiones | 6 | 5 |

Es una base construida a propósito, no un sitio real anterior. La tercera ejecución base no terminó por fallo de Chrome en la PC sobrecargada.

**Otras comprobaciones**

| Criterio | Resultado |
|---|---|
| Pruebas de la función (`tests/contacto.test.mjs`) | 40 de 40: 10 MB, `<script>`, CRLF/NUL/U+2028 en nombre, campo extra `role` y `__proto__`, sin Turnstile 403, Turnstile rechazado 403, origen ajeno 403, 415, 405, JSON roto 400, honeypot, 20 envíos seguidos 429 desde el sexto, sin secreto 503, webhook Cal.com 200/401/503 |
| Prueba en vivo | `POST /api/contacto` en las 3 URLs: válido 200 (modo demostración) en las 3; CRLF en nombre 422 en la clínica |
| Formulario en navegador | envío real en Chrome con Turnstile de prueba: «Solicitud recibida en modo demostración», 0 errores de consola |
| Hallmark `sloplint` con render (1280/1440/1920 y 375) | 0 FAIL, 0 REFLEX en las 3. Renuncias y descartes con motivo en el sello del CSS: 6b, 79 (taller), 80, 23, 58 (WARN 81 y 82 palabras), 74 (marino del brief) |
| seo-onpage-audit (`informes/seo-onpage-*.md`) | 24 de 24 puntos en las 3; títulos únicos; NAP del JSON-LD = visible = pie |
| gitleaks | sin hallazgos (repositorio git de P10) |
| semgrep (83 reglas, `--metrics=off`) | 0 hallazgos en 12 archivos de la función, la librería y las pruebas |
| Contraste, foco visible, objetivos ≥44 px | Lighthouse accesibilidad 100; sloplint 40/26a/39 sin fallos |

## Licencias y créditos

- Fotos de Wikimedia Commons, con crédito también en el pie de cada página: clínica, «A dental chair in a dentist clinic in North Carolina, United States», Harrison Keely, CC BY 4.0, recortada. Abogado, «Indiana Supreme Court Law Library rare books shelf», Dominic, CC0, recolorida. Taller, «Car mechanic worker repairing suspension of lifted automobile at auto repair garage shop», Shixart1985, CC BY 2.0, recolorida. Las capas del taller son ilustración propia (SVG).
- Tipografías (SIL OFL 1.1, de `recursos\tipografias`): Atkinson Hyperlegible, Libre Baskerville, Public Sans, Barlow, Barlow Condensed.
- Dependencias: `zod` 3.25.76 (MIT, colinhacks), instalado con `npm ci --ignore-scripts`; `lighthouse` (Apache-2.0) solo como herramienta de medición en `_tools/lh`.
- Los secretos de prueba de Turnstile son los publicados por Cloudflare para pruebas.

## Límites honestos

- `legacy-scan`: ejecutado el 2026-11-19 con `_tools\legacy-scan-seguro.ps1` (versión fijada 1.0.1, integridad sha512 verificada contra el registro, sin scripts de instalación, telemetría apagada, código auditado: sin red ni ejecución externa en `legacy-scan`). Resultado: 0 hallazgos en clinica, abogado y taller (52 reglas, 38 guías).
- No se pasó el flujo completo de `impeccable` (critique y audit con puntuación) ni la revisión «finish» de Hallmark en contexto limpio: solo `concept-seed`, `PRODUCT.md`, autocrítica de sello, sloplint con render y Lighthouse. No hay nota critique/audit.
- El rate limit es en memoria por instancia serverless: mitiga, no sustituye una regla de firewall. No se midió securityheaders.com (las cabeceras se comprobaron con `curl` en la URL desplegada). No se hizo prueba de carga k6.
- El scroll-video (ficha 50) no se implementó. La pila de capas solo anima donde hay `animation-timeline: scroll()` y sin `prefers-reduced-motion`.
- Cal.com, WhatsApp, Resend, Turnstile real y Supabase quedan sin configurar hasta que el autor o el orquestador pongan las variables. Datos, nombres, teléfonos y direcciones son ficticios.

