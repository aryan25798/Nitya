# Deployment Guide

## Production Deployment (Vercel + Supabase PostgreSQL)

1. Create a Supabase project and obtain the pooled PostgreSQL connection URI (`postgresql://...`).
2. Configure environment variables from `.env.example` (set strong random `SESSION_SECRET` and `ADMIN_SESSION_SECRET`, set `DATABASE_URL`, and optionally `AI_PROVIDER` + API key).
3. Run schema migrations and RLS policies against Supabase:
   ```bash
   DATABASE_URL="postgresql://..." npm run db:migrate
   DATABASE_URL="postgresql://..." npm run db:seed
   ```
4. Immediately rotate the seeded Superadmin password and enable TOTP MFA in `/superadmin/security`.
5. Deploy Next.js with `npm run build` / `vercel --prod`.
6. Verify `/api/health` reports `status: "healthy"` and `database: "postgres"`.

## Rollback

Revert to the previous Vercel deployment artifact. Database migrations are additive and versioned in `schema_migrations`.
