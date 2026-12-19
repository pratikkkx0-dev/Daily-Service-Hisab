# Daily Service Hisab

> **Submission draft.** Replace all bracketed fields with your real details. Confirm your college's report format, page limit, declaration wording, and citation style with your project guide. This report describes the repository as it exists now; it does not present proposed modules as completed features.

## Cover page

**DAILY SERVICE HISAB**
*A Web Application for Personal and Small-Business Income and Expense Tracking*

Project report submitted in partial fulfilment of the requirements for the degree of **Bachelor of Computer Applications (BCA)**

- Submitted by: **[Pratik Rajaram Jadhav]**
- Enrollment/Roll number: **[2024077061]**
- Department: **[Bachelor of Computer Application]**
- Institution: **[Shivraj Collag of Arts & Commerce and D.S. Kadam Science Collage, Gadhinglaj]**
- Academic year: **[2023–2027]**

## Certificate (college-approved wording required)

This is to certify that the project entitled **“Daily Service Hisab”** is submitted by **[student name]**, enrollment number **[number]**, in partial fulfilment of the requirements for the degree of Bachelor of Computer Applications at **[institution]**. The work was carried out under my guidance during **[term/year]**.

| Project guide | Head of Department | External examiner |
|---|---|---|
| Name/signature/date: ______ | Name/signature/date: ______ | Name/signature/date: ______ |

## Student declaration (adapt to college policy)

I, **[student name]**, declare that this project report describes work completed for the BCA programme at **[institution]**. Sources and third-party technologies used are acknowledged in the references. This declaration must be reviewed and signed only if it accurately reflects the student's own work and the institution's policy.

Signature: ____________________  Date: ____________________

## Acknowledgement

I would like to thank **[project guide]**, the faculty of **[department/institution]**, and the users who shared feedback on record-keeping needs. I also acknowledge the documentation and open-source communities behind Next.js, React, TypeScript, and Supabase.

## Abstract

Small households and service-oriented businesses often record money received and spent in paper notebooks or scattered spreadsheets. These approaches can make it difficult to retrieve a dated transaction, separate personal and business records, and maintain a consistent account of income and expenses. **Daily Service Hisab** is a responsive web application intended to make this basic record-keeping workflow accessible from a browser.

The current implementation uses Next.js and TypeScript for the interactive interface and Supabase Auth/PostgreSQL for authentication and persistence. An authenticated user can manage financial entries containing a description, positive amount, date, entry type (income or expense), and mode (personal or business), as well as customers, products/services, and invoices containing editable line items. Business workspaces support member roles; database row-level security scopes personal records to their owner and business records to workspace membership and role. Reports support date ranges, monthly summaries, and CSV export. The interface includes English, Hindi, Marathi, and Hinglish copy.

This report documents the implemented ledger and lightweight service-business modules, including workspace membership and print-friendly invoice output, together with their architecture, database design, setup, and limitations. Tax/statutory accounting, provider verification, and production deployment remain outside the verified scope.

**Keywords:** Web application, bookkeeping, income and expenses, PostgreSQL, Supabase, Next.js, row-level security.

## Table of contents

1. Introduction
2. Requirements and feasibility
3. System design
4. Database design
5. Implementation
6. Testing approach
7. Limitations and future work
8. Conclusion
9. References
10. Appendices

## 1. Introduction

### 1.1 Background

Regular recording of income and expenses helps an individual or a small service provider understand where money comes from and where it goes. For lightweight use, a full accounting suite can be more complicated than necessary, while a paper record may be difficult to search or back up. A simple web-based ledger can provide a searchable, date-based record accessible on common devices.

### 1.2 Problem statement

The project addresses the following bounded problem: a user needs a straightforward way to record and maintain personal or business income and expenses, retrieve recent records, and keep their data isolated from other users.

### 1.3 Objectives

- Provide account entry points using configured Supabase authentication methods.
- Allow the user to choose a personal, business, or combined workspace mode.
- Record an income or expense with a description, amount, date, and account mode.
- Display, filter, edit, and delete the user's saved entries.
- Enforce user-level data access rules in PostgreSQL rather than relying only on UI filtering.
- Provide a responsive interface with English, Hindi, Marathi, and Hinglish text.
- Document a repeatable local setup and the current implementation boundaries.

### 1.4 Scope

**Implemented in this repository:** authentication flows wired to Supabase; mode selection; financial entry CRUD; customer/product/invoice CRUD; invoice line items, statuses, and print view; date-range and monthly reports; CSV export; due-invoice notifications; business workspace membership and role-aware RLS; mode/type filtering; date ordering; pagination/load-more; responsive UI; translated copy.

**Outside the current implemented scope:** supplier records; tax/statutory accounting; payment processing; verified production deployment and live SMS/OAuth provider behavior.

### 1.5 Existing and proposed system

