export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];
export type FinancialEntryType = "income" | "expense";
export type FinancialEntryMode = "personal" | "business";
export type InvoiceStatus = "draft" | "sent" | "paid" | "overdue" | "cancelled";
export type WorkspaceMode = "personal" | "business" | "both";
export type BusinessRole = "owner" | "admin" | "accountant" | "staff" | "viewer";
export type AppLanguage = "en" | "hi" | "mr" | "hinglish";

export type Profile = {
  user_id: string;
  workspace_mode: WorkspaceMode | null;
  language: AppLanguage;
  role: "user" | "admin";
  created_at: string;
  updated_at: string;
};

export type AdminUser = {
  user_id: string;
  email: string | null;
  full_name: string | null;
  workspace_mode: WorkspaceMode | null;
  language: AppLanguage;
  role: "user" | "admin";
  created_at: string;
  entry_count?: number;
  business_count?: number;
  customer_count?: number;
};

export type AdminOverviewStats = {
  total_users: number;
  total_businesses: number;
  total_entries: number;
  total_customers: number;
  new_users_today: number;
  total_income: number;
  total_expense: number;
  net_balance: number;
  signups_7d: { day: string; count: number }[];
};

export type AdminBusinessRow = {
  id: string;
  name: string;
  owner_id: string;
  owner_email: string | null;
  customer_count: number;
  invoice_count: number;
  total_sales: number;
  created_at: string;
};

export type AdminCustomerRow = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  business_id: string | null;
  business_name: string | null;
  owner_email: string | null;
  outstanding_balance: number;
  created_at: string;
};

export type AdminEntryRow = {
  id: string;
  user_id: string;
  owner_email: string | null;
  owner_name: string | null;
  entry_type: FinancialEntryType;
  amount: number;
  category: string | null;
  note: string | null;
  description: string;
  occurred_on: string;
  created_at: string;
  business_id: string | null;
  business_name: string | null;
};

export type AdminInvoiceRow = {
  id: string;
  business_id: string | null;
  business_name: string | null;
  owner_email: string | null;
  customer_id: string | null;
  customer_name: string | null;
  invoice_number: string;
  title: string;
  status: string;
  total: number;
  subtotal: number;
  issue_date: string;
  due_date: string | null;
  notes: string | null;
  created_at: string;
};

export type AppSettings = {
  id: boolean;
  app_name: string;
  support_whatsapp: string;
  updated_at: string;
};

export type FinancialEntry = {
  id: string;
  user_id: string;
  entry_mode: FinancialEntryMode;
  entry_type: FinancialEntryType;
  description: string;
  amount: number;
  occurred_on: string;
  created_at: string;
  business_id: string | null;
  category?: string | null;
  note?: string | null;
};

export type Customer = {
  id: string;
  user_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  business_id: string | null;
};

export type Product = {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  unit: string;
  price: number;
  active: boolean;
  created_at: string;
  updated_at: string;
  business_id: string | null;
};

export type InvoiceItem = { description: string; quantity: number; unit_price: number };

export type Invoice = {
  id: string;
  user_id: string;
  customer_id: string | null;
  invoice_number: string;
  title: string;
  items: InvoiceItem[];
  subtotal: number;
  total: number;
  issue_date: string;
  due_date: string | null;
  status: InvoiceStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  business_id: string | null;
};

export type Business = { id: string; owner_id: string; name: string; created_at: string };
export type BusinessMember = { id: string; business_id: string; user_id: string; email?: string | null; role: BusinessRole; created_at: string };

type Table<Row, Insert, Update> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] };

