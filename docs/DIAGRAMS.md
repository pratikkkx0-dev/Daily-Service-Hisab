# System architecture

These diagrams reflect the current repository migrations and application routes. Hosted provider configuration and deployment are environment-specific and are not asserted here.

## 1. System context

```mermaid
flowchart LR
  U[User] --> B[Browser]
  B --> N[Next.js App Router]
  N -->|OTP, password, OAuth| A[Supabase Auth]
  N -->|Session-authenticated requests| D[(Supabase PostgreSQL)]
  A -->|JWT / session identity| D
  D --> RLS[Constraints and row-level security]
```

The app uses a publishable Supabase key in the browser. The key identifies the project but does not authorize access by itself; PostgreSQL grants, policies, and the signed-in user identity define the data boundary.

## 2. Application structure

```mermaid
flowchart TB
  subgraph App[Next.js App Router]
    ROOT[src/app/page.tsx<br/>welcome, auth, dashboard flow]
    AUTH[src/app/auth/*<br/>callback, errors, password update]
    MONTH[src/app/monthly-report/page.tsx<br/>monthly report route]
    SHELL[src/dashboards/SampleDashboard.tsx<br/>navigation and dashboard shell]
    LEDGER[Financial entries panel]
    BUSINESS[Customers, products, invoices]
    WORKSPACE[Business membership and roles]
    REPORTS[Date-range and monthly reports]
    PROFILE[Profile and preferences]
    ROOT --> SHELL
    SHELL --> LEDGER
    SHELL --> BUSINESS
    SHELL --> REPORTS
    SHELL --> WORKSPACE
    SHELL --> PROFILE
    MONTH --> REPORTS
  end
  APPCLIENT[Supabase browser client] --> AUTHCLIENT[Supabase Auth]
  APPCLIENT --> DB[(PostgreSQL Data API)]
```

The primary route and dashboard modules are interactive client components. Supabase browser, server, and cookie/session helpers are grouped under `src/lib/supabase/`; auth session refresh is connected through `src/proxy.ts`.

## 3. Data model

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : configures
  AUTH_USERS ||--o{ FINANCIAL_ENTRIES : creates
  AUTH_USERS ||--o{ CUSTOMERS : creates
  AUTH_USERS ||--o{ PRODUCTS : creates
  AUTH_USERS ||--o{ INVOICES : creates
  AUTH_USERS ||--o{ BUSINESSES : owns
  AUTH_USERS ||--o{ BUSINESS_MEMBERS : joins
  BUSINESSES ||--o{ BUSINESS_MEMBERS : includes
  BUSINESSES o|--o{ FINANCIAL_ENTRIES : scopes
  BUSINESSES o|--o{ CUSTOMERS : scopes
  BUSINESSES o|--o{ PRODUCTS : scopes
  BUSINESSES o|--o{ INVOICES : scopes
  CUSTOMERS o|--o{ INVOICES : receives

  AUTH_USERS { uuid id PK }
  PROFILES { uuid user_id PK; text workspace_mode }
  BUSINESSES { uuid id PK; uuid owner_id FK; text name }
  BUSINESS_MEMBERS { uuid id PK; uuid business_id FK; uuid user_id FK; text role }
  FINANCIAL_ENTRIES { uuid id PK; uuid user_id FK; uuid business_id FK; text entry_mode; text entry_type; text description; numeric amount; date occurred_on }
  CUSTOMERS { uuid id PK; uuid user_id FK; uuid business_id FK; text name; text phone; text email }
  PRODUCTS { uuid id PK; uuid user_id FK; uuid business_id FK; text name; numeric price; boolean active }
  INVOICES { uuid id PK; uuid user_id FK; uuid business_id FK; uuid customer_id FK; text invoice_number; jsonb items; numeric total; date due_date; text status }
```

`business_id` is nullable on ledger and business-record tables: a null value represents a legacy or personal user-owned record; a non-null value scopes the record to a business workspace. Invoice line items are stored as JSONB in the invoice row. `auth.users` is managed by Supabase Auth.

## 4. Entry and invoice flow

```mermaid
flowchart TD
  START([Open workspace]) --> SESSION{Signed-in session?}
  SESSION -- No --> SIGNIN[Sign in with configured provider]
  SIGNIN --> AUTH{Auth succeeds?}
  AUTH -- No --> ERROR[Show auth error]
  ERROR --> SIGNIN
  AUTH -- Yes --> MODE[Choose personal or business context]
  SESSION -- Yes --> MODE
  MODE --> FORM[Enter or edit record]
  FORM --> CLIENT[Client-side input checks]
  CLIENT --> REQUEST[Send request using Supabase client]
  REQUEST --> DBRULES{Constraints and RLS allow it?}
  DBRULES -- No --> SAVEERROR[Show save error]
  SAVEERROR --> FORM
  DBRULES -- Yes --> REFRESH[Refresh visible records and summaries]
```

For business data, the selected `business_id` must be one the signed-in user belongs to. Role-specific RLS policies govern read, create, update, and delete operations; client-side filtering is not treated as authorization.

## 5. Business roles

```mermaid
flowchart TB
  BUSINESS[Business workspace] --> OWNER[Owner]
  BUSINESS --> ADMIN[Admin]
  BUSINESS --> ACCOUNTANT[Accountant]
  BUSINESS --> STAFF[Staff]
  BUSINESS --> VIEWER[Viewer]
```

The migration defines `owner`, `admin`, `accountant`, `staff`, and `viewer`. Owners/admins manage membership through database functions. The exact operation permissions vary by table and are documented in [DATABASE_DESIGN.md](./DATABASE_DESIGN.md).

## 6. Deployment boundary

```mermaid
flowchart TB
  subgraph Device[User device]
    Browser[Browser UI and Supabase publishable key]
  end
  subgraph Project[Supabase project]
    Auth[Auth service]
    API[PostgREST / database API]
    DB[(PostgreSQL)]
    Policies[RLS policies and constraints]
    Auth --> API
    API --> DB
    DB --> Policies
  end
  Browser -->|Sign-in| Auth
  Browser -->|User-scoped queries| API
```

The service-role key must remain server-side and is not required by the current browser data-access flow. Before hosted deployment, configure Supabase Auth providers, Site URL, callback allow-list, environment variables, and reviewed migrations for the intended project.