The existing manual approach may use notebooks or general-purpose spreadsheets. The proposed system provides a structured browser interface and a hosted relational database. This is a focused ledger, not a tax, statutory accounting, or invoicing system.

## 2. Requirements and feasibility

### 2.1 Functional requirements

| ID | Requirement | Current status |
|---|---|---|
| FR-01 | User can sign in/sign up using an enabled Supabase provider | Implemented; provider configuration required |
| FR-02 | User can choose personal, business, or both modes | Implemented; preference is browser-local |
| FR-03 | User can create income/expense entries | Implemented |
| FR-04 | User can view and browse entries by date | Implemented |
| FR-05 | User can edit or delete an entry | Implemented |
| FR-06 | User can narrow entries by mode and dashboard category | Implemented |
| FR-07 | User's records are isolated from other users | Implemented using PostgreSQL RLS; database tests are included |
| FR-08 | User can manage customers, products, invoices, or notifications | Implemented in the current UI and migration; provider deployment still required |
| FR-09 | User can view date-range reports or export data | Implemented with date filters, summaries, and CSV export |

### 2.2 Non-functional requirements

- **Security:** authenticated access and row-level security for personal ownership and business membership/role boundaries.
- **Usability:** common entry operations are presented in a responsive web interface; the interface includes multiple Indian-language options.
- **Data integrity:** the database validates entry type, mode, non-empty description, description length, positive amount, date, and ownership.
- **Maintainability:** TypeScript types, SQL migrations, and separation into app, dashboard, and Supabase client modules.
- **Availability:** depends on the configured Supabase project and web deployment; no production SLA is claimed.

### 2.3 Hardware and software requirements

| Category | Requirement |
|---|---|
| Development machine | Windows, macOS, or Linux computer capable of running Node.js; 8 GB RAM recommended for a comfortable local environment |
| Runtime | Node.js compatible with the installed Next.js 16 release; npm |
| Optional local backend | Docker Desktop and Supabase CLI |
| Browser | Current Chromium, Firefox, or Safari-based browser |
| Backend | Supabase project with PostgreSQL and configured Auth providers |

### 2.4 Feasibility

- **Technical:** the project uses established web and managed-database technologies; local setup is documented in the repository README.
- **Operational:** the core flow consists of a small number of familiar actions and is designed for individual users or a small operator.
- **Economic:** local development uses open-source tooling; hosted database, SMS, and deployment costs depend on provider plans and usage and should be checked before deployment.
- **Schedule:** the implemented scope is suitable for a semester project; future modules should be prioritized only after the core flow and academic documentation are complete.

## 3. System design

### 3.1 Architecture

The browser renders a Next.js/React interface. Supabase Auth manages sessions. The browser Supabase client reads and writes the ledger and business tables; PostgreSQL constraints and RLS enforce data rules. Server-side Supabase helpers, session-refresh proxy, and the auth callback support session flows. The high-level architecture and user flow are in [DIAGRAMS.md](./DIAGRAMS.md).

### 3.2 Main modules

1. **Authentication:** OTP, password, Google OAuth, and reset flow entry points. Real delivery/provider behavior requires project configuration.
2. **Workspace selection:** personal, business, or both modes; current selected mode is persisted in browser local storage.
3. **Financial and business records:** manage entries, customers, products, invoices, and print-friendly invoice output.
4. **Workspace and membership:** select businesses and manage members through role-aware database functions.
5. **Reporting and localization:** view date-range/monthly reports, export CSV, and use English, Hindi, Marathi, or Hinglish copy.
6. **Database security:** authenticated grants plus row-level policies for user ownership and business membership/roles.

### 3.3 Entry data flow

1. The user opens an entry form and selects type, mode (when using both modes), description, amount, and date.
2. The client validates basic input and submits to Supabase.
3. PostgreSQL constraints validate the row; RLS checks the user's identity.
4. The app reloads the ordered result set and displays it in the entry list.
5. Editing and deletion use the entry identifier and remain subject to RLS.

### 3.4 User interface evidence

The current browser-captured welcome and authentication screens are included in [SCREENSHOTS.md](./SCREENSHOTS.md). A successful authenticated dashboard screenshot should be captured after a demo Supabase account is configured; the included captures do not imply a production account or live provider configuration.

## 4. Database design

The application schema contains `financial_entries`, `customers`, `products`, `invoices`, `businesses`, and `business_members`, linked to Supabase Auth users. Full fields, constraints, indexes, ownership rules, access matrix, and migration references are in [DATABASE_DESIGN.md](./DATABASE_DESIGN.md).

### 4.1 Entity summary

- A user can create personal records and can belong to one or more businesses.
- Personal records are user-owned; business-scoped records reference a workspace and are accessible according to membership and role.
- An invoice may reference a customer and stores its line items as a JSONB array.

## 5. Implementation

### 5.1 Technology stack