export type Database = {
  public: {
    Tables: {
      businesses: Table<Business, Omit<Business, "id" | "owner_id" | "created_at"> & Partial<Pick<Business, "id" | "owner_id" | "created_at">>, Partial<Business>>;
      business_members: Table<BusinessMember, Omit<BusinessMember, "id" | "created_at" | "email"> & Partial<Pick<BusinessMember, "id" | "created_at">>, Partial<BusinessMember>>;
      customers: Table<Customer, Omit<Customer, "id" | "user_id" | "created_at" | "updated_at" | "business_id"> & { business_id?: string | null } & Partial<Pick<Customer, "id" | "user_id" | "created_at" | "updated_at">>, Partial<Customer>>;
      financial_entries: Table<FinancialEntry, {
        id?: string;
        user_id?: string;
        entry_mode?: FinancialEntryMode;
        entry_type: FinancialEntryType;
        description: string;
        amount: number;
        occurred_on?: string;
        created_at?: string;
        business_id?: string | null;
        category?: string | null;
        note?: string | null;
      }, Partial<FinancialEntry>>;
      invoices: Table<Invoice, Omit<Invoice, "id" | "user_id" | "created_at" | "updated_at" | "business_id"> & { business_id?: string | null } & Partial<Pick<Invoice, "id" | "user_id" | "created_at" | "updated_at">>, Partial<Invoice>>;
      profiles: Table<Profile, Omit<Profile, "created_at" | "updated_at" | "language" | "role"> & Partial<Pick<Profile, "created_at" | "updated_at" | "language" | "role">>, Partial<Profile>>;
      products: Table<Product, Omit<Product, "id" | "user_id" | "created_at" | "updated_at" | "business_id"> & { business_id?: string | null } & Partial<Pick<Product, "id" | "user_id" | "created_at" | "updated_at">>, Partial<Product>>;
      app_settings: Table<AppSettings, Omit<AppSettings, "updated_at"> & Partial<Pick<AppSettings, "updated_at">>, Partial<AppSettings>>;
    };
    Views: Record<string, never>;
    Functions: {
      create_business: { Args: { business_name: string }; Returns: string };
      add_business_member_by_email: { Args: { p_business_id: string; p_email: string; p_role: BusinessRole }; Returns: string };
      get_business_members: { Args: { p_business_id: string }; Returns: BusinessMember[] };
      update_business_member_role: { Args: { p_business_id: string; p_user_id: string; p_role: Exclude<BusinessRole, "owner"> }; Returns: undefined };
      remove_business_member: { Args: { p_business_id: string; p_user_id: string }; Returns: undefined };
      admin_list_users: { Args: { p_limit: number; p_offset: number }; Returns: AdminUser[] };
      admin_update_user: { Args: { p_user_id: string; p_full_name: string; p_workspace_mode: WorkspaceMode | null; p_language: AppLanguage }; Returns: undefined };
      admin_update_user_role_safe: { Args: { p_user_id: string; p_full_name: string; p_workspace_mode: WorkspaceMode | null; p_language: AppLanguage; p_role: "user" | "admin" }; Returns: undefined };
      admin_delete_user: { Args: { p_user_id: string }; Returns: undefined };
      admin_delete_user_target: { Args: { p_user_id: string; p_confirm_email: string }; Returns: undefined };
      admin_user_impact: { Args: { p_user_id: string }; Returns: Json };
      admin_overview_stats: { Args: Record<string, never>; Returns: Json };
      admin_list_businesses: { Args: { p_limit: number; p_offset: number }; Returns: AdminBusinessRow[] };
      admin_list_customers: { Args: { p_limit: number; p_offset: number }; Returns: AdminCustomerRow[] };
      admin_list_entries: { Args: { p_limit: number; p_offset: number; p_user_id?: string | null }; Returns: AdminEntryRow[] };
      admin_update_business: { Args: { p_business_id: string; p_name: string }; Returns: undefined };
      admin_delete_business: { Args: { p_business_id: string; p_confirm_name: string }; Returns: undefined };
      admin_business_impact: { Args: { p_business_id: string }; Returns: Json };
      admin_update_customer: { Args: { p_customer_id: string; p_name: string; p_phone: string | null; p_email: string | null; p_notes: string | null }; Returns: undefined };
      admin_delete_customer: { Args: { p_customer_id: string }; Returns: undefined };
      admin_update_entry: { Args: { p_entry_id: string; p_description: string; p_amount: number; p_entry_type: FinancialEntryType; p_occurred_on: string; p_category: string | null; p_note: string | null }; Returns: undefined };
      admin_delete_entry: { Args: { p_entry_id: string }; Returns: undefined };
      admin_list_invoices: { Args: { p_limit: number; p_offset: number }; Returns: AdminInvoiceRow[] };
      admin_update_invoice: { Args: { p_invoice_id: string; p_invoice_number: string; p_title: string; p_status: string; p_issue_date: string; p_due_date: string | null; p_notes: string | null }; Returns: undefined };
      admin_delete_invoice: { Args: { p_invoice_id: string }; Returns: undefined };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
