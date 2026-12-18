# Database design

## 1. Design summary

The application schema contains the financial ledger plus business workspace records. Each record is owned by one Supabase Auth user. The current project does not define organizations or multi-user roles; business records are user-owned.

## 2. Entity relationship

```mermaid
erDiagram
  AUTH_USERS ||--o{ FINANCIAL_ENTRIES : owns
  AUTH_USERS ||--o{ CUSTOMERS : owns
  AUTH_USERS ||--o{ PRODUCTS : owns
  AUTH_USERS ||--o{ INVOICES : owns
  CUSTOMERS ||--o{ INVOICES : receives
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
  CUSTOMERS { uuid id PK; uuid user_id FK; text name; text phone; text email }
  PRODUCTS { uuid id PK; uuid user_id FK; text name; numeric price; boolean active }
  INVOICES { uuid id PK; uuid user_id FK; uuid customer_id FK; text invoice_number; jsonb items; numeric total; date due_date; text status }
```

`auth.users` is managed by Supabase Auth. Deleting an Auth user cascades to their owned records. Invoice `items` is a JSONB array of `{description, quantity, unit_price}` line items.

## 3. Table definition

| Column | PostgreSQL type | Null? | Default | Rule / meaning |
|---|---|---:|---|---|
| `id` | `uuid` | No | `gen_random_uuid()` | Primary key |
| `user_id` | `uuid` | No | `auth.uid()` | FK to `auth.users(id)`; cascades on user deletion |
| `entry_type` | `text` | No | — | Allowed: `income`, `expense` |
| `entry_mode` | `text` | No | `personal` | Allowed: `personal`, `business` |
| `description` | `text` | No | — | Must contain a non-whitespace character; max 160 characters |
| `amount` | `numeric(12,2)` | No | — | Must be greater than zero; stored to two decimal places |
| `occurred_on` | `date` | No | `current_date` | Business date supplied by the user or defaulted by database |
| `created_at` | `timestamptz` | No | `now()` | Record creation timestamp |

The `numeric(12,2)` type supports up to ten digits before the decimal point and two after it. The UI also bounds its amount input; database precision and positivity constraints remain authoritative for stored values.

## 4. Indexes and query shape

The migration creates:

```sql
create index financial_entries_user_date_idx
  on public.financial_entries (user_id, occurred_on desc);
```

The client queries by date descending and then `id` descending, with a page size of 50. Subsequent pages use a cursor predicate based on `(occurred_on, id)`. Mode/type filters are applied when requested. If production data volume or query plans warrant it, review the index with `EXPLAIN` and add a composite index only after measuring the actual workload.

## 5. Integrity constraints

- `id` is unique and non-null because it is the primary key.
- `user_id` references an existing authenticated user; user deletion cascades.
- Entry type is restricted to `income` or `expense`.
- Account mode is restricted to `personal` or `business`.
- Description cannot be blank/whitespace-only and has a 160-character limit.
- Amount must be positive and is stored as fixed precision with two decimal places.
- `occurred_on` and `created_at` are non-null.

## 6. Access control / RLS

RLS is enabled on `public.financial_entries`, `public.customers`, `public.products`, and `public.invoices`. Table privileges are revoked from `anon` and `authenticated`, then select/insert/update/delete are granted to `authenticated`. Each policy compares the row's `user_id` with `auth.uid()`; invoice insert/update policies also require a selected customer to belong to the same user.

| Operation | Policy behavior |
|---|---|
| Select | User may read a row only if its `user_id` matches their Auth ID |
| Insert | New row must have `user_id = auth.uid()`; table default supplies it if omitted |
| Update | Existing row must be owned by the user and resulting row must remain owned by the user |
| Delete | User may delete only a row they own |
| Anonymous access | No table privileges/policies for anonymous users |

RLS is the database-level tenant boundary; filtering rows in the UI is not treated as a security boundary. Any future table exposed through the Supabase Data API must receive explicit grants and suitable RLS policies.

## 7. Migration history

| Migration | Change |
|---|---|
| `20261215000000_create_financial_entries.sql` | Creates table, index, grants, RLS, and per-user CRUD policies |
| `20261216000000_add_financial_entry_mode.sql` | Adds `entry_mode`, defaulting existing/new entries to `personal` |
| `20261216000001_limit_financial_entry_description.sql` | Limits description length to 160 characters |
| `20261218000000_add_business_modules.sql` | Adds customers, products, invoices, indexes, grants, and RLS policies |

## 8. Schema SQL (logical reference)

This summarizes the migrations; migrations remain the source of truth:

```sql
create table public.financial_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  entry_type text not null check (entry_type in ('income', 'expense')),
  entry_mode text not null default 'personal'
    check (entry_mode in ('personal', 'business')),
  description text not null
    check (description ~ '[^[:space:]]')
    check (char_length(description) <= 160),
  amount numeric(12, 2) not null check (amount > 0),
  occurred_on date not null default current_date,
  created_at timestamptz not null default now()
);
```

## 9. Potential future schema

Future work can introduce `businesses`, `business_members`, normalized `invoice_items`, tax treatment, and audit history if multi-user collaboration or statutory billing is required. The current invoice JSONB line-item model is intentionally scoped to a single user's lightweight ledger.

## 10. Validation evidence

The repository includes `supabase/tests/financial_entries_rls_test.sql` for ownership isolation. Run it against a local Supabase database and record the actual outcome in the project report before claiming it passed. No result is asserted by this design document.
