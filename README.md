<<<<<<< HEAD
# Daily Service Hisab

A multilingual personal and small-business income/expense tracker built with Next.js, TypeScript, and Supabase. The implemented core lets an authenticated user create, view, edit, delete, and browse personal or business income/expense entries. The interface currently offers English, Hindi, Marathi, and Hinglish copy.

> **Project scope note:** customer, product/service, invoice, reporting, CSV export, profile settings, and due-invoice notification modules are implemented in the repository. Real SMS/Google credentials and production deployment still require external provider configuration.

## Implemented features

- Supabase authentication flows: phone OTP, phone/email and password, Google OAuth, and password reset (provider configuration is required).
- Personal, business, or combined workspace selection.
- Financial entry create/read/update/delete with description, amount, date, income/expense type, and account mode.
- Mode/type filtering, date ordering, and cursor-based “load more” browsing.
- Per-user PostgreSQL row-level security on `financial_entries`.
- Customer and product/service CRUD for business workspaces.
- Invoice CRUD with customer selection, line items, due dates, statuses, and totals.
- Date-range reports with income/expense summaries and CSV export.
- Browser-persisted workspace/language settings and due-invoice notification alerts.
- Responsive interface copy in English, Hindi, Marathi, and Hinglish.

## Technology

- Next.js 16, React 19, TypeScript
- Supabase Auth and PostgreSQL (`@supabase/ssr`, `@supabase/supabase-js`)
- Tailwind CSS 4 and project CSS
- Vitest and Testing Library (test files are present; see scripts below)

The business tables are `customers`, `products`, and `invoices`. Invoice line items are stored as validated JSON arrays so invoices remain editable as one user-owned record.

## Local setup

### Prerequisites

- Node.js and npm
- For local database/auth: Docker Desktop and the Supabase CLI (the Supabase CLI is also available through the project dependency via `npx supabase`)

### 1. Install dependencies and configure environment

```powershell
npm install
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

If `.env.local` already exists, keep it and verify its values instead of replacing it.

Set these values in `.env.local` using the local Supabase status output or your hosted Supabase project settings:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
```

Only the publishable/anon key belongs in a `NEXT_PUBLIC_*` variable. Do not put a Supabase secret/service-role key in the browser environment or commit `.env.local`.

### 2. Start Supabase locally

Start Docker Desktop, then run:

```powershell
npx supabase start
npx supabase status
```

Copy the local API URL and publishable key into `.env.local`. Apply the repository migrations to the **local** database:

```powershell
npx supabase db reset
```

`db reset` rebuilds the local database and deletes its existing local data. Do not use it on a hosted project.

### 3. Configure authentication for the flow you want to demonstrate

- For local phone OTP, configure a fixed local test number/OTP in Supabase Auth, or configure an SMS provider. Do not use real user credentials in a presentation recording.
- Google OAuth requires a Google Web OAuth client and matching Supabase provider settings. Locally, the provider callback is `http://127.0.0.1:54321/auth/v1/callback`; the app callback is `http://localhost:3000/auth/callback` and belongs in Supabase's redirect allow-list.
- Password/email auth can be demonstrated with a local or hosted account. The app also offers password reset for email accounts.

### 4. Run the web app

```powershell
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Hosted Supabase / deployment

Set the hosted project's URL and publishable key in the deployment environment. Configure the required Auth providers, production Site URL, and exact app callback URL in Supabase. Before applying migrations remotely, review the target project and migration list; use `npx supabase db push` only for the intended hosted project. The repository does not include a linked production project/domain, so hosted Auth providers, SMS delivery, migrations, and deployment are not verified by these docs.

## Useful commands

```powershell
npm run dev
npm run build
npm run lint
npm test
npx supabase test db
```

## Documentation and screenshots

- [BCA final-semester project report draft](./docs/PROJECT_REPORT.md)
- [System diagrams](./docs/DIAGRAMS.md)
- [Database design](./docs/DATABASE_DESIGN.md)
- [Screenshots and capture notes](./docs/SCREENSHOTS.md)

The report includes institution/student/supervisor fields to fill in and distinguishes implemented scope from proposed future modules. Replace those fields and add your own institution's required front matter before submission.
=======
# Daily-Service-Hisab 

A lightweight, open-source expense management service built to track **personal expenses** and **small-business cash flow** in one simple, unified platform.

## Overview
Most financial tools are either overly complex enterprise accounting suites or basic personal trackers that lack business-level categorization. **Daily Service Hisab** bridges this gap for freelancers, solo founders, and small business owners who want fast, transparent daily bookkeeping with full ownership of their data.

## Planned Features
- **Dual Ledger Tracking:** Separate yet unified tracking for personal and business expenses.
- **Category & Tag Management:** Organize daily income, expenses, and recurring transactions.
- **Daily & Monthly Summaries:** Clear cash-flow breakdowns and exportable reports.
- **Privacy-First & Self-Hostable:** Keep complete control over your financial records without vendor lock-in.

## Project Status
🚧 **Under Active Development** — Core architecture and initial features are currently being built for the first public release.

## Contributing
Contributions, ideas, and feedback are welcome! Feel free to open an issue or submit a pull request once the initial codebase is published.

## License
This project is open-source and available under the [MIT License](LICENSE).
>>>>>>> e039eb29dbd9c6ece3dd1fc287ed67f39a7056ea
