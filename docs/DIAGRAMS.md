# System diagrams

These diagrams describe the **current implemented slice**. The dotted/dashed future modules are not present in the current database schema.

## 1. System context / high-level architecture

```mermaid
flowchart LR
  U[User / browser] -->|HTTPS UI| N[Next.js application]
  N -->|Sign-in, session| A[Supabase Auth]
  N -->|CRUD financial entries| DB[(Supabase PostgreSQL)]
  DB -->|RLS: auth.uid() owns row| DB
  N -. future scope .-> X[Customers, catalogue, invoices, reports]
```

## 2. Entry management activity

```mermaid
flowchart TD
  S([Start]) --> L[Open application]
  L --> Q{Authenticated session?}
  Q -- No --> AUTH[Sign in / sign up]
  AUTH --> AP[Supabase Auth validates configured provider]
  AP -->|Success| MODE[Choose personal, business, or both]
  AP -->|Failure| ERR[Show authentication error]
  ERR --> AUTH
  Q -- Yes --> MODE
  MODE --> DASH[Open dashboard]
  DASH --> FORM[Enter type, mode, description, amount, and date]
  FORM --> VALID{Client input valid?}
  VALID -- No --> FORMERR[Show validation error]
  FORMERR --> FORM
  VALID -- Yes --> SAVE[Insert or update through Supabase client]
  SAVE --> RLS{Database constraints and RLS pass?}
  RLS -- No --> DBERR[Show save error]
  DBERR --> FORM
  RLS -- Yes --> LIST[Reload and display date-ordered entries]
  LIST --> ACT{Next action}
  ACT -->|Edit| FORM
  ACT -->|Delete| DEL[Delete own row; RLS checks owner]
  DEL --> LIST
  ACT -->|Browse more| MORE[Load next date/id page]
  MORE --> LIST
  ACT -->|Sign out| END([End])
```

## 3. Entity relationship diagram

```mermaid
erDiagram
  AUTH_USERS ||--o{ FINANCIAL_ENTRIES : owns
  AUTH_USERS {
    uuid id PK
  }
  FINANCIAL_ENTRIES {
    uuid id PK
    uuid user_id FK
    text entry_mode
    text entry_type
    text description
    numeric_12_2 amount
    date occurred_on
    timestamptz created_at
  }
```

`AUTH_USERS` is Supabase Auth's managed `auth.users` table; this project does not create or directly maintain it. The application-owned schema currently has only `financial_entries`.

## 4. Use-case overview

```mermaid
flowchart LR
  USER((User))
  subgraph DSH[Daily Service Hisab]
    UC1([Register / sign in])
    UC2([Choose workspace mode])
    UC3([Create income or expense])
    UC4([View and filter entries])
    UC5([Edit own entry])
    UC6([Delete own entry])
    UC7([Load more entries])
    FUT([Manage customers, products, invoices])
  end
  USER --- UC1
  USER --- UC2
  USER --- UC3
  USER --- UC4
  USER --- UC5
  USER --- UC6
  USER --- UC7
  USER -. planned only .- FUT
```

## 5. Deployment boundary

```mermaid
flowchart TB
  subgraph Client[User device]
    Browser[Browser: Next.js/React UI]
  end
  subgraph Supabase[Supabase project]
    Auth[Auth service]
    Postgres[(PostgreSQL + RLS)]
  end
  Browser -->|publishable key + user session| Auth
  Browser -->|authenticated Data API requests| Postgres
  Auth -. session identity .-> Postgres
```

The application must never use a Supabase service-role key in the browser. The configured publishable key is not a substitute for authorization; row-level policies provide the per-user row boundary.