- **Next.js 16 / React 19:** app routing and client-rendered interactive interface.
- **TypeScript:** typed UI and database row models.
- **Supabase Auth / `@supabase/ssr`:** authentication client and session-aware helpers.
- **Supabase PostgreSQL:** durable entry storage, SQL constraints, index, grants, and RLS.
- **CSS / Tailwind CSS 4:** styling and responsive layout.

### 5.2 Important repository areas

| Area | Responsibility |
|---|---|
| `src/app/page.tsx` | Welcome, language, authentication, mode-selection, and dashboard state flow |
| `src/dashboards/SampleDashboard.tsx` | Dashboard navigation and layout shell |
| `src/dashboards/FinancialEntriesPanel.tsx` | Entry queries, form validation, CRUD, filtering, and pagination |
| `src/lib/supabase/` | Supabase browser/server clients and generated database types |
| `supabase/migrations/` | Versioned database schema and policy changes |
| `supabase/tests/` | PostgreSQL RLS isolation test |

### 5.3 Security and privacy

All application tables have RLS enabled. Personal rows are scoped to their authenticated owner; business rows are scoped to workspace membership, with role-specific mutation policies. Business membership functions validate the caller's role and are executable only by authenticated callers. Financial-entry descriptions are limited to 160 characters and amounts must be greater than zero. Credentials for a hosted environment must be provided outside source control; only a publishable Supabase key is intended for client-side use.

## 6. Testing approach

The repository includes Vitest/Testing Library component coverage and pgTAP database policy tests. The results below are a historical local verification snapshot from 18 December 2026; they do not certify later workspace, role, or UI changes. Re-run the relevant checks against the current source and migration set before submission or release.

| Test area | Check | Recorded evidence / status |
|---|---|---|
| Entry component behavior | `npm test` | Pass: 4/4 tests, 18 Dec 2026 |
| TypeScript/production compilation | `npm run build` | Pass: Next.js production build, 18 Dec 2026 |
| Lint | `npm run lint` | Pass: clean root lint, 18 Dec 2026 |
| Database access policies | `npx supabase test db` (local Supabase running) | Historical snapshot: 41 assertions across 2 pgTAP files, 18 Dec 2026; current role migration requires fresh verification |
| Manual authentication | Try each provider configured for the demo | [Observed result/provider] |
| Manual entry workflow | Add, list, edit, delete; change mode/type; reload | [Observed result] |

## 7. Limitations and future work

### 7.1 Current limitations

- Tax calculation, statutory accounting, payments, and suppliers are not included.
- Member management can add an existing account by email; the app does not provide an email invitation/acceptance workflow.
- Browser screenshots do not yet include an authenticated dashboard session.
- Mode and language preferences are stored in the browser, not synchronized across devices or managed as account settings.
- Real SMS, Google OAuth, hosted migrations, and production deployment depend on external configuration not included in this repository.

### 7.2 Future work

1. Add data import and a documented backup/restore procedure.
2. Add an invitation and acceptance flow for business members.
3. Add audited end-to-end coverage for configured auth, business roles, and full record workflows.
4. Improve accessibility and validate the responsive interface with users.
5. Add tax/statutory accounting only after requirements and jurisdictional scope are established.

## 8. Conclusion

Daily Service Hisab demonstrates a focused full-stack bookkeeping workflow: a browser interface, authenticated access, relational persistence, and database-enforced personal and business access boundaries. Its scope includes a personal/business ledger, lightweight customer and invoice workflows, reports, and business roles, rather than a complete accounting suite. Before submission or release, verify the current migration set and configured providers, capture an authenticated demo, and replace the report's academic placeholders with accurate details.

## 9. References

1. Next.js Documentation, https://nextjs.org/docs (accessed: **[date]**).
2. React Documentation, https://react.dev/learn (accessed: **[date]**).
3. Supabase Documentation, https://supabase.com/docs (accessed: **[date]**).
4. PostgreSQL Documentation, https://www.postgresql.org/docs/ (accessed: **[date]**).
5. Project source code and SQL migrations, **Daily Service Hisab repository** (accessed: **[date]**).

## 10. Appendices

- **Appendix A — Diagrams:** [system context, activity flow, and entity relationship diagram](./DIAGRAMS.md).
- **Appendix B — Database design:** [schema and security details](./DATABASE_DESIGN.md).
- **Appendix C — Screenshots:** [captured UI evidence and limitations](./SCREENSHOTS.md).
- **Appendix D — Installation guide:** [README local setup](../README.md#local-setup).

### Submission preparation checklist

- [ ] Fill in student, guide, institution, academic year, and actual dates.
- [ ] Confirm certificate, declaration, and citation wording with the college.
- [x] Run and record local checks; database and application results are recorded above.
- [ ] Capture a dashboard screenshot using a dedicated demo account after Supabase Auth is configured.
- [ ] Add institution-required pagination, headers/footers, and print/PDF formatting.
- [ ] Remove any project feature claim that cannot be demonstrated in the submitted build.
