"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { logSupabaseError } from "@/lib/supabase/log-error";
import type { FinancialEntry, FinancialEntryMode, FinancialEntryType } from "@/lib/supabase/database.types";

type Language = "en" | "hi" | "mr" | "hinglish";
type Props = { appMode: FinancialEntryMode | "both"; language: Language; businessId?: string | null };

const copy = {
  en: { title: "Reports", from: "From", to: "To", mode: "Mode", all: "All", income: "Income", expense: "Expense", apply: "Apply filters", incomeTotal: "Income", expenseTotal: "Expenses", net: "Net", export: "Export CSV", loading: "Loading report...", empty: "No entries in this period.", failed: "Could not load the report.", personal: "Personal", business: "Business" },
  hi: { title: "रिपोर्ट", from: "से", to: "तक", mode: "मोड", all: "सभी", income: "आय", expense: "खर्च", apply: "फ़िल्टर लगाएँ", incomeTotal: "आय", expenseTotal: "खर्च", net: "शुद्ध", export: "CSV एक्सपोर्ट", loading: "रिपोर्ट लोड हो रही है...", empty: "इस अवधि में कोई एंट्री नहीं।", failed: "रिपोर्ट लोड नहीं हो सकी।", personal: "व्यक्तिगत", business: "व्यवसाय" },
  mr: { title: "अहवाल", from: "पासून", to: "पर्यंत", mode: "मोड", all: "सर्व", income: "उत्पन्न", expense: "खर्च", apply: "फिल्टर लावा", incomeTotal: "उत्पन्न", expenseTotal: "खर्च", net: "निव्वळ", export: "CSV एक्सपोर्ट", loading: "अहवाल लोड होत आहे...", empty: "या कालावधीत नोंदी नाहीत.", failed: "अहवाल लोड झाला नाही.", personal: "वैयक्तिक", business: "व्यवसाय" },
  hinglish: { title: "Reports", from: "From", to: "To", mode: "Mode", all: "Sab", income: "Income", expense: "Expense", apply: "Filters lagao", incomeTotal: "Income", expenseTotal: "Expenses", net: "Net", export: "CSV export", loading: "Report load ho rahi hai...", empty: "Is period me koi entry nahi.", failed: "Report load nahi hui.", personal: "Personal", business: "Business" },
} as const;

const currency = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(value);
const dateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export default function ReportsPanel({ appMode, language, businessId = null }: Props) {
  const text = copy[language];
  const now = new Date();
  const [from, setFrom] = useState(dateValue(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [to, setTo] = useState(dateValue(now));
  const [mode, setMode] = useState<FinancialEntryMode | "all">(appMode === "both" ? "all" : appMode);
  const [type, setType] = useState<FinancialEntryType | "all">("all");
  const [entries, setEntries] = useState<FinancialEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      if (appMode === "business" && !businessId) { setEntries([]); return; }
      let query = createClient().from("financial_entries").select("*").gte("occurred_on", from).lte("occurred_on", to).order("occurred_on", { ascending: false });
      if (mode !== "all") query = query.eq("entry_mode", mode);
      if (type !== "all") query = query.eq("entry_type", type);
      if (appMode === "personal") query = query.is("business_id", null);
      else if (appMode === "business" && businessId) query = query.eq("business_id", businessId);
      else if (businessId) query = query.or(`business_id.is.null,business_id.eq.${businessId}`);
      else query = query.is("business_id", null);
      const result = await query;
      if (result.error) throw result.error;
      setEntries(result.data ?? []);
    } catch (reportError) {
      logSupabaseError("reports.load", reportError);
      setEntries([]);
      setError(text.failed);
    }
    finally { setLoading(false); }
  }, [appMode, businessId, from, mode, text.failed, to, type]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load, reloadKey]);

  const totals = useMemo(() => entries.reduce((result, entry) => {
    if (entry.entry_type === "income") result.income += Number(entry.amount); else result.expense += Number(entry.amount);
    return result;
  }, { income: 0, expense: 0 }), [entries]);

  function exportCsv() {
    const header = ["Date", "Type", "Mode", "Description", "Amount"];
    const rows = entries.map((entry) => [entry.occurred_on, entry.entry_type, entry.entry_mode, entry.description, String(entry.amount)]);
    const csv = [header, ...rows].map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `hisab-report-${from}-to-${to}.csv`; link.click(); URL.revokeObjectURL(url);
  }

  return <section className="module-panel reports-panel">
    <div className="section-heading module-section-heading"><div className="module-heading-copy"><p className="muted module-context-copy">Filter and export your entries</p></div><button type="button" className="entry-add-button" onClick={exportCsv} disabled={entries.length === 0}><Download size={16} />{text.export}</button></div>
    <div className="report-filters"><label>{text.from}<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label>{text.to}<input type="date" min={from} value={to} onChange={(event) => setTo(event.target.value)} /></label><label>{text.mode}<select value={mode} onChange={(event) => setMode(event.target.value as FinancialEntryMode | "all")}><option value="all">{text.all}</option>{appMode !== "business" && <option value="personal">{text.personal}</option>}{appMode !== "personal" && <option value="business">{text.business}</option>}</select></label><label>{text.title}<select value={type} onChange={(event) => setType(event.target.value as FinancialEntryType | "all")}><option value="all">{text.all}</option><option value="income">{text.income}</option><option value="expense">{text.expense}</option></select></label><button type="button" className="primary-button" onClick={() => setReloadKey((value) => value + 1)}><RefreshCw size={16} />{text.apply}</button></div>
    {error && <p className="error-message" role="alert">{error}</p>}
    <div className="report-summary"><div><span>{text.incomeTotal}</span><strong>{currency(totals.income)}</strong></div><div><span>{text.expenseTotal}</span><strong>{currency(totals.expense)}</strong></div><div><span>{text.net}</span><strong className={totals.income - totals.expense >= 0 ? "positive" : "negative"}>{currency(totals.income - totals.expense)}</strong></div></div>
    {loading ? <p className="muted financial-entry-status">{text.loading}</p> : entries.length === 0 ? <div className="module-empty-state"><div className="module-empty-icon" aria-hidden="true">📈</div><p className="module-empty-title">{text.empty}</p><p className="muted">Pick a date range and tap Apply filters.</p></div> : <><div className="report-bars"><div><span>{text.income}</span><i style={{ width: `${Math.min(100, totals.income / Math.max(totals.income, totals.expense, 1) * 100)}%` }} /></div><div><span>{text.expense}</span><i className="expense-bar" style={{ width: `${Math.min(100, totals.expense / Math.max(totals.income, totals.expense, 1) * 100)}%` }} /></div></div><div className="entry-list report-entry-list">{entries.map((entry) => <article className="entry" key={entry.id}><span className="entry-icon">{entry.entry_type === "income" ? "+" : "−"}</span><span className="entry-copy"><strong>{entry.description}</strong><small>{entry.occurred_on} · {entry.entry_mode === "personal" ? text.personal : text.business}</small></span><strong className={entry.entry_type === "income" ? "positive" : "negative"}>{currency(Number(entry.amount))}</strong></article>)}</div></>}
  </section>;
}
