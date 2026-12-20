"use client";

import { Fragment, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  Check,
  LayoutDashboard,
  Menu,
  Pencil,
  ReceiptText,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { logSupabaseError } from "@/lib/supabase/log-error";
import type {
  AdminUser,
  AppLanguage,
  AppSettings,
  Business,
  BusinessMember,
  FinancialEntry,
  Invoice,
  InvoiceStatus,
  WorkspaceMode,
} from "@/lib/supabase/database.types";

type AdminTab = "overview" | "users" | "entries" | "businesses" | "invoices" | "settings";
type PageResult<T> = { data: T[] | null; error: { message: string } | null };

interface AdminPanelProps {
  adminUserId: string;
  adminEmail: string;
}

interface UserDraft {
  fullName: string;
  workspaceMode: WorkspaceMode | "";
  language: AppLanguage;
}

interface EntryDraft {
  description: string;
  amount: string;
  entryType: "income" | "expense";
  occurredOn: string;
}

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
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(amount);
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function invoiceStatusLabel(status: InvoiceStatus): string {
  if (status === "sent") return "Pending";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export default function AdminPanel({ adminUserId, adminEmail }: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [entries, setEntries] = useState<FinancialEntry[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [members, setMembers] = useState<BusinessMember[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [userSearch, setUserSearch] = useState("");
  const [entryFilter, setEntryFilter] = useState<"all" | "income" | "expense">("all");
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userDraft, setUserDraft] = useState<UserDraft>({ fullName: "", workspaceMode: "", language: "en" });
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [entryDraft, setEntryDraft] = useState<EntryDraft>({ description: "", amount: "", entryType: "expense", occurredOn: "" });
  const [editingBusinessId, setEditingBusinessId] = useState<string | null>(null);
  const [businessDraft, setBusinessDraft] = useState("");
  const [appName, setAppName] = useState("Daily Service Hisab");
  const [supportWhatsApp, setSupportWhatsApp] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function loadData() {
      setLoading(true);
      setErrorMessage("");
      try {
        const [loadedUsers, loadedEntries, loadedBusinesses, loadedMembers, loadedInvoices, loadedCustomers, settingsResult] = await Promise.all([
          fetchAll<AdminUser>(async (offset, pageSize) => {
            const { data, error } = await supabase.rpc("admin_list_users", { p_limit: pageSize, p_offset: offset });
            return { data, error };
          }),
          fetchAll<FinancialEntry>(async (offset, pageSize) => {
            const { data, error } = await supabase.from("financial_entries").select("*").order("occurred_on", { ascending: false }).range(offset, offset + pageSize - 1);
            return { data, error };
          }),
          fetchAll<Business>(async (offset, pageSize) => {
            const { data, error } = await supabase.from("businesses").select("*").order("created_at", { ascending: false }).range(offset, offset + pageSize - 1);
            return { data, error };
          }),
          fetchAll<BusinessMember>(async (offset, pageSize) => {
            const { data, error } = await supabase.from("business_members").select("*").order("id", { ascending: true }).range(offset, offset + pageSize - 1);
            return { data, error };
          }),
          fetchAll<Invoice>(async (offset, pageSize) => {
            const { data, error } = await supabase.from("invoices").select("*").order("issue_date", { ascending: false }).range(offset, offset + pageSize - 1);
            return { data, error };
          }),
          fetchAll<{ id: string; name: string }>(async (offset, pageSize) => {
            const { data, error } = await supabase.from("customers").select("id,name").order("id", { ascending: true }).range(offset, offset + pageSize - 1);
            return { data, error };
          }),
          supabase.from("app_settings").select("*").eq("id", true).maybeSingle(),
        ]);

        if (!active) return;
        if (settingsResult.error) throw new Error(settingsResult.error.message);
        setUsers(loadedUsers);
        setEntries(loadedEntries);
        setBusinesses(loadedBusinesses);
        setMembers(loadedMembers);
        setInvoices(loadedInvoices);
        setCustomers(loadedCustomers);
        setSettings(settingsResult.data);
        if (settingsResult.data) {
          setAppName(settingsResult.data.app_name);
          setSupportWhatsApp(settingsResult.data.support_whatsapp);
        }
      } catch (error) {
        logSupabaseError("admin.loadData", error);
        if (active) {
          const message = error instanceof Error ? error.message : "Unknown error";
          setErrorMessage(`Could not load admin data: ${message}`);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadData();
    return () => { active = false; };
  }, [refreshKey]);

  const userById = new Map(users.map((user) => [user.user_id, user]));
  const customerById = new Map(customers.map((customer) => [customer.id, customer]));
  const memberCountByBusiness = new Map<string, number>();
  members.forEach((member) => memberCountByBusiness.set(member.business_id, (memberCountByBusiness.get(member.business_id) ?? 0) + 1));
  const todayEntries = entries.filter((entry) => entry.occurred_on === localDate());
  const todayIncome = todayEntries.filter((entry) => entry.entry_type === "income").reduce((total, entry) => total + Number(entry.amount), 0);
  const todayExpense = todayEntries.filter((entry) => entry.entry_type === "expense").reduce((total, entry) => total + Number(entry.amount), 0);
  const visibleUsers = users.filter((user) => {
    const query = userSearch.trim().toLowerCase();
    return !query || [user.full_name, user.email, user.workspace_mode, user.language].some((value) => value?.toLowerCase().includes(query));
  });
  const visibleEntries = entries.filter((entry) => entryFilter === "all" || entry.entry_type === entryFilter);

  function showSaved() {
    setErrorMessage("");
    setNotice("Saved");
  }

  function showFailure(operation: string, error: unknown) {
    logSupabaseError(operation, error);
    setNotice("");
    const message = error && typeof error === "object" && "message" in error && typeof (error as { message?: unknown }).message === "string"
      ? (error as { message: string }).message
      : error instanceof Error ? error.message : "Unknown error";
    setErrorMessage(`Could not save this change: ${message}`);
  }

  function beginEditUser(user: AdminUser) {
    setEditingUserId(user.user_id);
    setUserDraft({ fullName: user.full_name ?? "", workspaceMode: user.workspace_mode ?? "", language: user.language });
  }

  async function saveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingUserId) return;
    setBusyId(editingUserId);
    const supabase = createClient();
    const { error } = await supabase.rpc("admin_update_user", {
      p_user_id: editingUserId,
      p_full_name: userDraft.fullName,
      p_workspace_mode: userDraft.workspaceMode || null,
      p_language: userDraft.language,
    });
    setBusyId(null);
    if (error) return showFailure("admin.updateUser", error);
    setEditingUserId(null);
    showSaved();
    setRefreshKey((key) => key + 1);
  }

  async function deleteUser(userId: string) {
    const user = users.find((item) => item.user_id === userId);
    const accountLabel = user?.email || user?.full_name || userId;
    if (!window.confirm(`Pakka delete karna hai? This permanently deletes ${accountLabel}.`)) return;
    setBusyId(userId);
    const { error } = await createClient().rpc("admin_delete_user", { p_user_id: userId });
    setBusyId(null);
    if (error) return showFailure("admin.deleteUser", error);
    showSaved();
    setRefreshKey((key) => key + 1);
  }

  function beginEditEntry(entry: FinancialEntry) {
    setEditingEntryId(entry.id);
    setEntryDraft({ description: entry.description, amount: String(entry.amount), entryType: entry.entry_type, occurredOn: entry.occurred_on });
  }

  async function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingEntryId) return;
    const amount = Number(entryDraft.amount);
    if (!entryDraft.description.trim() || !Number.isFinite(amount) || amount <= 0 || !entryDraft.occurredOn) {
      setErrorMessage("Enter a description, positive amount, and valid date.");
      return;
    }
    setBusyId(editingEntryId);
    const { error } = await createClient().from("financial_entries").update({
      description: entryDraft.description.trim(),
      amount,
      entry_type: entryDraft.entryType,
      occurred_on: entryDraft.occurredOn,
    }).eq("id", editingEntryId);
    setBusyId(null);
    if (error) return showFailure("admin.updateEntry", error);
    setEditingEntryId(null);
    showSaved();
    setRefreshKey((key) => key + 1);
  }

  async function deleteEntry(entryId: string) {
    if (!window.confirm("Pakka delete karna hai?")) return;
    setBusyId(entryId);
    const { error } = await createClient().from("financial_entries").delete().eq("id", entryId);
    setBusyId(null);
    if (error) return showFailure("admin.deleteEntry", error);
    showSaved();
    setRefreshKey((key) => key + 1);
  }

  async function saveBusiness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingBusinessId || !businessDraft.trim()) return;
    setBusyId(editingBusinessId);
    const { error } = await createClient().from("businesses").update({ name: businessDraft.trim() }).eq("id", editingBusinessId);
    setBusyId(null);
    if (error) return showFailure("admin.updateBusiness", error);
    setEditingBusinessId(null);
    showSaved();
    setRefreshKey((key) => key + 1);
  }

  async function deleteBusiness(businessId: string) {
    if (!window.confirm("Pakka delete karna hai?")) return;
    setBusyId(businessId);
    const { error } = await createClient().from("businesses").delete().eq("id", businessId);
    setBusyId(null);
    if (error) return showFailure("admin.deleteBusiness", error);
    showSaved();
    setRefreshKey((key) => key + 1);
  }

  async function updateInvoiceStatus(invoiceId: string, status: InvoiceStatus) {
    setBusyId(invoiceId);
    const { error } = await createClient().from("invoices").update({ status }).eq("id", invoiceId);
    setBusyId(null);
    if (error) return showFailure("admin.updateInvoiceStatus", error);
    showSaved();
    setRefreshKey((key) => key + 1);
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!appName.trim()) {
      setErrorMessage("App name is required.");
      return;
    }
    setBusyId("settings");
    const { error } = await createClient().from("app_settings").upsert({
      id: true,
      app_name: appName.trim(),
      support_whatsapp: supportWhatsApp.trim(),
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
    setBusyId(null);
    if (error) return showFailure("admin.saveSettings", error);
    showSaved();
    setRefreshKey((key) => key + 1);
  }

  const tabs: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "users", label: "Users", icon: Users },
    { id: "entries", label: "Entries", icon: Activity },
    { id: "businesses", label: "Businesses", icon: Building2 },
    { id: "invoices", label: "Invoices", icon: ReceiptText },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  function selectTab(tab: AdminTab) {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    setNotice("");
    setErrorMessage("");
  }

  const heading = tabs.find((tab) => tab.id === activeTab)?.label ?? "Overview";

  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="admin-brand" href="/" aria-label="Daily Service Hisab home">
          <span className="admin-brand-mark"><ShieldCheck size={21} /></span>
          <span><strong>Daily Service</strong><small>ADMIN CONSOLE</small></span>
        </Link>
        <nav className="admin-sidebar-nav" aria-label="Admin sections">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button type="button" className={activeTab === id ? "admin-nav-item active" : "admin-nav-item"} key={id} onClick={() => selectTab(id)}>
              <Icon size={19} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <Link className="admin-return-link" href="/">Return to app</Link>
      </aside>

      <section className="admin-main">
        <header className="admin-topbar">
          <button type="button" className="admin-mobile-menu" aria-label={mobileMenuOpen ? "Close menu" : "Open menu"} aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen((open) => !open)}>
            {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
          <span className="admin-mobile-brand">Daily Service <b>Admin</b></span>
          <span className="admin-session"><span className="admin-session-dot" />{adminEmail}</span>
          {mobileMenuOpen && (
            <nav className="admin-mobile-nav" aria-label="Admin sections">
              {tabs.map(({ id, label, icon: Icon }) => (
                <button type="button" className={activeTab === id ? "admin-nav-item active" : "admin-nav-item"} key={id} onClick={() => selectTab(id)}>
                  <Icon size={19} /><span>{label}</span>
                </button>
              ))}
              <Link className="admin-return-link" href="/">Return to app</Link>
            </nav>
          )}
        </header>

        <div className="admin-content">
          <div className="admin-page-heading">
            <div><h1>{heading}</h1></div>
            <button type="button" className="admin-refresh-button" title="Refresh data" aria-label="Refresh data" onClick={() => setRefreshKey((key) => key + 1)} disabled={loading}>
              <RefreshCw size={17} />
            </button>
          </div>
          {notice && <p className="admin-notice" role="status"><Check size={16} />{notice}</p>}
          {errorMessage && <p className="admin-error" role="alert">{errorMessage}</p>}
          {loading ? <p className="admin-loading">Loading admin data...</p> : (
            <>
              {activeTab === "overview" && (
                <section className="admin-overview" aria-label="Overview metrics">
                  <article className="admin-stat"><span>Users</span><strong>{users.length.toLocaleString("en-IN")}</strong><small>Registered accounts</small><Users size={20} /></article>
                  <article className="admin-stat"><span>Businesses</span><strong>{businesses.length.toLocaleString("en-IN")}</strong><small>Active workspaces</small><Building2 size={20} /></article>
                  <article className="admin-stat"><span>Entries</span><strong>{entries.length.toLocaleString("en-IN")}</strong><small>All financial records</small><Activity size={20} /></article>
                  <article className="admin-stat admin-stat-income"><span>Today&apos;s income</span><strong>{formatAmount(todayIncome)}</strong><small><ArrowUpRight size={14} />Income recorded today</small></article>
                  <article className="admin-stat admin-stat-expense"><span>Today&apos;s expense</span><strong>{formatAmount(todayExpense)}</strong><small><ArrowDownRight size={14} />Expense recorded today</small></article>
                  <div className="admin-overview-note"><span className="admin-live-indicator" />Live totals from RLS-protected records <span>Updated {new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</span></div>
                </section>
              )}

              {activeTab === "users" && (
                <section className="admin-section">
                  <div className="admin-section-toolbar"><div><h2>Registered users</h2><p>{users.length.toLocaleString("en-IN")} accounts</p></div><label className="admin-search"><Search size={17} /><input type="search" aria-label="Search users" placeholder="Search name or email" value={userSearch} onChange={(event) => setUserSearch(event.target.value)} /></label></div>
                  <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Name</th><th>Email</th><th>Workspace</th><th>Language</th><th>Joined</th><th>Actions</th></tr></thead><tbody>
                    {visibleUsers.map((user) => <Fragment key={user.user_id}>
                      <tr>
                        <td data-label="Name">{user.full_name || "Unnamed"}{user.role === "admin" && <span className="admin-role-label">Admin</span>}</td>
                        <td data-label="Email" className="admin-email-cell">{user.email ?? "No email"}</td>
                        <td data-label="Workspace">{user.workspace_mode ?? "Not set"}</td>
                        <td data-label="Language">{user.language}</td>
                        <td data-label="Joined">{formatDate(user.created_at)}</td>
                        <td data-label="Actions"><div className="admin-row-actions"><button type="button" className="admin-icon-action" aria-label={`Edit ${user.full_name || user.email || "user"}`} onClick={() => beginEditUser(user)}><Pencil size={16} /></button><button type="button" className="admin-icon-action danger" aria-label={`Delete ${user.full_name || user.email || "user"}`} disabled={user.user_id === adminUserId || busyId === user.user_id} onClick={() => void deleteUser(user.user_id)}><Trash2 size={16} /></button></div></td>
                      </tr>
                      {editingUserId === user.user_id && <tr className="admin-edit-row"><td colSpan={6}><form className="admin-inline-form" onSubmit={(event) => void saveUser(event)}>
                        <label>Name<input value={userDraft.fullName} onChange={(event) => setUserDraft({ ...userDraft, fullName: event.target.value })} maxLength={120} required /></label>
                        <label>Workspace<select value={userDraft.workspaceMode} onChange={(event) => setUserDraft({ ...userDraft, workspaceMode: event.target.value as WorkspaceMode | "" })}><option value="">Not set</option><option value="personal">Personal</option><option value="business">Business</option><option value="both">Both</option></select></label>
                        <label>Language<select value={userDraft.language} onChange={(event) => setUserDraft({ ...userDraft, language: event.target.value as AppLanguage })}><option value="en">English</option><option value="hi">Hindi</option><option value="mr">Marathi</option><option value="hinglish">Hinglish</option></select></label>
                        <div className="admin-edit-actions"><button type="button" className="admin-secondary-button" onClick={() => setEditingUserId(null)}>Cancel</button><button type="submit" className="admin-primary-button" disabled={busyId === user.user_id}>Save</button></div>
                      </form></td></tr>}
                    </Fragment>)}
                    {visibleUsers.length === 0 && <tr><td className="admin-empty-cell" colSpan={6}>No users match that search.</td></tr>}
                  </tbody></table></div>
                </section>
              )}

              {activeTab === "entries" && (
                <section className="admin-section">
                  <div className="admin-section-toolbar"><div><h2>Financial entries</h2><p>{visibleEntries.length.toLocaleString("en-IN")} records</p></div><label className="admin-filter">Type<select value={entryFilter} onChange={(event) => setEntryFilter(event.target.value as typeof entryFilter)}><option value="all">All entries</option><option value="income">Income</option><option value="expense">Expense</option></select></label></div>
                  <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>User</th><th>Description</th><th>Amount</th><th>Type</th><th>Date</th><th>Actions</th></tr></thead><tbody>
                    {visibleEntries.map((entry) => <Fragment key={entry.id}>
                      <tr>
                        <td data-label="User">{userById.get(entry.user_id)?.full_name || userById.get(entry.user_id)?.email || "Unknown user"}</td>
                        <td data-label="Description">{entry.description}</td>
                        <td data-label="Amount" className={entry.entry_type === "income" ? "admin-positive" : "admin-negative"}>{formatAmount(Number(entry.amount))}</td>
                        <td data-label="Type"><span className={`admin-type-badge ${entry.entry_type}`}>{entry.entry_type}</span></td>
                        <td data-label="Date">{formatDate(entry.occurred_on)}</td>
                        <td data-label="Actions"><div className="admin-row-actions"><button type="button" className="admin-icon-action" aria-label={`Edit ${entry.description}`} onClick={() => beginEditEntry(entry)}><Pencil size={16} /></button><button type="button" className="admin-icon-action danger" aria-label={`Delete ${entry.description}`} disabled={busyId === entry.id} onClick={() => void deleteEntry(entry.id)}><Trash2 size={16} /></button></div></td>
                      </tr>
                      {editingEntryId === entry.id && <tr className="admin-edit-row"><td colSpan={6}><form className="admin-inline-form" onSubmit={(event) => void saveEntry(event)}>
                        <label>Description<input value={entryDraft.description} onChange={(event) => setEntryDraft({ ...entryDraft, description: event.target.value })} maxLength={160} required /></label>
                        <label>Amount<input type="number" min="0.01" step="0.01" value={entryDraft.amount} onChange={(event) => setEntryDraft({ ...entryDraft, amount: event.target.value })} required /></label>
                        <label>Type<select value={entryDraft.entryType} onChange={(event) => setEntryDraft({ ...entryDraft, entryType: event.target.value as EntryDraft["entryType"] })}><option value="income">Income</option><option value="expense">Expense</option></select></label>
                        <label>Date<input type="date" value={entryDraft.occurredOn} onChange={(event) => setEntryDraft({ ...entryDraft, occurredOn: event.target.value })} required /></label>
                        <div className="admin-edit-actions"><button type="button" className="admin-secondary-button" onClick={() => setEditingEntryId(null)}>Cancel</button><button type="submit" className="admin-primary-button" disabled={busyId === entry.id}>Save</button></div>
                      </form></td></tr>}
                    </Fragment>)}
                    {visibleEntries.length === 0 && <tr><td className="admin-empty-cell" colSpan={6}>No financial entries found.</td></tr>}
                  </tbody></table></div>
                </section>
              )}

              {activeTab === "businesses" && (
                <section className="admin-section">
                  <div className="admin-section-toolbar"><div><h2>Business workspaces</h2><p>{businesses.length.toLocaleString("en-IN")} businesses</p></div></div>
                  <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Business</th><th>Owner</th><th>Members</th><th>Created</th><th>Actions</th></tr></thead><tbody>
                    {businesses.map((business) => <Fragment key={business.id}>
                      <tr>
                        <td data-label="Business">{business.name}</td>
                        <td data-label="Owner">{userById.get(business.owner_id)?.full_name || userById.get(business.owner_id)?.email || "Unknown user"}</td>
                        <td data-label="Members">{memberCountByBusiness.get(business.id) ?? 0}</td>
                        <td data-label="Created">{formatDate(business.created_at)}</td>
                        <td data-label="Actions"><div className="admin-row-actions"><button type="button" className="admin-icon-action" aria-label={`Edit ${business.name}`} onClick={() => { setEditingBusinessId(business.id); setBusinessDraft(business.name); }}><Pencil size={16} /></button><button type="button" className="admin-icon-action danger" aria-label={`Delete ${business.name}`} disabled={busyId === business.id} onClick={() => void deleteBusiness(business.id)}><Trash2 size={16} /></button></div></td>
                      </tr>
                      {editingBusinessId === business.id && <tr className="admin-edit-row"><td colSpan={5}><form className="admin-inline-form" onSubmit={(event) => void saveBusiness(event)}>
                        <label>Business name<input value={businessDraft} onChange={(event) => setBusinessDraft(event.target.value)} maxLength={120} required /></label>
                        <div className="admin-edit-actions"><button type="button" className="admin-secondary-button" onClick={() => setEditingBusinessId(null)}>Cancel</button><button type="submit" className="admin-primary-button" disabled={busyId === business.id}>Save</button></div>
                      </form></td></tr>}
                    </Fragment>)}
                    {businesses.length === 0 && <tr><td className="admin-empty-cell" colSpan={5}>No businesses have been created.</td></tr>}
                  </tbody></table></div>
                </section>
              )}

              {activeTab === "invoices" && (
                <section className="admin-section">
                  <div className="admin-section-toolbar"><div><h2>Invoices</h2><p>{invoices.length.toLocaleString("en-IN")} invoices</p></div></div>
                  <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Invoice</th><th>Customer</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>
                    {invoices.map((invoice) => <tr key={invoice.id}>
                      <td data-label="Invoice">{invoice.invoice_number}</td>
                      <td data-label="Customer">{invoice.customer_id ? customerById.get(invoice.customer_id)?.name ?? "Customer removed" : invoice.title}</td>
                      <td data-label="Amount">{formatAmount(Number(invoice.total))}</td>
                      <td data-label="Status"><label className="admin-status-control"><span className={`admin-status-badge ${invoice.status}`}>{invoiceStatusLabel(invoice.status)}</span><select aria-label={`Status for invoice ${invoice.invoice_number}`} value={invoice.status} disabled={busyId === invoice.id} onChange={(event) => void updateInvoiceStatus(invoice.id, event.target.value as InvoiceStatus)}><option value="draft">Draft</option><option value="sent">Pending</option><option value="paid">Paid</option><option value="overdue">Overdue</option><option value="cancelled">Cancelled</option></select></label></td>
                      <td data-label="Date">{formatDate(invoice.issue_date)}</td>
                    </tr>)}
                    {invoices.length === 0 && <tr><td className="admin-empty-cell" colSpan={5}>No invoices have been created.</td></tr>}
                  </tbody></table></div>
                </section>
              )}

              {activeTab === "settings" && (
                <section className="admin-section admin-settings-section">
                  <div className="admin-section-toolbar"><div><h2>App settings</h2><p>Changes apply to the shared app configuration.</p></div></div>
                  <form className="admin-settings-form" onSubmit={(event) => void saveSettings(event)}>
                    <label>App name<input value={appName} onChange={(event) => setAppName(event.target.value)} maxLength={80} required /></label>
                    <label>Support WhatsApp number<input type="tel" inputMode="tel" placeholder="e.g. +91 98765 43210" value={supportWhatsApp} onChange={(event) => setSupportWhatsApp(event.target.value)} maxLength={30} /></label>
                    <div className="admin-settings-footer"><span>{settings ? `Last updated ${formatDate(settings.updated_at)}` : "No settings saved yet"}</span><button type="submit" className="admin-primary-button" disabled={busyId === "settings"}>Save settings</button></div>
                  </form>
                </section>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}