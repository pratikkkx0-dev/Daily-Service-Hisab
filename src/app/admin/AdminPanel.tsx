"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  LayoutDashboard,
  LoaderCircle,
  Pencil,
  RefreshCw,
  Search,
  Settings2,
  ShieldAlert,
  Trash2,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { logSupabaseError } from "@/lib/supabase/log-error";
import type {
  AdminBusinessRow,
  AdminCustomerRow,
  AdminEntryRow,
  AdminInvoiceRow,
  AdminOverviewStats,
  AdminUser,
  AppLanguage,
  AppSettings,
  FinancialEntryType,
  WorkspaceMode,
} from "@/lib/supabase/database.types";

type AdminTab = "overview" | "users" | "businesses" | "customers" | "entries";
type PageResult<T> = { data: T[] | null; error: { message: string } | null };

interface AdminPanelProps {
  adminUserId: string;
  adminEmail: string;
}

interface UserDraft {
  fullName: string;
  role: "user" | "admin";
  workspaceMode: WorkspaceMode | "";
  language: AppLanguage;
}

interface EntryDraft {
  description: string;
  amount: string;
  entryType: FinancialEntryType;
  occurredOn: string;
  category: string;
  note: string;
}

interface CustomerDraft {
  name: string;
  phone: string;
  email: string;
  notes: string;
}

interface InvoiceDraft {
  invoiceNumber: string;
  title: string;
  status: string;
  issueDate: string;
  dueDate: string;
  notes: string;
}

type ConfirmState =
  | { kind: "delete-user"; user: AdminUser; typed: string; impact: { entries: number; businesses: number; customers: number } | null; loading: boolean }
  | { kind: "delete-business"; business: AdminBusinessRow; typed: string; impact: { customers: number; invoices: number } | null; loading: boolean }
  | { kind: "delete-customer"; customer: AdminCustomerRow }
  | { kind: "delete-entry"; entry: AdminEntryRow }
  | { kind: "delete-invoice"; invoice: AdminInvoiceRow };

async function fetchAll<T>(fetchPage: (offset: number, pageSize: number) => Promise<PageResult<T>>): Promise<T[]> {
  const rows: T[] = [];
  let offset = 0;
  const pageSize = 500;
  while (true) {
    const { data, error } = await fetchPage(offset, pageSize);
    if (error) throw new Error(error.message);
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return rows;
    offset += pageSize;
  }
}

