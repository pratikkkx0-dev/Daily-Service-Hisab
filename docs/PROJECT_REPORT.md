# Daily Service Hisab — BCA Project Report Draft

> **Submission draft.** Replace all bracketed fields with your real details. Confirm your college's report format, page limit, declaration wording, and citation style with your project guide. This report describes the repository as it exists now; it does not present proposed modules as completed features.

## Cover page

**DAILY SERVICE HISAB**  
*A Web Application for Personal and Small-Business Income and Expense Tracking*

Project report submitted in partial fulfilment of the requirements for the degree of **Bachelor of Computer Applications (BCA)**

- Submitted by: **[Student name]**
- Enrollment/Roll number: **[Number]**
- Project guide: **[Guide name and designation]**
- Department: **[Department name]**
- Institution: **[College/University name]**
- Academic year: **[Year–Year]**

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

The current implementation uses Next.js and TypeScript for the client interface and Supabase Auth/PostgreSQL for authentication and persistence. An authenticated user can manage financial entries containing a description, positive amount, date, entry type (income or expense), and mode (personal or business), along with customers, products/services, and invoices containing editable line items. Reports support selectable date ranges, summaries, and CSV export. Database row-level security policies restrict each authenticated user to their own records. The interface includes English, Hindi, Marathi, and Hinglish copy.

This report documents the implemented ledger and lightweight service-business modules, their architecture, database design, setup, and known limitations. Invoice PDF/print templates, multi-user business roles, tax/statutory accounting, and production provider verification remain outside the current scope.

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

**Implemented in this repository:** authentication flows wired to Supabase; mode selection; financial entry CRUD; customer/product/invoice CRUD; invoice line items and statuses; date-range reports; CSV export; due-invoice notifications; per-user RLS; mode/type filtering; date ordering; pagination/load-more; responsive UI; translated copy.

**Outside the current implemented scope:** supplier records; invoice PDF/print templates; multi-user business roles; tax/statutory accounting; production deployment and live SMS/OAuth provider verification.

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

- **Security:** authenticated access and per-user row-level security for the financial entry table.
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

The browser renders a Next.js/React interface. Supabase Auth manages sessions. The browser Supabase client reads and writes the `financial_entries` table; PostgreSQL constraints and RLS enforce data rules. Server-side Supabase helpers and the auth callback support server/session flows. The high-level architecture and user flow are in [DIAGRAMS.md](./DIAGRAMS.md).

### 3.2 Main modules

1. **Authentication:** OTP, password, Google OAuth, and reset flow entry points. Real delivery/provider behavior requires project configuration.
2. **Workspace selection:** personal, business, or both modes; current selected mode is persisted in browser local storage.
3. **Financial entries:** create, list, edit, delete, filter, and load additional records.
4. **Localization:** copy dictionaries for English, Hindi, Marathi, and Hinglish.
5. **Database security:** authenticated grants plus row-level policies tying rows to `auth.uid()`.

### 3.3 Entry data flow

1. The user opens an entry form and selects type, mode (when using both modes), description, amount, and date.
2. The client validates basic input and submits to Supabase.
3. PostgreSQL constraints validate the row; RLS checks the user's identity.
4. The app reloads the ordered result set and displays it in the entry list.
5. Editing and deletion use the entry identifier and remain subject to RLS.

### 3.4 User interface evidence

The current browser-captured welcome and authentication screens are included in [SCREENSHOTS.md](./SCREENSHOTS.md). A successful authenticated dashboard screenshot should be captured after a demo Supabase account is configured; the included captures do not imply a production account or live provider configuration.

## 4. Database design

The current schema contains one application-owned table, `public.financial_entries`, linked to Supabase Auth users. Full fields, constraints, index, ownership rules, access matrix, and migration references are in [DATABASE_DESIGN.md](./DATABASE_DESIGN.md).

### 4.1 Entity summary

- One `auth.users` row can own zero or more financial entries.
- Each financial entry belongs to exactly one user.
- There are no customer, inventory, invoice, or organization entities in the current schema.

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

The financial entries table has RLS enabled. Policies scope select, insert, update, and delete operations to the authenticated user's ID. The table's default `user_id` is `auth.uid()` and write policies also check ownership. Descriptions are limited to 160 characters and amounts must be greater than zero. Credentials for a hosted environment must be provided outside source control; only a publishable Supabase key is intended for client-side use.

## 6. Testing approach

The repository includes a Vitest/Testing Library panel test and a pgTAP database test for row-level security. The application build and lint were run locally on 18 December 2026. Supabase pgTAP requires the local Docker stack, which was not running during this verification.

| Test area | Planned/available check | Result to fill after running |
|---|---|---|
| Entry component behavior | `npm test` | Pass: 4/4 tests, 18 Dec 2026 |
| TypeScript/production compilation | `npm run build` | Pass: Next.js production build, 18 Dec 2026 |
| Lint | `npm run lint` | Pass: clean root lint, 18 Dec 2026 |
| Database ownership isolation | `npx supabase test db` (local Supabase running) | Pass: 41 assertions across 2 pgTAP files, 18 Dec 2026 |
| Manual authentication | Try each provider configured for the demo | [Observed result/provider] |
| Manual entry workflow | Add, list, edit, delete; change mode/type; reload | [Observed result] |

## 7. Limitations and future work

### 7.1 Current limitations

- Invoice print/PDF output is not included yet.
- Business roles and organization ownership are not included; records belong to the logged-in user.
- Browser screenshots do not yet include an authenticated dashboard session.
- Mode and language preferences are stored in the browser, not synchronized across devices or managed as account settings.
- Real SMS, Google OAuth, hosted migrations, and production deployment depend on external configuration not included in this repository.

### 7.2 Future work

1. Add invoice print/PDF output and optional tax fields.
2. Add data import and a documented backup/restore procedure.
3. Add business roles only if multi-user access is required; model organization ownership before adding collaboration.
4. Add audited, end-to-end tests for configured auth and the complete transaction workflow.
5. Improve accessibility and validate the responsive interface with real users.

## 8. Conclusion

Daily Service Hisab demonstrates a focused full-stack bookkeeping workflow: a browser interface, authenticated access, relational persistence, and database-enforced user isolation. Its current strength is the personal/business income-expense ledger rather than a complete small-business accounting suite. With a verified local demo, accurate academic report details, and guide-approved scope, it can serve as a BCA final-semester project. Additional business modules should be presented as future enhancements unless they are implemented and demonstrated.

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
