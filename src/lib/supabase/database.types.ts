export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];
export type FinancialEntryType = "income" | "expense";
export type FinancialEntryMode = "personal" | "business";
export type InvoiceStatus = "draft" | "sent" | "paid" | "overdue" | "cancelled";

export type FinancialEntry = {
  id: string;
  user_id: string;
  entry_mode: FinancialEntryMode;
  entry_type: FinancialEntryType;
  description: string;
  amount: number;
  occurred_on: string;
  created_at: string;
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
};

type Table<Row, Insert, Update> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] };

export type Database = {
  public: {
    Tables: {
      customers: Table<Customer, Omit<Customer, "id" | "user_id" | "created_at" | "updated_at"> & Partial<Pick<Customer, "id" | "user_id" | "created_at" | "updated_at">>, Partial<Customer>>;
      financial_entries: Table<FinancialEntry, {
        id?: string;
        user_id?: string;
        entry_mode?: FinancialEntryMode;
        entry_type: FinancialEntryType;
        description: string;
        amount: number;
        occurred_on?: string;
        created_at?: string;
      }, Partial<FinancialEntry>>;
      invoices: Table<Invoice, Omit<Invoice, "id" | "user_id" | "created_at" | "updated_at"> & Partial<Pick<Invoice, "id" | "user_id" | "created_at" | "updated_at">>, Partial<Invoice>>;
      products: Table<Product, Omit<Product, "id" | "user_id" | "created_at" | "updated_at"> & Partial<Pick<Product, "id" | "user_id" | "created_at" | "updated_at">>, Partial<Product>>;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
