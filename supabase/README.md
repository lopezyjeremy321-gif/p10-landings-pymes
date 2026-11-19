# Supabase para P10 (tabla `p10_leads`)

1. En el SQL Editor del proyecto, ejecutar `migrations/p10_001_leads.sql` (idempotente). Lo aplica el orquestador, no las landings.
2. En cada proyecto Vercel de las landings definir `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` (clave publicable; nunca la secret ni service_role).
3. Sin esas variables las landings funcionan en modo sin base de datos (la solicitud se valida y no se guarda).

Seguridad: RLS forzado; el rol anónimo solo puede INSERT (checks de longitud, consentimiento y landing) y no tiene SELECT. La función serverless envía `Prefer: return=minimal`. No se guarda IP.

Prueba tras aplicar la migración: `node tests/rls-check.mjs` con `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` en el entorno (insert anónimo = 201; select anónimo = 0 filas o 401/403).
