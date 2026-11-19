# Informe seo-onpage-audit: taller

Generado 2026-11-18 sobre http://127.0.0.1:3102/ (build final). Método: skill seo-onpage-audit, automatizado en `_tools/seo-audit.mjs`. HTTP 200.

Resultado: 24/24 puntos OK.

| Punto | Estado | Evidencia | Arreglo |
|---|---|---|---|
| title 30-60 caracteres, con palabra clave | OK | "Taller Los Hermanos Peña / Presupuesto en San Cristóbal" (55) | - |
| meta description 70-160 | OK | 133 caracteres | - |
| canonical y lang | OK | canonical absoluto y lang=es presentes | - |
| un solo h1 | OK | 1 h1 | - |
| jerarquía sin saltos | OK | niveles: 1,2,2,3,3,3,3,3,2,2 | - |
| imágenes con alt, width y height | OK | 7 imágenes, 0 incompletas | - |
| LCP no perezoso | OK | la imagen/capa principal lleva fetchpriority=high sin lazy | - |
| Open Graph y Twitter | OK | og:title, og:description, og:image, twitter:card | - |
| og:image existe | OK | GET /og.jpg -> 200 | - |
| JSON-LD válido | OK | parsea como JSON | - |
| @type AutoRepair + LocalBusiness | OK | ["AutoRepair","LocalBusiness"] | - |
| NAP del JSON-LD idéntico al visible (footer y bloque Dónde) | OK | nombre, Calle de la Demostración 7, San Cristóbal, +1 809 555 0163 | - |
| NAP completo en el footer | OK | footer contiene nombre, calle, ciudad y teléfono | - |
| sin aggregateRating/review inventados | OK | no hay valoraciones ni reseñas | - |
| FAQPage = preguntas y respuestas visibles | OK | 3 preguntas, todas visibles | - |
| robots.txt accesible | OK | GET /robots.txt -> 200 | - |
| sitemap.xml accesible | OK | GET /sitemap.xml -> 200 | - |
| llms.txt accesible | OK | GET /llms.txt -> 200 | - |
| robots: Allow / y bloquea solo /api y /admin | OK | User-agent: * / Allow: / / Disallow: /api/ / Disallow: /admin / Sitemap: https://p10-taller-pena.vercel.app/sitemap.xml | - |
| sin noindex accidental en la home | OK | la home no lleva noindex | - |
| enlaces internos sin romper | OK | 2 comprobados: /favicon.svg, /privacidad | - |
| enlaces externos con rel noopener noreferrer | OK | 2 externos | - |
| fuentes: preload solo de las críticas y font-display swap | OK | 2 precargas; font-display:swap inline | - |
| peso del HTML (con CSS crítico inline) | OK | 21.2 KB | - |

No medido: posiciones en Google, volumen de búsqueda, indexación (el sitio es una demostración y no se envió a Search Console).

Titles únicos entre las 3 landings: sí.
