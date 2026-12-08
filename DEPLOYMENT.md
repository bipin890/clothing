# Atelier Vera — Production Deployment & Operations Guide

## 1. Architecture Overview
- **Frontend**: React 19 + Vite + Tailwind CSS v4
- **Backend Server**: Express (`server.ts`) enforcing server-side price computation, atomic PostgreSQL inventory transactions, sliding-window rate limiting, image magic-byte validation, and RBAC authorization.
- **Database**: PostgreSQL (`src/db/schema.ts` via Drizzle ORM; standalone Supabase migration + RLS policies provided in `supabase/migrations/0001_initial_schema_and_rls.sql`).
- **Authentication**: Firebase Authentication (Google Sign-In) verified server-side via `firebase-admin` ID tokens.

## 2. First Owner Account Setup (One-Time Procedure)
No admin credentials are hardcoded in source code.
1. Navigate to `/admin` in your deployed application.
2. When no `OWNER` record exists in `user_roles`, the portal automatically presents **Initial Store Owner Setup**.
3. Sign in with your Google account and submit your Owner Full Name.
4. The server executes an atomic PostgreSQL transaction verifying zero existing owners, assigns `OWNER` role, and permanently locks the bootstrap endpoint.
5. (Optional hardening) Set `OWNER_BOOTSTRAP_EMAIL` in your server environment variables prior to claiming ownership to restrict initial claim to a single email address.

## 3. Adding Staff & Admin Accounts
1. Sign in to `/admin` as `OWNER`.
2. Open **Staff Management** in the sidebar.
3. Add the team member's Google email, full name, and role (`ADMIN` or `STAFF`) plus granular order-status permissions.
4. When the team member signs in at `/admin` with Google, their profile is linked automatically.

## 4. Deploying Frontend to Cloudflare Pages & GitHub
1. Push this repository to GitHub (`git init`, `git add .`, `git commit -m "Initial release"`, `git push`).
2. In **Cloudflare Pages**, connect your GitHub repository:
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. Configure your custom domain under **Custom domains** in Cloudflare Pages (HTTPS is provisioned automatically).
4. Note: Deploy `server.ts` on a Node.js host (Cloud Run / Render / Fly.io) or use Supabase Edge Functions alongside `supabase/migrations/0001_initial_schema_and_rls.sql` if migrating away from the unified Express server.

## 5. Applying the Supabase SQL Migration (Optional Standalone Supabase)
If deploying the database directly to a standalone Supabase project:
1. Open the Supabase **SQL Editor**.
2. Execute `supabase/migrations/0001_initial_schema_and_rls.sql` to create all 14 tables, enums, indexes, and Row Level Security policies.
3. Create a public storage bucket named `product-images` in Supabase Storage and uncomment the storage policies at the bottom of the migration file.
