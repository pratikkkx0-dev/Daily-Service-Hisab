# Database design

## 1. Design summary

Supabase PostgreSQL stores the financial ledger and lightweight service-business records. Personal records remain user-owned. Business records may additionally reference a business workspace and are shared with its members according to PostgreSQL row-level security (RLS) policies.

The versioned SQL migrations in `supabase/migrations/` are authoritative. The TypeScript models in `src/lib/supabase/database.types.ts` provide application-side types and should be kept in sync with schema changes.

## 2. Entity relationship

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
```

`auth.users` is managed by Supabase Auth. The app-owned tables are `profiles`, `financial_entries`, `customers`, `products`, `invoices`, `businesses`, and `business_members`.

`profiles` stores each account's nullable `workspace_mode` (`personal`, `business`, or `both`). A null value means the user has not completed workspace selection. An Auth insert trigger creates the profile row, and the migration backfills existing Auth users without replacing saved profiles.

## 3. Tables and key fields

| Table | Purpose | Important fields |
| --- | --- | --- |
| `financial_entries` | Personal or business income/expense record | `user_id`, nullable `business_id`, `entry_mode`, `entry_type`, `description`, `amount`, `occurred_on` |
| `customers` | Customer contact and notes | `user_id`, nullable `business_id`, `name`, optional phone/email/notes |
| `products` | Service/product catalogue | `user_id`, nullable `business_id`, `name`, `unit`, `price`, `active` |
| `invoices` | Invoice header and line items | `user_id`, nullable `business_id`, optional `customer_id`, `invoice_number`, JSONB `items`, `subtotal`, `total`, dates, `status` |
| `businesses` | Shared business workspace | `owner_id`, `name` |
| `business_members` | User-to-business membership and role | `business_id`, `user_id`, `role` |
| `profiles` | Per-user workspace preference | `user_id`, nullable `workspace_mode` |

`business_id` is nullable on ledger and business-record tables. Null business IDs are used for personal and legacy user-owned records. Invoice line items are JSONB objects with `description`, `quantity`, and `unit_price` fields.

## 4. Integrity rules and indexes

The financial-entry migrations enforce valid entry modes/types, a non-blank description of at most 160 characters, a positive `numeric(12,2)` amount, a date, and an authenticated owner. Business table migrations add required names, bounded text fields, valid invoice statuses, non-negative prices/totals, and date checks. Business-member roles are restricted to `owner`, `admin`, `accountant`, `staff`, and `viewer`.

Indexes support per-user date browsing, customer/product listing, invoice date/status filtering, business membership lookup, and per-business record queries. Review the migrations for the exact index definitions.

## 5. Access control

RLS is enabled for all seven application-owned tables. Profile rows are readable and writable only by the matching `auth.uid()`. Personal or legacy financial records with a null `business_id` are scoped to their `user_id`. Business-scoped records are visible to workspace members and mutation permissions vary by role and table.

| Operation | Personal / null `business_id` | Business-scoped records |
| --- | --- | --- |
| Read | Owning user | Any business member |
| Create | Authenticated user creates own record | Owner, admin, accountant, or staff; inserted `user_id` must match current user |
| Update financial entries | Owning user | Owner, admin, accountant, or staff |
| Delete financial entries | Owning user | Owner, admin, or accountant |
| Update customers/products/invoices | Owning user | Owner, admin, or staff |
| Delete customers/products/invoices | Owning user | Owner or admin |
| Manage membership | Not applicable | Owner/admin functions; owner membership is protected from role change, upsert, and removal |
| Read/update workspace preference | Own `profiles` row only | Stored per user, not shared with business members |

Invoice insert and update policies verify that a selected customer belongs to the same user or business. Updates cannot change the original `user_id` or `business_id`; database triggers protect that scope. The `viewer` role is read-only. RLS is the authorization boundary; client-side filters and the selected workspace ID are not security controls.

Business helper and membership functions are defined in the business-roles migration. `SECURITY DEFINER` functions use a fixed `pg_catalog, public` search path and execute privileges are restricted to authenticated callers; their authorization checks should be reviewed whenever role behavior changes.

## 6. Migration history

| Migration | Change |
| --- | --- |
| `20261215000000_create_financial_entries.sql` | Creates the ledger table, index, grants, RLS, and per-user CRUD policies |
| `20261216000000_add_financial_entry_mode.sql` | Adds personal/business entry mode |
| `20261216000001_limit_financial_entry_description.sql` | Adds the 160-character description limit |
| `20261218000000_add_business_modules.sql` | Adds customers, products, invoices, indexes, grants, and RLS |
| `20261218000001_add_business_roles.sql` | Adds businesses, memberships, role-aware policies, and membership functions |
| `20261220000000_harden_business_role_policies.sql` | Restricts role mutations, blocks ownership/workspace reassignment, and tightens record/customer policy checks |
| `20261220000001_add_profiles_workspace_mode.sql` | Adds per-user workspace preference, auth-user profile creation, backfill, and self-only RLS |

## 7. Validation

Database tests are stored in `supabase/tests/` and use pgTAP. Run them against the local Supabase stack with `npx supabase test db`. Do not treat historical test output or an unrun test file as proof that the current migration set passes; record the result from the actual target database and migration state.

## 8. Future schema considerations

Potential future work includes normalized invoice line-item rows, audit history, tax treatment, and invitation workflows. These should be designed from explicit product and regulatory requirements rather than inferred from the current lightweight bookkeeping scope.
