"use client";

import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { logSupabaseError } from "@/lib/supabase/log-error";
import type { FinancialEntry, FinancialEntryMode, FinancialEntryType } from "@/lib/supabase/database.types";

export interface EntryCopy {
  addExpense: string;
  addIncome: string;
  income: string;
  expense: string;
  description: string;
  amount: string;
  date: string;
  type: string;
  mode: string;
  personal: string;
  business: string;
  save: string;
  cancel: string;
  edit: string;
  delete: string;
  loading: string;
  loadMore: string;
  retry: string;
  noEntries: string;
  recentEntries: string;
  loadFailed: string;
  saveFailed: string;
  deleteFailed: string;
  deleteConfirm: string;
  recentIncome: string;
  recentExpenses: string;
  totalIncome: string;
  totalExpense: string;
  balance: string;
}

type FinancialEntriesPanelProps = {
  appMode: "personal" | "business" | "both";
  businessId?: string | null;
  dashboardTab: string;
  copy: EntryCopy;
};

type EntryView = Omit<FinancialEntry, "user_id">;

const PAGE_SIZE = 50;

function localDateValue() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function amountInCents(amount: number) {
  return Math.round(amount * 100);
}

function formatAmount(amount: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount);
}

export default function FinancialEntriesPanel({ appMode, businessId = null, dashboardTab, copy }: FinancialEntriesPanelProps) {
  const [entries, setEntries] = useState<EntryView[]>([]);
  const [loadedRequestKey, setLoadedRequestKey] = useState("");
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [loadMoreError, setLoadMoreError] = useState("");
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [entryType, setEntryType] = useState<FinancialEntryType>("expense");
  const [entryMode, setEntryMode] = useState<FinancialEntryMode>(appMode === "business" ? "business" : "personal");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [occurredOn, setOccurredOn] = useState(localDateValue);
  const [reloadKey, setReloadKey] = useState(0);
  const entryTypeFilter = dashboardTab === "expenses" || dashboardTab === "bills" ? "expense"
    : dashboardTab === "sales" || dashboardTab === "invoices" ? "income"
      : null;
  const requestKey = `${appMode}:${businessId ?? "none"}:${entryTypeFilter ?? "all"}:${reloadKey}`;
  const isLoading = loadedRequestKey !== requestKey;

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        if (appMode === "business" && !businessId) {
          if (active) {
            setEntries([]);
            setHasMore(false);
            setLoadMoreError("");
            setLoadError("");
            setLoadedRequestKey(requestKey);
          }
          return;
        }
        let query = createClient()
          .from("financial_entries")
          .select("id, user_id, business_id, entry_mode, entry_type, description, amount, occurred_on, created_at")
          .order("occurred_on", { ascending: false })
          .order("id", { ascending: false })
          .range(0, PAGE_SIZE - 1);
        if (appMode !== "both") query = query.eq("entry_mode", appMode);
        if (appMode === "personal") query = query.is("business_id", null);
        else if (appMode === "business" && businessId) query = query.eq("business_id", businessId);
        else if (businessId) query = query.or(`business_id.is.null,business_id.eq.${businessId}`);
        else query = query.is("business_id", null);
        if (entryTypeFilter) query = query.eq("entry_type", entryTypeFilter);
        const { data, error } = await query;
        if (!active) return;
        if (error) {
          logSupabaseError("financial_entries.load", error);
          setEntries([]);
          setHasMore(false);
          setLoadMoreError("");
          setLoadError(copy.loadFailed);
        } else {
          const loaded = data ?? [];
          setEntries(loaded);
          setHasMore(loaded.length === PAGE_SIZE);
          setLoadMoreError("");
          setLoadError("");
        }
        setLoadedRequestKey(requestKey);
      } catch (loadError) {
        if (!active) return;
        logSupabaseError("financial_entries.load", loadError);
        setEntries([]);
        setHasMore(false);
        setLoadMoreError("");
        setLoadError(copy.loadFailed);
        setLoadedRequestKey(requestKey);
      }
    })();

    return () => {
      active = false;
    };
  }, [appMode, businessId, entryTypeFilter, requestKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const visibleEntries = entries;
  const totals = entries.reduce((result, entry) => {
    const cents = amountInCents(Number(entry.amount));
    if (entry.entry_type === "income") result.income += cents;
    else result.expenses += cents;
    return result;
  }, { income: 0, expenses: 0 });
  const balance = (totals.income - totals.expenses) / 100;
  const isDashboardHome = dashboardTab === "home";
  const listHeading = dashboardTab === "expenses" ? copy.expense
    : dashboardTab === "sales" || dashboardTab === "invoices" ? copy.income
      : copy.recentEntries;

  function openCreateForm(type: FinancialEntryType) {
    setEditingId(null);
    setEntryType(type);
    setEntryMode(appMode === "business" ? "business" : "personal");
    setDescription("");
    setAmount("");
    setOccurredOn(localDateValue());
    setFormError("");
    setIsFormOpen(true);
  }

  function openEditForm(entry: EntryView) {
    setEditingId(entry.id);
    setEntryType(entry.entry_type);
    setEntryMode(entry.entry_mode);
    setDescription(entry.description);
    setAmount(String(entry.amount));
    setOccurredOn(entry.occurred_on);
    setFormError("");
    setIsFormOpen(true);
  }

  function closeForm() {
    setIsFormOpen(false);
    setEditingId(null);
    setFormError("");
  }

  async function saveEntry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const numericAmount = Number(amount);
    const requiresBusinessWorkspace = appMode === "business" || (appMode === "both" && entryMode === "business");
    if (requiresBusinessWorkspace && !businessId) {
      setFormError(copy.saveFailed);
      return;
    }
    if (!description.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0 || !occurredOn) {
      setFormError(copy.saveFailed);
      return;
    }

    setIsSaving(true);
    setFormError("");
    try {
      const supabase = createClient();
      const payload = {
        business_id: appMode === "personal" || (appMode === "both" && entryMode === "personal") ? null : businessId,
        entry_mode: appMode === "both" ? entryMode : appMode,
        entry_type: entryType,
        description: description.trim(),
        amount: Math.round(numericAmount * 100) / 100,
        occurred_on: occurredOn,
      };
      const result = editingId
        ? await supabase.from("financial_entries").update(payload).eq("id", editingId).select("id").maybeSingle()
        : await supabase.from("financial_entries").insert(payload).select("id").single();
      if (result.error) {
        logSupabaseError("financial_entries.save", result.error);
        setFormError(copy.saveFailed);
        return;
      }
      if (!result.data) {
        setFormError(copy.saveFailed);
        return;
      }
      closeForm();
      setReloadKey((value) => value + 1);
    } catch (saveError) {
      logSupabaseError("financial_entries.save", saveError);
      setFormError(copy.saveFailed);
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteEntry(entry: EntryView) {
    if (!window.confirm(copy.deleteConfirm)) return;
    setLoadError("");
    try {
      const { data, error } = await createClient()
        .from("financial_entries")
        .delete()
        .eq("id", entry.id)
        .select("id")
        .maybeSingle();
      if (error || !data) {
        if (error) logSupabaseError("financial_entries.delete", error);
        setLoadError(copy.deleteFailed);
        return;
      }
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      setReloadKey((value) => value + 1);
    } catch (deleteError) {
      logSupabaseError("financial_entries.delete", deleteError);
      setLoadError(copy.deleteFailed);
    }
  }

  async function loadMore() {
    const lastEntry = entries[entries.length - 1];
    if (!lastEntry) return;
    setIsLoadingMore(true);
    setLoadMoreError("");
    try {
      let query = createClient()
        .from("financial_entries")
        .select("id, user_id, business_id, entry_mode, entry_type, description, amount, occurred_on, created_at")
        .or(`occurred_on.lt.${lastEntry.occurred_on},and(occurred_on.eq.${lastEntry.occurred_on},id.lt.${lastEntry.id})`)
        .order("occurred_on", { ascending: false })
        .order("id", { ascending: false })
        .range(0, PAGE_SIZE - 1);
      if (appMode !== "both") query = query.eq("entry_mode", appMode);
      if (appMode === "personal") query = query.is("business_id", null);
      else if (appMode === "business" && businessId) query = query.eq("business_id", businessId);
      else if (appMode === "both" && businessId) query = query.or(`business_id.is.null,business_id.eq.${businessId}`);
      else query = query.is("business_id", null);
      if (entryTypeFilter) query = query.eq("entry_type", entryTypeFilter);
      const { data, error } = await query;
      if (error) {
        logSupabaseError("financial_entries.loadMore", error);
        setLoadMoreError(copy.loadFailed);
        return;
      }
      const loaded = data ?? [];
      setEntries((current) => [...current, ...loaded]);
      setHasMore(loaded.length === PAGE_SIZE);
      setLoadError("");
    } catch (loadMoreError) {
      logSupabaseError("financial_entries.loadMore", loadMoreError);
      setLoadMoreError(copy.loadFailed);
    } finally {
      setIsLoadingMore(false);
    }
  }

  return (
    <>
      {isDashboardHome ? (
        <section className="hero-metrics" aria-label="Financial summary">
          <div><span>{copy.totalIncome}</span><strong className="positive">{formatAmount(totals.income / 100)}</strong></div>
          <div><span>{copy.totalExpense}</span><strong className="negative">-{formatAmount(totals.expenses / 100)}</strong></div>
          <div><span>{copy.balance}</span><strong className={balance >= 0 ? "positive" : "negative"}>{balance >= 0 ? "+" : ""}{formatAmount(Math.abs(balance))}</strong></div>
        </section>
      ) : (
        <section className="hero-metrics" aria-label="Recent financial totals">
          <div><span>{copy.recentIncome}</span><strong>{formatAmount(totals.income / 100)}</strong></div>
          <div><span>{copy.recentExpenses}</span><strong>{formatAmount(totals.expenses / 100)}</strong></div>
        </section>
      )}

      <section className="section-block financial-entries">
        <div className="section-heading">
          <h2>{listHeading}</h2>
          <div className="financial-entry-actions">
            <button type="button" className="entry-add-button" onClick={() => openCreateForm("expense")}><Plus size={16} />{copy.addExpense}</button>
            <button type="button" className="entry-add-button" onClick={() => openCreateForm("income")}><Plus size={16} />{copy.addIncome}</button>
          </div>
        </div>

        {isFormOpen && !editingId && (
          <form className="financial-entry-form" onSubmit={saveEntry}>
            <div className="financial-entry-form-heading">
              <strong>{entryType === "income" ? copy.addIncome : copy.addExpense}</strong>
              <button type="button" className="icon-button" aria-label={copy.cancel} onClick={closeForm}><X size={18} /></button>
            </div>
            <div className="financial-entry-form-grid">
              <label>{copy.description}<input required maxLength={160} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
              <label>{copy.amount}<input required type="number" min="0.01" max="9999999999.99" step="0.01" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
              <label>{copy.date}<input required type="date" value={occurredOn} onChange={(event) => setOccurredOn(event.target.value)} /></label>
              <label>{copy.type}<select value={entryType} onChange={(event) => setEntryType(event.target.value as FinancialEntryType)}><option value="expense">{copy.expense}</option><option value="income">{copy.income}</option></select></label>
              {appMode === "both" && <label>{copy.mode}<select value={entryMode} onChange={(event) => setEntryMode(event.target.value as FinancialEntryMode)}><option value="personal">{copy.personal}</option><option value="business">{copy.business}</option></select></label>}
            </div>
            {formError && <p className="error-message" role="alert">{formError}</p>}
            <div className="financial-entry-form-footer">
              <button type="button" className="text-button" onClick={closeForm}>{copy.cancel}</button>
              <button type="submit" className="primary-button" disabled={isSaving}>{isSaving ? copy.loading : copy.save}</button>
            </div>
          </form>
        )}

        {loadError && <p className="error-message" role="alert">{loadError}{entries.length === 0 && <button type="button" className="text-button" onClick={() => setReloadKey((value) => value + 1)}>{copy.retry}</button>}</p>}
        {isLoading ? <p className="muted financial-entry-status">{copy.loading}</p> : loadError && entries.length === 0 ? null : visibleEntries.length === 0 ? (
          <p className="muted financial-entry-status">{copy.noEntries}</p>
        ) : (
          <div className="entry-list">
            {visibleEntries.map((entry) => (
              entry.id === editingId ? (
                <form className="entry financial-entry financial-entry-edit-row" key={entry.id} onSubmit={saveEntry}>
                  <span className="entry-icon">{entryType === "income" ? "+" : "-"}</span>
                  <div className="financial-entry-inline-fields">
                    <input required maxLength={160} className="financial-inline-input" value={description} onChange={(event) => setDescription(event.target.value)} placeholder={copy.description} aria-label={copy.description} />
                    <input required type="number" min="0.01" max="9999999999.99" step="0.01" inputMode="decimal" className="financial-inline-input" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder={copy.amount} aria-label={copy.amount} />
                    <input required type="date" className="financial-inline-input" value={occurredOn} onChange={(event) => setOccurredOn(event.target.value)} aria-label={copy.date} />
                    <select className="financial-inline-input" value={entryType} onChange={(event) => setEntryType(event.target.value as FinancialEntryType)} aria-label={copy.type}><option value="expense">{copy.expense}</option><option value="income">{copy.income}</option></select>
                    {appMode === "both" && <select className="financial-inline-input" value={entryMode} onChange={(event) => setEntryMode(event.target.value as FinancialEntryMode)} aria-label={copy.mode}><option value="personal">{copy.personal}</option><option value="business">{copy.business}</option></select>}
                    {formError && <p className="error-message financial-inline-error" role="alert">{formError}</p>}
                  </div>
                  <span className="financial-entry-row-actions">
                    <button type="submit" className="entry-add-button" disabled={isSaving}>{isSaving ? copy.loading : copy.save}</button>
                    <button type="button" className="icon-button" aria-label={copy.cancel} title={copy.cancel} onClick={closeForm}><X size={16} /></button>
                  </span>
                </form>
              ) : (
                <article className="entry financial-entry" key={entry.id}>
                  <span className="entry-icon">{entry.entry_type === "income" ? "+" : "-"}</span>
                  <span className="entry-copy"><strong>{entry.description}</strong><small>{entry.entry_mode === "personal" ? copy.personal : copy.business} · {new Date(`${entry.occurred_on}T00:00:00`).toLocaleDateString()}</small></span>
                  <strong className={entry.entry_type === "income" ? "positive" : "negative"}>{entry.entry_type === "income" ? "+" : "-"}{formatAmount(Number(entry.amount))}</strong>
                  <span className="financial-entry-row-actions">
                    <button type="button" aria-label={`${copy.edit}: ${entry.description}`} title={copy.edit} onClick={() => openEditForm(entry)}><Pencil size={16} /></button>
                    <button type="button" aria-label={`${copy.delete}: ${entry.description}`} title={copy.delete} onClick={() => void deleteEntry(entry)}><Trash2 size={16} /></button>
                  </span>
                </article>
              )
            ))}
          </div>
        )}
        {loadMoreError && <p className="error-message" role="alert">{loadMoreError}<button type="button" className="text-button" disabled={isLoadingMore} onClick={() => void loadMore()}>{copy.retry}</button></p>}
        {hasMore && !isLoading && <button type="button" className="text-button financial-load-more" disabled={isLoadingMore} onClick={() => void loadMore()}>{isLoadingMore ? copy.loading : copy.loadMore}</button>}
      </section>
    </>
  );
}
