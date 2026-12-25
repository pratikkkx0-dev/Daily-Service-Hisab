# Daily Service Hisab

**A multilingual, browser-based ledger for personal finances and small service businesses.** Record income and expenses, manage customers and invoices, and review your cash flow in one workspace.

> **Project status:** Active development. Core ledger and business-management features are implemented, and a mobile UX hardening pass was applied (lint/typecheck/tests passing; real-device browser verification still recommended). Production readiness depends on configuring and validating the target Supabase project and authentication providers.

## Overview

Daily Service Hisab is built for individuals, freelancers, and small service operators who need a straightforward way to keep dated financial records. Users can work in a personal or business context, manage customer and invoice records, review reports, and choose English, Hindi, Marathi, or Hinglish interface copy.

### Product capabilities

| Area | Current capabilities |
| --- | --- |
| Authentication | Supabase phone OTP, password, Google OAuth, and password-reset flows; provider setup is required |
| Ledger | Create, view, edit, and delete income/expense entries; filter by type and mode; browse by date with load-more pagination |
| Business workspace | Create and switch between businesses; add existing accounts by email and manage member roles |
| Business records | Manage customers, products/services, and invoices with line items, due dates, and statuses |
| Reporting | Date-range and monthly summaries with CSV export |
| Invoice output | Print-friendly invoice view with browser print / save-to-PDF |
| Interface | Responsive layouts and English, Hindi, Marathi, and Hinglish copy |
| Mobile UX | Mobile-first navigation, guarded session boot/restore path, business-context-safe module actions, and reduced mobile repaint/blur stress on scroll surfaces (real-device verification recommended) |
| Data access | PostgreSQL constraints and row-level security (RLS) policies in versioned Supabase migrations |

This is a lightweight bookkeeping tool, not tax, statutory accounting, payroll, or a payment-processing system.

## Architecture

```mermaid
flowchart LR
  B[Browser: Next.js and React UI] -->|Sign-in and session| A[Supabase Auth]
  B -->|Authenticated data requests| P[(Supabase PostgreSQL)]
  A -->|Session identity| P
  P --> R[RLS and database constraints]
  P --- L[Financial entries]
  P --- W[Businesses and memberships]
  P --- M[Customers, products, invoices]
```

The interactive app uses the Supabase browser client for data access. The Supabase publishable key is safe to expose in the browser only because database authorization is enforced by RLS; never put a service-role key in a `NEXT_PUBLIC_*` variable. Session-aware server helpers and the auth callback support Supabase SSR flows.

## Technology

- Next.js 16 App Router, React 19, and TypeScript
- Supabase Auth and PostgreSQL (`@supabase/ssr`, `@supabase/supabase-js`)
- Tailwind CSS 4 with project CSS
- Vitest and Testing Library for component-level coverage
- Supabase migrations and pgTAP database tests

## Repository map

```text
src/
  app/                    App Router pages, layouts, and auth routes
  dashboards/             Ledger, reports, invoices, profile, and workspace UI
  lib/supabase/            Browser/server clients, session helpers, database types
supabase/
  migrations/              Versioned PostgreSQL schema and RLS changes
  tests/                   pgTAP database policy tests
docs/                      Project report, architecture, database design, screenshots
```

Key entry points are [`src/app/page.tsx`](./src/app/page.tsx), [`src/dashboards/SampleDashboard.tsx`](./src/dashboards/SampleDashboard.tsx), and [`src/lib/supabase/`](./src/lib/supabase/).

## Getting started

### Prerequisites

- Node.js and npm
- A Supabase project, or Docker Desktop plus the Supabase CLI for local development

### 1. Install and configure

```powershell
npm install
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Set the public project URL and publishable key in .env.local:

`dotenv
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
ADMIN_EMAIL=you@example.com
`

Use the publishable/anon key only. Keep .env.local private and out of version control. ADMIN_EMAIL is server-only (no NEXT_PUBLIC_ prefix) and is used for the admin panel access check.

### 2. Start a local Supabase stack (optional)

With Docker Desktop running:

```powershell
npx supabase start
npx supabase status
npx supabase db reset
```

Copy the local API URL and publishable key shown by `supabase status` into `.env.local`. **`db reset` deletes local database data** and should only be used for the local development stack.

### 3. Configure authentication

Enable the providers you intend to use in Supabase Auth. Google OAuth requires a Google Web OAuth client and matching Supabase provider settings. Add the app callback URL (`http://localhost:3000/auth/callback` for local development) to the Supabase redirect allow-list. Phone OTP delivery requires a configured provider or local test OTP settings.

### 3b. Configure admin panel (optional)

1. Create and confirm the admin account in Supabase Auth (email confirmation must be complete).
2. Set `ADMIN_EMAIL` in `.env.local` to that same email.
3. Run `docs/admin-panel-supabase.sql` in the Supabase SQL Editor (it sets the admin allowlist, profile role/language rules, admin RLS/functions, and normal-user own-profile RLS needed for workspace save). Re-running is safe (idempotent) and does not delete data.
4. Sign in with that admin email and open `/admin`.

### 4. Run the app

```powershell
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Common commands

```powershell
npm run dev             # Start the development server
npm run build           # Create a production build
npm run start           # Serve the production build
npm run lint            # Run ESLint
npm test                # Run Vitest once
npx supabase test db    # Run local pgTAP database tests
```

## Security and deployment notes

- Keep credentials in local/deployment environment settings; do not commit `.env.local`.
- Never expose a Supabase service-role key to browser code.
- RLS, not UI filters, is the authorization boundary for user and business records.
- Review migration history and confirm the linked Supabase project before applying hosted migrations.
- Configure production auth providers, Site URL, redirect URLs, secrets, and deployment settings before release.
- This repository does not establish that a hosted deployment or live SMS/OAuth provider has been configured or verified.

## Documentation

- [System architecture and workflows](./docs/DIAGRAMS.md)
- [Database design, access rules, and migrations](./docs/DATABASE_DESIGN.md)
- [Admin panel Supabase SQL setup](./docs/admin-panel-supabase.sql)
- [Project Report](./docs/PROJECT_REPORT.md)
- [Screenshot inventory and capture notes](./docs/SCREENSHOTS.md)

The report summarizes the current implementation and its limitations. Existing screenshots cover welcome and authentication only; capture an authenticated demo using non-sensitive sample data before presenting the full workflow.

## License

Released under the [MIT License](./LICENSE).