function localDate(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function formatAmount(amount: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(amount || 0);
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function shortDay(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { weekday: "short" });
}

function errorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object" && "message" in error && typeof (error as { message?: unknown }).message === "string") {
    return (error as { message: string }).message;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="admin-modal-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className="admin-modal">
        <div className="admin-modal-header">
          <h3>{title}</h3>
          <button type="button" className="admin-icon-button" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
export default function AdminPanel({ adminUserId, adminEmail }: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loadErrors, setLoadErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState("");

  const [overview, setOverview] = useState<AdminOverviewStats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [businesses, setBusinesses] = useState<AdminBusinessRow[]>([]);
  const [customers, setCustomers] = useState<AdminCustomerRow[]>([]);
  const [entries, setEntries] = useState<AdminEntryRow[]>([]);
  const [invoices, setInvoices] = useState<AdminInvoiceRow[]>([]);

  const [settingsDraft, setSettingsDraft] = useState({ appName: "Daily Service Hisab", supportWhatsapp: "" });
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);

  const [userSearch, setUserSearch] = useState("");
  const [businessSearch, setBusinessSearch] = useState("");
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [entrySearch, setEntrySearch] = useState("");
  const [entryFilter, setEntryFilter] = useState<"all" | "income" | "expense" | "today" | "month">("all");

  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [userDraft, setUserDraft] = useState<UserDraft>({ fullName: "", role: "user", workspaceMode: "", language: "en" });
  const [editingBusiness, setEditingBusiness] = useState<AdminBusinessRow | null>(null);
  const [businessNameDraft, setBusinessNameDraft] = useState("");
  const [editingCustomer, setEditingCustomer] = useState<AdminCustomerRow | null>(null);
  const [customerDraft, setCustomerDraft] = useState<CustomerDraft>({ name: "", phone: "", email: "", notes: "" });
  const [editingEntry, setEditingEntry] = useState<AdminEntryRow | null>(null);
  const [entryDraft, setEntryDraft] = useState<EntryDraft>({ description: "", amount: "", entryType: "expense", occurredOn: "", category: "", note: "" });
  const [editingInvoice, setEditingInvoice] = useState<AdminInvoiceRow | null>(null);
  const [invoiceDraft, setInvoiceDraft] = useState<InvoiceDraft>({ invoiceNumber: "", title: "", status: "draft", issueDate: "", dueDate: "", notes: "" });

  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [userDetailEntries, setUserDetailEntries] = useState<AdminEntryRow[]>([]);
  const [userDetailLoading, setUserDetailLoading] = useState(false);
  const [userDetailError, setUserDetailError] = useState("");
  const [userDetailFilter, setUserDetailFilter] = useState<"all" | "income" | "expense" | "personal" | "business">("all");
  const [userDetailVisibleCount, setUserDetailVisibleCount] = useState(20);
  const userDetailRequestRef = useRef(0);

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function load() {
      if (refreshKey === 0) setLoading(true); else setRefreshing(true);
      setLoadErrors([]);

      const nextErrors: string[] = [];
      const recordError = (label: string, err: unknown) => {
        logSupabaseError(`admin.load.${label}`, err);
        nextErrors.push(`${label}: ${errorMessage(err, "Unknown error")}`);
      };

      const tasks: Promise<void>[] = [
        (async () => {
          try {
            const rows = await fetchAll<AdminUser>(async (offset, pageSize) => {
              const { data, error } = await supabase.rpc("admin_list_users", { p_limit: pageSize, p_offset: offset });
              return { data, error };
            });
            if (active) setUsers(rows);
          } catch (err) { recordError("Users", err); }
        })(),
        (async () => {
          try {
            const rows = await fetchAll<AdminBusinessRow>(async (offset, pageSize) => {
              const { data, error } = await supabase.rpc("admin_list_businesses", { p_limit: pageSize, p_offset: offset });
              return { data, error };
            });
            if (active) setBusinesses(rows);
          } catch (err) { recordError("Businesses", err); }
        })(),
        (async () => {
          try {
            const rows = await fetchAll<AdminCustomerRow>(async (offset, pageSize) => {
              const { data, error } = await supabase.rpc("admin_list_customers", { p_limit: pageSize, p_offset: offset });
              return { data, error };
            });
            if (active) setCustomers(rows);
          } catch (err) { recordError("Customers", err); }
        })(),
        (async () => {
          try {
            const rows = await fetchAll<AdminEntryRow>(async (offset, pageSize) => {
              const { data, error } = await supabase.rpc("admin_list_entries", { p_limit: pageSize, p_offset: offset });
              return { data, error };
            });
            if (active) setEntries(rows);
          } catch (err) { recordError("Entries", err); }
        })(),
        (async () => {
          try {
            const rows = await fetchAll<AdminInvoiceRow>(async (offset, pageSize) => {
              const { data, error } = await supabase.rpc("admin_list_invoices", { p_limit: pageSize, p_offset: offset });
              return { data, error };
            });
            if (active) setInvoices(rows);
          } catch (err) { recordError("Invoices", err); }
        })(),
        (async () => {
          try {
            const { data, error } = await supabase.rpc("admin_overview_stats");
            if (error) throw error;
            const stats = data as AdminOverviewStats | null;
            if (active) setOverview(stats ? {
              ...stats,
              total_income: Number(stats.total_income || 0),
              total_expense: Number(stats.total_expense || 0),
              net_balance: Number(stats.net_balance || 0),
              signups_7d: Array.isArray(stats.signups_7d) ? stats.signups_7d : [],
            } : null);
          } catch (err) { recordError("Overview", err); }
        })(),
        (async () => {
          try {
            const { data, error } = await supabase.from("app_settings").select("*").eq("id", true).maybeSingle();
            if (error) throw error;
            if (active) {
              const row = (data as AppSettings | null);
              if (row) {
                setSettingsDraft({ appName: row.app_name ?? "Daily Service Hisab", supportWhatsapp: row.support_whatsapp ?? "" });
              }
              setSettingsLoaded(true);
            }
          } catch (err) { recordError("App settings", err); }
        })(),
      ];

      await Promise.allSettled(tasks);
      if (!active) return;
      setLoadErrors(nextErrors);
      setLoading(false);
      setRefreshing(false);
    }

    void load();
    return () => { active = false; };
  }, [refreshKey]);

  const visibleUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((user) => [user.full_name, user.email, user.role, user.workspace_mode].some((value) => (value ?? "").toLowerCase().includes(q)));
  }, [users, userSearch]);

  const visibleBusinesses = useMemo(() => {
    const q = businessSearch.trim().toLowerCase();
    if (!q) return businesses;
    return businesses.filter((row) => [row.name, row.owner_email].some((value) => (value ?? "").toLowerCase().includes(q)));
  }, [businesses, businessSearch]);

  const visibleInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter((row) => [row.invoice_number, row.title, row.business_name, row.customer_name, row.owner_email, row.status].some((value) => (value ?? "").toLowerCase().includes(q)));
  }, [invoices, invoiceSearch]);

  const visibleCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((row) => [row.name, row.phone, row.business_name, row.owner_email, row.email].some((value) => (value ?? "").toLowerCase().includes(q)));
  }, [customers, customerSearch]);

  const visibleEntries = useMemo(() => {
    const today = localDate();
    const monthStart = `${today.slice(0, 7)}-01`;
    const q = entrySearch.trim().toLowerCase();
    return entries.filter((entry) => {
      if (entryFilter === "income" && entry.entry_type !== "income") return false;
      if (entryFilter === "expense" && entry.entry_type !== "expense") return false;
      if (entryFilter === "today" && entry.occurred_on !== today) return false;
      if (entryFilter === "month" && entry.occurred_on < monthStart) return false;
      if (!q) return true;
      return [entry.owner_name, entry.owner_email, entry.description, entry.category, entry.note, entry.entry_type].some((value) => (value ?? "").toLowerCase().includes(q));
    });
  }, [entries, entryFilter, entrySearch]);

  const selectedUser = useMemo(() => users.find((user) => user.user_id === selectedUserId) ?? null, [users, selectedUserId]);

  async function loadUserDetail(userId: string) {
    const requestId = ++userDetailRequestRef.current;
    setUserDetailLoading(true);
    setUserDetailError("");
    try {
      const rows = await fetchAll<AdminEntryRow>(async (offset, pageSize) => {
        const { data, error } = await createClient().rpc("admin_list_entries", { p_limit: pageSize, p_offset: offset, p_user_id: userId });
        return { data, error };
      });
      if (userDetailRequestRef.current !== requestId) return;
      setUserDetailEntries(rows);
      setUserDetailVisibleCount(20);
    } catch (err) {
      if (userDetailRequestRef.current !== requestId) return;
      logSupabaseError("admin.userDetail.entries", err);
      setUserDetailEntries([]);
      setUserDetailError(errorMessage(err, "Could not load user entries."));
    } finally {
      if (userDetailRequestRef.current === requestId) setUserDetailLoading(false);
    }
  }

  const filteredUserDetailEntries = useMemo(() => {
    return userDetailEntries.filter((entry) => {
      if (userDetailFilter === "income") return entry.entry_type === "income";
      if (userDetailFilter === "expense") return entry.entry_type === "expense";
      if (userDetailFilter === "personal") return entry.business_id === null;
      if (userDetailFilter === "business") return entry.business_id !== null;
      return true;
    });
  }, [userDetailEntries, userDetailFilter]);

  const userDetailSummary = useMemo(() => {
    return filteredUserDetailEntries.reduce((result, entry) => {
      const amount = Number(entry.amount || 0);
      if (entry.entry_type === "income") result.income += amount;
      else result.expense += amount;
      result.total += 1;
      return result;
    }, { total: 0, income: 0, expense: 0 });
  }, [filteredUserDetailEntries]);

  const visibleUserDetailEntries = useMemo(() => filteredUserDetailEntries.slice(0, userDetailVisibleCount), [filteredUserDetailEntries, userDetailVisibleCount]);

  function openUserDetail(userId: string) {
    setSelectedUserId(userId);
    setUserDetailFilter("all");
    setUserDetailVisibleCount(20);
    setUserDetailError("");
    setUserDetailEntries([]);
    void loadUserDetail(userId);
  }

  function closeUserDetail() {
    userDetailRequestRef.current += 1;
    setSelectedUserId(null);
    setUserDetailEntries([]);
    setUserDetailError("");
    setUserDetailFilter("all");
    setUserDetailVisibleCount(20);
    setUserDetailLoading(false);
  }

  function refresh() {
    setNotice("");
    setRefreshKey((value) => value + 1);
  }

  function refreshUserDetail() {
    if (selectedUserId) void loadUserDetail(selectedUserId);
  }

  function markSaved(message: string) {
    setNotice(message);
  }

  function markError(operation: string, raw: unknown, fallback: string) {
    logSupabaseError(operation, raw);
    setNotice("");
    setLoadErrors((current) => {
      const msg = `${fallback}: ${errorMessage(raw, "Unknown error")}`;
      return current.includes(msg) ? current : [...current, msg];
    });
  }

  async function saveAppSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = settingsDraft.appName.trim();
    if (!name) {
      setNotice("");
      setLoadErrors((current) => [...current.filter((m) => !m.startsWith("App settings save:")), "App settings save: App name is required."]);
      return;
    }
    setSettingsSaving(true);
    const supabase = createClient();
    const { error } = await supabase.from("app_settings").upsert({
      id: true,
      app_name: name,
      support_whatsapp: settingsDraft.supportWhatsapp.trim(),
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
    setSettingsSaving(false);
    if (error) {
      logSupabaseError("admin.saveAppSettings", error);
      setNotice("");
      setLoadErrors((current) => [...current.filter((m) => !m.startsWith("App settings save:")), `App settings save: ${error.message}`]);
      return;
    }
    setLoadErrors((current) => current.filter((m) => !m.startsWith("App settings") && !m.startsWith("App settings save:")));
    markSaved("App settings saved.");
  }
  async function openDeleteUser(user: AdminUser) {
    setConfirmState({ kind: "delete-user", user, typed: "", impact: null, loading: true });
    const { data, error } = await createClient().rpc("admin_user_impact", { p_user_id: user.user_id });
    if (error) {
      logSupabaseError("admin.userImpact", error);
      setConfirmState({ kind: "delete-user", user, typed: "", impact: null, loading: false });
      setLoadErrors((current) => [...current, `Could not load delete impact: ${error.message}`]);
      return;
    }
    const impact = (data as { entries?: number; businesses?: number; customers?: number } | null) ?? null;
    setConfirmState((current) => current?.kind === "delete-user" && current.user.user_id === user.user_id
      ? { ...current, loading: false, impact: { entries: Number(impact?.entries || 0), businesses: Number(impact?.businesses || 0), customers: Number(impact?.customers || 0) } }
      : current);
  }

  async function openDeleteBusiness(business: AdminBusinessRow) {
    setConfirmState({ kind: "delete-business", business, typed: "", impact: null, loading: true });
    const { data, error } = await createClient().rpc("admin_business_impact", { p_business_id: business.id });
    if (error) {
      logSupabaseError("admin.businessImpact", error);
      setConfirmState({ kind: "delete-business", business, typed: "", impact: null, loading: false });
      setLoadErrors((current) => [...current, `Could not load delete impact: ${error.message}`]);
      return;
    }
    const impact = (data as { customers?: number; invoices?: number } | null) ?? null;
    setConfirmState((current) => current?.kind === "delete-business" && current.business.id === business.id
      ? { ...current, loading: false, impact: { customers: Number(impact?.customers || 0), invoices: Number(impact?.invoices || 0) } }
      : current);
  }

  async function saveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingUser) return;
    setBusyKey(`user:${editingUser.user_id}`);
    const { error } = await createClient().rpc("admin_update_user_role_safe", {
      p_user_id: editingUser.user_id,
      p_full_name: userDraft.fullName,
      p_workspace_mode: userDraft.workspaceMode || null,
      p_language: userDraft.language,
      p_role: userDraft.role,
    });
    setBusyKey(null);
    if (error) return markError("admin.saveUser", error, "Could not update user");
    setEditingUser(null);
    markSaved("User updated.");
    refresh();
  }

  async function confirmDeleteUser() {
    if (confirmState?.kind !== "delete-user") return;
    const target = confirmState.user;
    setBusyKey(`delete-user:${target.user_id}`);
    const { error } = await createClient().rpc("admin_delete_user_target", {
      p_user_id: target.user_id,
      p_confirm_email: confirmState.typed,
    });
    setBusyKey(null);
    if (error) return markError("admin.deleteUser", error, "Could not delete user");
    setConfirmState(null);
    markSaved("User deleted.");
    refresh();
  }

  async function saveBusiness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingBusiness) return;
    setBusyKey(`business:${editingBusiness.id}`);
    const { error } = await createClient().rpc("admin_update_business", {
      p_business_id: editingBusiness.id,
      p_name: businessNameDraft,
    });
    setBusyKey(null);
    if (error) return markError("admin.saveBusiness", error, "Could not update business");
    setEditingBusiness(null);
    markSaved("Business updated.");
    refresh();
  }

  async function confirmDeleteBusiness() {
    if (confirmState?.kind !== "delete-business") return;
    setBusyKey(`delete-business:${confirmState.business.id}`);
    const { error } = await createClient().rpc("admin_delete_business", {
      p_business_id: confirmState.business.id,
      p_confirm_name: confirmState.typed,
    });
    setBusyKey(null);
    if (error) return markError("admin.deleteBusiness", error, "Could not delete business");
    setConfirmState(null);
    markSaved("Business deleted.");
    refresh();
  }

  async function saveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingCustomer) return;
    setBusyKey(`customer:${editingCustomer.id}`);
    const { error } = await createClient().rpc("admin_update_customer", {
      p_customer_id: editingCustomer.id,
      p_name: customerDraft.name,
      p_phone: customerDraft.phone || null,
      p_email: customerDraft.email || null,
      p_notes: customerDraft.notes || null,
    });
    setBusyKey(null);
    if (error) return markError("admin.saveCustomer", error, "Could not update customer");
    setEditingCustomer(null);
    markSaved("Customer updated.");
    refresh();
  }

  async function confirmDeleteCustomer() {
    if (confirmState?.kind !== "delete-customer") return;
    setBusyKey(`delete-customer:${confirmState.customer.id}`);
    const { error } = await createClient().rpc("admin_delete_customer", { p_customer_id: confirmState.customer.id });
    setBusyKey(null);
    if (error) return markError("admin.deleteCustomer", error, "Could not delete customer");
    setConfirmState(null);
    markSaved("Customer deleted.");
    refresh();
  }

  async function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingEntry) return;
    const amount = Number(entryDraft.amount);
    if (!entryDraft.description.trim() || !Number.isFinite(amount) || amount <= 0 || !entryDraft.occurredOn) {
      setLoadErrors((current) => [...current.filter((m) => m !== "Enter a valid description, amount, and date."), "Enter a valid description, amount, and date."]);
      return;
    }
    setBusyKey(`entry:${editingEntry.id}`);
    const { error } = await createClient().rpc("admin_update_entry", {
      p_entry_id: editingEntry.id,
      p_description: entryDraft.description,
      p_amount: amount,
      p_entry_type: entryDraft.entryType,
      p_occurred_on: entryDraft.occurredOn,
      p_category: entryDraft.category || null,
      p_note: entryDraft.note || null,
    });
    setBusyKey(null);
    if (error) return markError("admin.saveEntry", error, "Could not update entry");
    setEditingEntry(null);
    markSaved("Entry updated.");
    refresh();
    if (selectedUserId) refreshUserDetail();
  }

  async function confirmDeleteEntry() {
    if (confirmState?.kind !== "delete-entry") return;
    setBusyKey(`delete-entry:${confirmState.entry.id}`);
    const { error } = await createClient().rpc("admin_delete_entry", { p_entry_id: confirmState.entry.id });
    setBusyKey(null);
    if (error) return markError("admin.deleteEntry", error, "Could not delete entry");
    setConfirmState(null);
    markSaved("Entry deleted.");
    refresh();
    if (selectedUserId) refreshUserDetail();
  }

  async function saveInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingInvoice) return;
    if (!invoiceDraft.invoiceNumber.trim() || !invoiceDraft.title.trim() || !invoiceDraft.issueDate) {
      setLoadErrors((current) => [...current.filter((m) => m !== "Invoice number, title, and issue date are required."), "Invoice number, title, and issue date are required."]);
      return;
    }
    setBusyKey(`invoice:${editingInvoice.id}`);
    const { error } = await createClient().rpc("admin_update_invoice", {
      p_invoice_id: editingInvoice.id,
      p_invoice_number: invoiceDraft.invoiceNumber,
      p_title: invoiceDraft.title,
      p_status: invoiceDraft.status,
      p_issue_date: invoiceDraft.issueDate,
      p_due_date: invoiceDraft.dueDate || null,
      p_notes: invoiceDraft.notes || null,
    });
    setBusyKey(null);
    if (error) return markError("admin.saveInvoice", error, "Could not update invoice");
    setEditingInvoice(null);
    markSaved("Invoice updated.");
    refresh();
  }

  async function confirmDeleteInvoice() {
    if (confirmState?.kind !== "delete-invoice") return;
    setBusyKey(`delete-invoice:${confirmState.invoice.id}`);
    const { error } = await createClient().rpc("admin_delete_invoice", { p_invoice_id: confirmState.invoice.id });
    setBusyKey(null);
    if (error) return markError("admin.deleteInvoice", error, "Could not delete invoice");
    setConfirmState(null);
    markSaved("Invoice deleted.");
    refresh();
  }

  const tabs: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "users", label: "Users", icon: Users },
    { id: "businesses", label: "Businesses", icon: Building2 },
    { id: "customers", label: "Customers", icon: Users },
    { id: "entries", label: "Entries", icon: Wallet },
  ];

  const maxSignup = Math.max(1, ...(overview?.signups_7d.map((d) => d.count) ?? [1]));
  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <span className="admin-brand-mark">DH</span>
          <div>
            <strong>Daily Hisab</strong>
            <small>Admin Panel</small>
          </div>
        </div>

        <nav className="admin-nav" aria-label="Admin sections">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button key={tab.id} type="button" className={activeTab === tab.id ? "admin-nav-item active" : "admin-nav-item"} onClick={() => setActiveTab(tab.id)}>
                <Icon size={18} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="admin-sidebar-foot">
          <p className="admin-sidebar-email">{adminEmail || "Admin"}</p>
          <Link href="/" className="admin-link-muted">Back to app</Link>
        </div>
      </aside>

      <section className="admin-main">
        <header className="admin-topbar">
          <div>
            <p className="admin-eyebrow">Daily Service Hisab</p>
            <h1>Admin Panel</h1>
            <p className="admin-subtitle">Real data, real controls. Changes apply immediately after save.</p>
          </div>
          <button type="button" className="admin-refresh" onClick={refresh} disabled={loading || refreshing}>
            <RefreshCw size={16} className={refreshing ? "admin-spin" : ""} />
            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        </header>

        <div className="admin-mobile-tabs" aria-label="Admin sections">
          {tabs.map((tab) => (
            <button key={tab.id} type="button" className={activeTab === tab.id ? "admin-mobile-tab active" : "admin-mobile-tab"} onClick={() => setActiveTab(tab.id)}>
              {tab.label}
            </button>
          ))}
        </div>

        {notice && <div className="admin-banner admin-banner-success" role="status"><CheckCircle2 size={18} /><span>{notice}</span></div>}
        {loadErrors.length > 0 && (
          <div className="admin-banner admin-banner-error" role="alert">
            <ShieldAlert size={18} />
            <div>
              <strong>Some admin data could not load.</strong>
              <ul className="admin-error-list">
                {loadErrors.map((msg, i) => <li key={`${i}-${msg}`}>{msg}</li>)}
              </ul>
            </div>
          </div>
        )}

        {loading ? (
          <div className="admin-loading"><LoaderCircle size={22} className="admin-spin" /><span>Loading admin data...</span></div>
        ) : (
          <>
            {activeTab === "overview" && (
              <div className="admin-stack">
                <div className="admin-stat-grid">
                  <article className="admin-stat-card"><div className="admin-stat-icon"><Users size={20} /></div><div><p>Total Users</p><strong>{overview?.total_users ?? users.length}</strong></div></article>
                  <article className="admin-stat-card"><div className="admin-stat-icon"><Building2 size={20} /></div><div><p>Total Businesses</p><strong>{overview?.total_businesses ?? businesses.length}</strong></div></article>
                  <article className="admin-stat-card"><div className="admin-stat-icon"><Activity size={20} /></div><div><p>Total Entries</p><strong>{overview?.total_entries ?? entries.length}</strong></div></article>
                  <article className="admin-stat-card"><div className="admin-stat-icon accent"><CalendarDays size={20} /></div><div><p>New Users Today</p><strong>{overview?.new_users_today ?? 0}</strong></div></article>
                </div>

                <div className="admin-stat-grid admin-stat-grid-3">
                  <article className="admin-stat-card"><div className="admin-stat-icon income"><ArrowUpRight size={20} /></div><div><p>Total Income</p><strong>{formatAmount(overview?.total_income ?? 0)}</strong></div></article>
                  <article className="admin-stat-card"><div className="admin-stat-icon expense"><ArrowDownRight size={20} /></div><div><p>Total Expense</p><strong>{formatAmount(overview?.total_expense ?? 0)}</strong></div></article>
                  <article className="admin-stat-card"><div className="admin-stat-icon"><Wallet size={20} /></div><div><p>Net Balance</p><strong className={(overview?.net_balance ?? 0) >= 0 ? "admin-positive" : "admin-negative"}>{formatAmount(overview?.net_balance ?? 0)}</strong></div></article>
                </div>

                <section className="admin-panel-card">
                  <div className="admin-panel-card-head">
                    <div>
                      <h2>New users (last 7 days)</h2>
                      <p>Daily signups across the platform.</p>
                    </div>
                  </div>
                  <div className="admin-signup-list">
                    {(overview?.signups_7d ?? []).map((day) => (
                      <div className="admin-signup-row" key={day.day}>
                        <span className="admin-signup-day">{shortDay(day.day)}</span>
                        <div className="admin-signup-bar-track"><div className="admin-signup-bar" style={{ width: `${Math.max(6, (day.count / maxSignup) * 100)}%` }} /></div>
                        <span className="admin-signup-count">{day.count}</span>
                      </div>
                    ))}
                    {(overview?.signups_7d?.length ?? 0) === 0 && <p className="admin-muted">No signup data yet.</p>}
                  </div>
                </section>

                <section className="admin-panel-card">
                  <div className="admin-panel-card-head">
                    <div>
                      <h2><span className="admin-heading-inline"><Settings2 size={18} />App Settings</span></h2>
                      <p>Branding and support details used by the app.</p>
                    </div>
                  </div>
                  <form className="admin-form admin-settings-form" onSubmit={(event) => void saveAppSettings(event)}>
                    <div className="admin-form-grid">
                      <label className="admin-field"><span>App name</span><input value={settingsDraft.appName} onChange={(e) => setSettingsDraft({ ...settingsDraft, appName: e.target.value })} maxLength={80} required disabled={!settingsLoaded && loadErrors.some((m) => m.startsWith("App settings:"))} /></label>
                      <label className="admin-field"><span>Support WhatsApp</span><input value={settingsDraft.supportWhatsapp} onChange={(e) => setSettingsDraft({ ...settingsDraft, supportWhatsapp: e.target.value })} maxLength={30} placeholder="e.g. +919876543210" /></label>
                    </div>
                    {!settingsLoaded && loadErrors.some((m) => m.startsWith("App settings:")) && <p className="admin-help">Settings could not be loaded. Fix the error above, then refresh.</p>}
                    <div className="admin-modal-actions">
                      <button type="submit" className="admin-button primary" disabled={settingsSaving}>{settingsSaving ? "Saving..." : "Save settings"}</button>
                    </div>
                  </form>
                </section>
              </div>
            )}
            {activeTab === "users" && (
              <section className="admin-panel-card">
                <div className="admin-panel-card-head admin-panel-card-head-row">
                  <div>
                    <h2>Users</h2>
                    <p>Manage name, role, workspace mode. Deleting a user requires email confirmation.</p>
                  </div>
                  <label className="admin-search">
                    <Search size={16} />
                    <input type="search" placeholder="Search name or email" value={userSearch} onChange={(e) => setUserSearch(e.target.value)} />
                  </label>
                </div>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Role</th>
                        <th>Workspace</th>
                        <th>Join Date</th>
                        <th>Entries</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleUsers.map((user) => (
                        <tr key={user.user_id}>
                          <td data-label="Name">
                            <button type="button" className="admin-link-button admin-cell-primary" onClick={() => openUserDetail(user.user_id)}>
                              {user.full_name || "—"}
                            </button>
                          </td>
                          <td data-label="Email">{user.email || "—"}</td>
                          <td data-label="Role"><span className={user.role === "admin" ? "admin-pill admin-pill-admin" : "admin-pill"}>{user.role}</span></td>
                          <td data-label="Workspace">{user.workspace_mode || "—"}</td>
                          <td data-label="Join Date">{formatDate(user.created_at)}</td>
                          <td data-label="Entries">
                            <button type="button" className="admin-link-button" onClick={() => openUserDetail(user.user_id)}>
                              {user.entry_count ?? 0}
                            </button>
                          </td>
                          <td data-label="Actions">
                            <div className="admin-row-actions">
                              <button type="button" className="admin-icon-button" aria-label={`Edit ${user.email || user.user_id}`} onClick={() => { setEditingUser(user); setUserDraft({ fullName: user.full_name ?? "", role: user.role, workspaceMode: (user.workspace_mode ?? "") as WorkspaceMode | "", language: user.language }); }}>
                                <Pencil size={16} />
                              </button>
                              <button type="button" className="admin-icon-button danger" aria-label={`Delete ${user.email || user.user_id}`} disabled={user.user_id === adminUserId} onClick={() => void openDeleteUser(user)}>
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {visibleUsers.length === 0 && <tr><td colSpan={7} className="admin-empty">No users found.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {activeTab === "businesses" && (
              <div className="admin-stack">
                <section className="admin-panel-card">
                  <div className="admin-panel-card-head admin-panel-card-head-row">
                    <div>
                      <h2>Businesses</h2>
                      <p>Edit business names. Deleting requires typing the business name.</p>
                    </div>
                    <label className="admin-search">
                      <Search size={16} />
                      <input type="search" placeholder="Search business or owner" value={businessSearch} onChange={(e) => setBusinessSearch(e.target.value)} />
                    </label>
                  </div>
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Business Name</th>
                          <th>Owner Email</th>
                          <th>Customers</th>
                          <th>Invoices</th>
                          <th>Total Sales</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleBusinesses.map((row) => (
                          <tr key={row.id}>
                            <td data-label="Business Name"><div className="admin-cell-primary">{row.name}</div></td>
                            <td data-label="Owner Email">{row.owner_email || "—"}</td>
                            <td data-label="Customers">{row.customer_count}</td>
                            <td data-label="Invoices">{row.invoice_count}</td>
                            <td data-label="Total Sales">{formatAmount(Number(row.total_sales))}</td>
                            <td data-label="Actions">
                              <div className="admin-row-actions">
                                <button type="button" className="admin-icon-button" aria-label={`Edit ${row.name}`} onClick={() => { setEditingBusiness(row); setBusinessNameDraft(row.name); }}><Pencil size={16} /></button>
                                <button type="button" className="admin-icon-button danger" aria-label={`Delete ${row.name}`} onClick={() => void openDeleteBusiness(row)}><Trash2 size={16} /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {visibleBusinesses.length === 0 && <tr><td colSpan={6} className="admin-empty">No businesses found.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="admin-panel-card">
                  <div className="admin-panel-card-head admin-panel-card-head-row">
                    <div>
                      <h2>Invoices</h2>
                      <p>Invoices across businesses. Edit details or delete with full confirmation.</p>
                    </div>
                    <label className="admin-search">
                      <Search size={16} />
                      <input type="search" placeholder="Search invoice #, title, business" value={invoiceSearch} onChange={(e) => setInvoiceSearch(e.target.value)} />
                    </label>
                  </div>
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Invoice #</th>
                          <th>Title</th>
                          <th>Business</th>
                          <th>Customer / Owner</th>
                          <th>Status</th>
                          <th>Issue Date</th>
                          <th>Due Date</th>
                          <th>Total</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleInvoices.map((row) => (
                          <tr key={row.id}>
                            <td data-label="Invoice #"><div className="admin-cell-primary">{row.invoice_number}</div></td>
                            <td data-label="Title">{row.title || "—"}</td>
                            <td data-label="Business">{row.business_name || "—"}</td>
                            <td data-label="Customer / Owner">
                              <div className="admin-cell-primary">{row.customer_name || "—"}</div>
                              <div className="admin-cell-sub">{row.owner_email || ""}</div>
                            </td>
                            <td data-label="Status"><span className={`admin-pill admin-pill-status-${(row.status || "draft").toLowerCase()}`}>{row.status || "draft"}</span></td>
                            <td data-label="Issue Date">{formatDate(row.issue_date)}</td>
                            <td data-label="Due Date">{formatDate(row.due_date)}</td>
                            <td data-label="Total">{formatAmount(Number(row.total))}</td>
                            <td data-label="Actions">
                              <div className="admin-row-actions">
                                <button type="button" className="admin-icon-button" aria-label={`Edit invoice ${row.invoice_number}`} onClick={() => { setEditingInvoice(row); setInvoiceDraft({ invoiceNumber: row.invoice_number, title: row.title || "", status: row.status || "draft", issueDate: row.issue_date || "", dueDate: row.due_date || "", notes: row.notes || "" }); }}><Pencil size={16} /></button>
                                <button type="button" className="admin-icon-button danger" aria-label={`Delete invoice ${row.invoice_number}`} onClick={() => setConfirmState({ kind: "delete-invoice", invoice: row })}><Trash2 size={16} /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {visibleInvoices.length === 0 && <tr><td colSpan={9} className="admin-empty">No invoices found.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}
            {activeTab === "customers" && (
              <section className="admin-panel-card">
                <div className="admin-panel-card-head admin-panel-card-head-row">
                  <div>
                    <h2>Customers</h2>
                    <p>View and manage customers across businesses.</p>
                  </div>
                  <label className="admin-search">
                    <Search size={16} />
                    <input type="search" placeholder="Search name or phone" value={customerSearch} onChange={(e) => setCustomerSearch(e.target.value)} />
                  </label>
                </div>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Customer Name</th>
                        <th>Phone</th>
                        <th>Business</th>
                        <th>Owner Email</th>
                        <th>Outstanding Balance</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleCustomers.map((row) => (
                        <tr key={row.id}>
                          <td data-label="Customer Name"><div className="admin-cell-primary">{row.name}</div></td>
                          <td data-label="Phone">{row.phone || "—"}</td>
                          <td data-label="Business">{row.business_name || "—"}</td>
                          <td data-label="Owner Email">{row.owner_email || "—"}</td>
                          <td data-label="Outstanding Balance"><span className={Number(row.outstanding_balance) > 0 ? "admin-negative" : ""}>{formatAmount(Number(row.outstanding_balance))}</span></td>
                          <td data-label="Actions">
                            <div className="admin-row-actions">
                              <button type="button" className="admin-icon-button" aria-label={`Edit ${row.name}`} onClick={() => { setEditingCustomer(row); setCustomerDraft({ name: row.name, phone: row.phone ?? "", email: row.email ?? "", notes: row.notes ?? "" }); }}><Pencil size={16} /></button>
                              <button type="button" className="admin-icon-button danger" aria-label={`Delete ${row.name}`} onClick={() => setConfirmState({ kind: "delete-customer", customer: row })}><Trash2 size={16} /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {visibleCustomers.length === 0 && <tr><td colSpan={6} className="admin-empty">No customers found.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {activeTab === "entries" && (
              <section className="admin-panel-card">
                <div className="admin-panel-card-head admin-panel-card-head-row">
                  <div>
                    <h2>Entries</h2>
                    <p>Review and correct financial entries. Deletions show full details before confirmation.</p>
                  </div>
                  <div className="admin-toolbar-actions">
                    <label className="admin-search">
                      <Search size={16} />
                      <input type="search" placeholder="Search user, note, category" value={entrySearch} onChange={(e) => setEntrySearch(e.target.value)} />
                    </label>
                    <select className="admin-select" value={entryFilter} onChange={(e) => setEntryFilter(e.target.value as typeof entryFilter)} aria-label="Filter entries">
                      <option value="all">All</option>
                      <option value="income">Income Only</option>
                      <option value="expense">Expense Only</option>
                      <option value="today">Today</option>
                      <option value="month">This Month</option>
                    </select>
                  </div>
                </div>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>User</th>
                        <th>Type</th>
                        <th>Amount</th>
                        <th>Category</th>
                        <th>Note</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleEntries.map((entry) => (
                        <tr key={entry.id}>
                          <td data-label="Date">{formatDate(entry.occurred_on)}</td>
                          <td data-label="User"><div className="admin-cell-primary">{entry.owner_name || entry.owner_email || "—"}</div><div className="admin-cell-sub">{entry.owner_email || ""}</div></td>
                          <td data-label="Type"><span className={entry.entry_type === "income" ? "admin-pill admin-pill-income" : "admin-pill admin-pill-expense"}>{entry.entry_type}</span></td>
                          <td data-label="Amount" className={entry.entry_type === "income" ? "admin-positive" : "admin-negative"}>{entry.entry_type === "income" ? "+" : "-"}{formatAmount(Number(entry.amount))}</td>
                          <td data-label="Category">{entry.category || "—"}</td>
                          <td data-label="Note">{entry.note || entry.description || "—"}</td>
                          <td data-label="Actions">
                            <div className="admin-row-actions">
                              <button type="button" className="admin-icon-button" aria-label={`Edit entry ${entry.description}`} onClick={() => { setEditingEntry(entry); setEntryDraft({ description: entry.description, amount: String(entry.amount), entryType: entry.entry_type, occurredOn: entry.occurred_on, category: entry.category ?? "", note: entry.note ?? "" }); }}><Pencil size={16} /></button>
                              <button type="button" className="admin-icon-button danger" aria-label={`Delete entry ${entry.description}`} onClick={() => setConfirmState({ kind: "delete-entry", entry })}><Trash2 size={16} /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {visibleEntries.length === 0 && <tr><td colSpan={7} className="admin-empty">No entries found.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}
      </section>
      {selectedUserId && (
        <div className="admin-drawer-backdrop" role="dialog" aria-modal="true" aria-label="User details" onClick={(event) => event.target === event.currentTarget && closeUserDetail()}>
          <aside className="admin-drawer">
            <div className="admin-drawer-header">
              <div>
                <button type="button" className="admin-link-muted admin-back-button" onClick={closeUserDetail}>← Back to Users</button>
                <p className="admin-eyebrow">User detail</p>
                <h2>{selectedUser?.full_name || selectedUser?.email || "User"}</h2>
                <p className="admin-subtitle">{selectedUser?.email || "—"}</p>
              </div>
              <button type="button" className="admin-icon-button" onClick={closeUserDetail} aria-label="Close user details"><X size={18} /></button>
            </div>

            <div className="admin-drawer-meta">
              <div><span className="admin-meta-label">Role</span><span className={selectedUser?.role === "admin" ? "admin-pill admin-pill-admin" : "admin-pill"}>{selectedUser?.role || "—"}</span></div>
              <div><span className="admin-meta-label">Workspace</span><strong>{selectedUser?.workspace_mode || "—"}</strong></div>
              <div><span className="admin-meta-label">Join date</span><strong>{formatDate(selectedUser?.created_at)}</strong></div>
              <div><span className="admin-meta-label">User ID</span><strong className="admin-mono">{selectedUser?.user_id || selectedUserId}</strong></div>
            </div>

            <div className="admin-stat-grid admin-stat-grid-4 admin-user-detail-stats">
              <article className="admin-stat-card"><div><p>Total Entries</p><strong>{userDetailSummary.total}</strong></div></article>
              <article className="admin-stat-card"><div><p>Total Income</p><strong className="admin-positive">{formatAmount(userDetailSummary.income)}</strong></div></article>
              <article className="admin-stat-card"><div><p>Total Expense</p><strong className="admin-negative">{formatAmount(userDetailSummary.expense)}</strong></div></article>
              <article className="admin-stat-card"><div><p>Net Balance</p><strong className={(userDetailSummary.income - userDetailSummary.expense) >= 0 ? "admin-positive" : "admin-negative"}>{formatAmount(userDetailSummary.income - userDetailSummary.expense)}</strong></div></article>
            </div>

            <div className="admin-user-detail-toolbar">
              <div className="admin-filter-chips" aria-label="Entry filters">
                {(["all", "income", "expense", "personal", "business"] as const).map((filter) => (
                  <button key={filter} type="button" className={userDetailFilter === filter ? "admin-mobile-tab active" : "admin-mobile-tab"} onClick={() => { setUserDetailFilter(filter); setUserDetailVisibleCount(20); }}>
                    {filter === "all" ? "All" : filter === "income" ? "Income" : filter === "expense" ? "Expense" : filter === "personal" ? "Personal" : "Business"}
                  </button>
                ))}
              </div>
              <p className="admin-muted">Showing {visibleUserDetailEntries.length} of {filteredUserDetailEntries.length} entries</p>
            </div>

            {userDetailError && <div className="admin-banner admin-banner-error" role="alert"><ShieldAlert size={18} /><span>{userDetailError}</span></div>}

            {userDetailLoading ? (
              <div className="admin-loading"><LoaderCircle size={22} className="admin-spin" /><span>Loading user entries...</span></div>
            ) : (
              <>
                <div className="admin-table-wrap admin-drawer-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Amount</th>
                        <th>Category</th>
                        <th>Note</th>
                        <th>Scope</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleUserDetailEntries.map((entry) => (
                        <tr key={entry.id}>
                          <td data-label="Date">{formatDate(entry.occurred_on)}</td>
                          <td data-label="Type"><span className={entry.entry_type === "income" ? "admin-pill admin-pill-income" : "admin-pill admin-pill-expense"}>{entry.entry_type}</span></td>
                          <td data-label="Amount" className={entry.entry_type === "income" ? "admin-positive" : "admin-negative"}>{entry.entry_type === "income" ? "+" : "-"}{formatAmount(Number(entry.amount))}</td>
                          <td data-label="Category">{entry.category || "—"}</td>
                          <td data-label="Note"><div className="admin-cell-primary">{entry.note || entry.description || "—"}</div>{entry.note && entry.description && entry.note !== entry.description ? <div className="admin-cell-sub">{entry.description}</div> : null}</td>
                          <td data-label="Scope">
                            <span className={entry.business_id ? "admin-pill admin-pill-admin" : "admin-pill"}>{entry.business_id ? "Business" : "Personal"}</span>
                            {entry.business_id ? <div className="admin-cell-sub">{entry.business_name || entry.business_id}</div> : null}
                          </td>
                          <td data-label="Actions">
                            <div className="admin-row-actions">
                              <button type="button" className="admin-icon-button" aria-label={`Edit entry ${entry.description}`} onClick={() => { setEditingEntry(entry); setEntryDraft({ description: entry.description, amount: String(entry.amount), entryType: entry.entry_type, occurredOn: entry.occurred_on, category: entry.category ?? "", note: entry.note ?? "" }); }}><Pencil size={16} /></button>
                              <button type="button" className="admin-icon-button danger" aria-label={`Delete entry ${entry.description}`} onClick={() => setConfirmState({ kind: "delete-entry", entry })}><Trash2 size={16} /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {visibleUserDetailEntries.length === 0 && <tr><td colSpan={7} className="admin-empty">No entries found for this filter.</td></tr>}
                    </tbody>
                  </table>
                </div>
                {filteredUserDetailEntries.length > userDetailVisibleCount && (
                  <div className="admin-drawer-footer">
                    <button type="button" className="admin-button secondary" onClick={() => setUserDetailVisibleCount((count) => count + 20)}>Load more</button>
                  </div>
                )}
              </>
            )}
          </aside>
        </div>
      )}
      {editingUser && (
        <Modal title="Edit user" onClose={() => setEditingUser(null)}>
          <form className="admin-form" onSubmit={(event) => void saveUser(event)}>
            <label className="admin-field"><span>Name</span><input value={userDraft.fullName} onChange={(e) => setUserDraft({ ...userDraft, fullName: e.target.value })} maxLength={120} required /></label>
            <label className="admin-field"><span>Role</span>
              <select value={userDraft.role} onChange={(e) => setUserDraft({ ...userDraft, role: e.target.value as "user" | "admin" })} disabled={editingUser.user_id === adminUserId}>
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <label className="admin-field"><span>Workspace mode</span>
              <select value={userDraft.workspaceMode} onChange={(e) => setUserDraft({ ...userDraft, workspaceMode: e.target.value as WorkspaceMode | "" })}>
                <option value="">Not set</option>
                <option value="personal">Personal</option>
                <option value="business">Business</option>
                <option value="both">Both</option>
              </select>
            </label>
            <label className="admin-field"><span>Language</span>
              <select value={userDraft.language} onChange={(e) => setUserDraft({ ...userDraft, language: e.target.value as AppLanguage })}>
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="mr">Marathi</option>
                <option value="hinglish">Hinglish</option>
              </select>
            </label>
            {editingUser.user_id === adminUserId && <p className="admin-help">You cannot remove your own admin role.</p>}
            <div className="admin-modal-actions">
              <button type="button" className="admin-button secondary" onClick={() => setEditingUser(null)}>Cancel</button>
              <button type="submit" className="admin-button primary" disabled={busyKey === `user:${editingUser.user_id}`}>{busyKey === `user:${editingUser.user_id}` ? "Saving..." : "Save changes"}</button>
            </div>
          </form>
        </Modal>
      )}

      {editingBusiness && (
        <Modal title="Edit business" onClose={() => setEditingBusiness(null)}>
          <form className="admin-form" onSubmit={(event) => void saveBusiness(event)}>
            <label className="admin-field"><span>Business name</span><input value={businessNameDraft} onChange={(e) => setBusinessNameDraft(e.target.value)} maxLength={120} required /></label>
            <div className="admin-modal-actions">
              <button type="button" className="admin-button secondary" onClick={() => setEditingBusiness(null)}>Cancel</button>
              <button type="submit" className="admin-button primary" disabled={busyKey === `business:${editingBusiness.id}`}>{busyKey === `business:${editingBusiness.id}` ? "Saving..." : "Save changes"}</button>
            </div>
          </form>
        </Modal>
      )}

      {editingCustomer && (
        <Modal title="Edit customer" onClose={() => setEditingCustomer(null)}>
          <form className="admin-form" onSubmit={(event) => void saveCustomer(event)}>
            <label className="admin-field"><span>Name</span><input value={customerDraft.name} onChange={(e) => setCustomerDraft({ ...customerDraft, name: e.target.value })} maxLength={120} required /></label>
            <label className="admin-field"><span>Phone</span><input value={customerDraft.phone} onChange={(e) => setCustomerDraft({ ...customerDraft, phone: e.target.value })} maxLength={30} /></label>
            <label className="admin-field"><span>Email</span><input type="email" value={customerDraft.email} onChange={(e) => setCustomerDraft({ ...customerDraft, email: e.target.value })} maxLength={180} /></label>
            <label className="admin-field"><span>Notes</span><textarea value={customerDraft.notes} onChange={(e) => setCustomerDraft({ ...customerDraft, notes: e.target.value })} maxLength={500} rows={3} /></label>
            <div className="admin-modal-actions">
              <button type="button" className="admin-button secondary" onClick={() => setEditingCustomer(null)}>Cancel</button>
              <button type="submit" className="admin-button primary" disabled={busyKey === `customer:${editingCustomer.id}`}>{busyKey === `customer:${editingCustomer.id}` ? "Saving..." : "Save changes"}</button>
            </div>
          </form>
        </Modal>
      )}

      {editingEntry && (
        <Modal title="Edit entry" onClose={() => setEditingEntry(null)}>
          <form className="admin-form" onSubmit={(event) => void saveEntry(event)}>
            <div className="admin-form-grid">
              <label className="admin-field"><span>Amount</span><input type="number" min="0.01" step="0.01" value={entryDraft.amount} onChange={(e) => setEntryDraft({ ...entryDraft, amount: e.target.value })} required /></label>
              <label className="admin-field"><span>Type</span>
                <select value={entryDraft.entryType} onChange={(e) => setEntryDraft({ ...entryDraft, entryType: e.target.value as FinancialEntryType })}>
                  <option value="income">Income</option>
                  <option value="expense">Expense</option>
                </select>
              </label>
            </div>
            <label className="admin-field"><span>Category</span><input value={entryDraft.category} onChange={(e) => setEntryDraft({ ...entryDraft, category: e.target.value })} maxLength={80} placeholder="Optional" /></label>
            <label className="admin-field"><span>Note / description</span><input value={entryDraft.description} onChange={(e) => setEntryDraft({ ...entryDraft, description: e.target.value })} maxLength={160} required /></label>
            <label className="admin-field"><span>Extra note</span><textarea value={entryDraft.note} onChange={(e) => setEntryDraft({ ...entryDraft, note: e.target.value })} maxLength={500} rows={3} placeholder="Optional internal note" /></label>
            <label className="admin-field"><span>Date</span><input type="date" value={entryDraft.occurredOn} onChange={(e) => setEntryDraft({ ...entryDraft, occurredOn: e.target.value })} required /></label>
            <div className="admin-modal-actions">
              <button type="button" className="admin-button secondary" onClick={() => setEditingEntry(null)}>Cancel</button>
              <button type="submit" className="admin-button primary" disabled={busyKey === `entry:${editingEntry.id}`}>{busyKey === `entry:${editingEntry.id}` ? "Saving..." : "Save changes"}</button>
            </div>
          </form>
        </Modal>
      )}

      {editingInvoice && (
        <Modal title="Edit invoice" onClose={() => setEditingInvoice(null)}>
          <form className="admin-form" onSubmit={(event) => void saveInvoice(event)}>
            <div className="admin-form-grid">
              <label className="admin-field"><span>Invoice number</span><input value={invoiceDraft.invoiceNumber} onChange={(e) => setInvoiceDraft({ ...invoiceDraft, invoiceNumber: e.target.value })} maxLength={80} required /></label>
              <label className="admin-field"><span>Status</span>
                <select value={invoiceDraft.status} onChange={(e) => setInvoiceDraft({ ...invoiceDraft, status: e.target.value })}>
                  <option value="draft">Draft</option>
                  <option value="sent">Sent</option>
                  <option value="paid">Paid</option>
                  <option value="overdue">Overdue</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </label>
            </div>
            <label className="admin-field"><span>Title</span><input value={invoiceDraft.title} onChange={(e) => setInvoiceDraft({ ...invoiceDraft, title: e.target.value })} maxLength={160} required /></label>
            <div className="admin-form-grid">
              <label className="admin-field"><span>Issue date</span><input type="date" value={invoiceDraft.issueDate} onChange={(e) => setInvoiceDraft({ ...invoiceDraft, issueDate: e.target.value })} required /></label>
              <label className="admin-field"><span>Due date</span><input type="date" value={invoiceDraft.dueDate} onChange={(e) => setInvoiceDraft({ ...invoiceDraft, dueDate: e.target.value })} /></label>
            </div>
            <label className="admin-field"><span>Notes</span><textarea value={invoiceDraft.notes} onChange={(e) => setInvoiceDraft({ ...invoiceDraft, notes: e.target.value })} maxLength={1000} rows={3} /></label>
            <div className="admin-impact-box">
              <p><strong>Subtotal:</strong> {formatAmount(Number(editingInvoice.subtotal))}</p>
              <p><strong>Total:</strong> {formatAmount(Number(editingInvoice.total))}</p>
              <p className="admin-help">Totals are read-only here to avoid breaking invoice line-item math.</p>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-button secondary" onClick={() => setEditingInvoice(null)}>Cancel</button>
              <button type="submit" className="admin-button primary" disabled={busyKey === `invoice:${editingInvoice.id}`}>{busyKey === `invoice:${editingInvoice.id}` ? "Saving..." : "Save changes"}</button>
            </div>
          </form>
        </Modal>
      )}
      {confirmState?.kind === "delete-user" && (
        <Modal title="Delete user" onClose={() => setConfirmState(null)}>
          <div className="admin-confirm">
            <p className="admin-confirm-lead">This permanently deletes <strong>{confirmState.user.email || confirmState.user.full_name || "this user"}</strong> and their owned data. This cannot be undone.</p>
            <div className="admin-impact-box">
              <p><strong>Entries:</strong> {confirmState.loading ? "Loading..." : confirmState.impact?.entries ?? 0}</p>
              <p><strong>Businesses owned:</strong> {confirmState.loading ? "Loading..." : confirmState.impact?.businesses ?? 0}</p>
              <p><strong>Customers:</strong> {confirmState.loading ? "Loading..." : confirmState.impact?.customers ?? 0}</p>
            </div>
            <label className="admin-field"><span>Type the user email to confirm</span><input value={confirmState.typed} onChange={(e) => setConfirmState({ ...confirmState, typed: e.target.value })} placeholder={confirmState.user.email ?? ""} /></label>
            <div className="admin-modal-actions">
              <button type="button" className="admin-button secondary" onClick={() => setConfirmState(null)}>Cancel</button>
              <button type="button" className="admin-button danger" disabled={busyKey === `delete-user:${confirmState.user.user_id}` || confirmState.typed.trim().toLowerCase() !== (confirmState.user.email ?? "").trim().toLowerCase()} onClick={() => void confirmDeleteUser()}>
                {busyKey === `delete-user:${confirmState.user.user_id}` ? "Deleting..." : "Delete user"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {confirmState?.kind === "delete-business" && (
        <Modal title="Delete business" onClose={() => setConfirmState(null)}>
          <div className="admin-confirm">
            <p className="admin-confirm-lead">This permanently deletes <strong>{confirmState.business.name}</strong>. This cannot be undone.</p>
            <div className="admin-impact-box">
              <p><strong>Customers:</strong> {confirmState.loading ? "Loading..." : confirmState.impact?.customers ?? 0}</p>
              <p><strong>Invoices:</strong> {confirmState.loading ? "Loading..." : confirmState.impact?.invoices ?? 0}</p>
            </div>
            <label className="admin-field"><span>Type the business name to confirm</span><input value={confirmState.typed} onChange={(e) => setConfirmState({ ...confirmState, typed: e.target.value })} placeholder={confirmState.business.name} /></label>
            <div className="admin-modal-actions">
              <button type="button" className="admin-button secondary" onClick={() => setConfirmState(null)}>Cancel</button>
              <button type="button" className="admin-button danger" disabled={busyKey === `delete-business:${confirmState.business.id}` || confirmState.typed.trim() !== confirmState.business.name.trim()} onClick={() => void confirmDeleteBusiness()}>
                {busyKey === `delete-business:${confirmState.business.id}` ? "Deleting..." : "Delete business"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {confirmState?.kind === "delete-customer" && (
        <Modal title="Delete customer" onClose={() => setConfirmState(null)}>
          <div className="admin-confirm">
            <p className="admin-confirm-lead">Delete this customer record?</p>
            <div className="admin-impact-box">
              <p><strong>Name:</strong> {confirmState.customer.name}</p>
              <p><strong>Phone:</strong> {confirmState.customer.phone || "—"}</p>
              <p><strong>Business:</strong> {confirmState.customer.business_name || "—"}</p>
              <p><strong>Owner:</strong> {confirmState.customer.owner_email || "—"}</p>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-button secondary" onClick={() => setConfirmState(null)}>Cancel</button>
              <button type="button" className="admin-button danger" disabled={busyKey === `delete-customer:${confirmState.customer.id}`} onClick={() => void confirmDeleteCustomer()}>
                {busyKey === `delete-customer:${confirmState.customer.id}` ? "Deleting..." : "Delete customer"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {confirmState?.kind === "delete-entry" && (
        <Modal title="Delete entry" onClose={() => setConfirmState(null)}>
          <div className="admin-confirm">
            <p className="admin-confirm-lead">Review the entry details before deleting. This cannot be undone.</p>
            <div className="admin-impact-box">
              <p><strong>Date:</strong> {formatDate(confirmState.entry.occurred_on)}</p>
              <p><strong>User:</strong> {confirmState.entry.owner_name || confirmState.entry.owner_email || "—"}</p>
              <p><strong>Type:</strong> {confirmState.entry.entry_type}</p>
              <p><strong>Amount:</strong> {formatAmount(Number(confirmState.entry.amount))}</p>
              <p><strong>Category:</strong> {confirmState.entry.category || "—"}</p>
              <p><strong>Description:</strong> {confirmState.entry.description}</p>
              <p><strong>Note:</strong> {confirmState.entry.note || "—"}</p>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-button secondary" onClick={() => setConfirmState(null)}>Cancel</button>
              <button type="button" className="admin-button danger" disabled={busyKey === `delete-entry:${confirmState.entry.id}`} onClick={() => void confirmDeleteEntry()}>
                {busyKey === `delete-entry:${confirmState.entry.id}` ? "Deleting..." : "Delete entry"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {confirmState?.kind === "delete-invoice" && (
        <Modal title="Delete invoice" onClose={() => setConfirmState(null)}>
          <div className="admin-confirm">
            <p className="admin-confirm-lead">Review the invoice details before deleting. This cannot be undone.</p>
            <div className="admin-impact-box">
              <p><strong>Invoice #:</strong> {confirmState.invoice.invoice_number}</p>
              <p><strong>Title:</strong> {confirmState.invoice.title || "—"}</p>
              <p><strong>Business:</strong> {confirmState.invoice.business_name || "—"}</p>
              <p><strong>Owner:</strong> {confirmState.invoice.owner_email || "—"}</p>
              <p><strong>Customer:</strong> {confirmState.invoice.customer_name || "—"}</p>
              <p><strong>Status:</strong> {confirmState.invoice.status || "—"}</p>
              <p><strong>Issue date:</strong> {formatDate(confirmState.invoice.issue_date)}</p>
              <p><strong>Due date:</strong> {formatDate(confirmState.invoice.due_date)}</p>
              <p><strong>Subtotal:</strong> {formatAmount(Number(confirmState.invoice.subtotal))}</p>
              <p><strong>Total:</strong> {formatAmount(Number(confirmState.invoice.total))}</p>
              <p><strong>Notes:</strong> {confirmState.invoice.notes || "—"}</p>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-button secondary" onClick={() => setConfirmState(null)}>Cancel</button>
              <button type="button" className="admin-button danger" disabled={busyKey === `delete-invoice:${confirmState.invoice.id}`} onClick={() => void confirmDeleteInvoice()}>
                {busyKey === `delete-invoice:${confirmState.invoice.id}` ? "Deleting..." : "Delete invoice"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </main>
  );
}
