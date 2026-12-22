"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FileDown, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { logSupabaseError } from "@/lib/supabase/log-error";
import type { FinancialEntry, FinancialEntryMode } from "@/lib/supabase/database.types";

type Language = "en" | "hi" | "mr" | "hinglish";
type Props = { appMode: FinancialEntryMode | "both"; language: Language; businessId?: string | null };

const copy = {
  en: {
    title: "Monthly Report",
    month: "Month",
    year: "Year",
    personal: "Personal",
    business: "Business",
    totalIncome: "Total Income",
    totalExpense: "Total Expense",
    balance: "Balance",
    category: "Category",
    amount: "Amount",
    export: "Export CSV",
    loading: "Loading report...",
    empty: "No entries for this month.",
    failed: "Could not load the report.",
    refresh: "Refresh",
    income: "Income",
    expense: "Expense",
  },
  hi: {
    title: "मासिक रिपोर्ट",
    month: "महिना",
    year: "साल",
    personal: "व्यक्तिगत",
    business: "व्यवसाय",
    totalIncome: "कुल आय",
    totalExpense: "कुल खर्च",
    balance: "बैलेंस",
    category: "श्रेणि",
    amount: "रकम",
    export: "CSV डाउनलोड",
    loading: "रिपोर्ट लोड हो रही है...",
    empty: "इस महीने में कोई एंट्री नहीं।",
    failed: "रिपोर्ट लोड नहीं हो सकी।",
    refresh: "रिफ्रेश",
    income: "आय",
    expense: "खर्च",
  },
  mr: {
    title: "महिनावारी अहवाल",
    month: "महिना",
    year: "वर्ष",
    personal: "वैयक्तिक",
    business: "व्यवसाय",
    totalIncome: "एकूण उत्पन्न",
    totalExpense: "एकूण खर्च",
    balance: "आय",
    category: "विभाग",
    amount: "रक्कम",
    export: "CSV डाउनलोड",
    loading: "अहवाल लोड होत आहे...",
    empty: "या महिन्यातील नोंदी नाहीत.",
    failed: "अहवाल लोड झाला नाही.",
    refresh: "रिफ्रेश",
    income: "उत्पन्न",
    expense: "खर्च",
  },
  hinglish: {
    title: "Monthly Report",
    month: "Month",
    year: "Year",
    personal: "Personal",
    business: "Business",
    totalIncome: "Total Income",
    totalExpense: "Total Expense",
    balance: "Balance",
    category: "Category",
    amount: "Amount",
    export: "CSV download",
    loading: "Report load ho raha hai...",
    empty: "Is mahine me koi entry nahi.",
    failed: "Report load nahi hui.",
    refresh: "Refresh",
    income: "Income",
    expense: "Expense",
  },
} as const;

const currency = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(value);

function getMonthOptions(locale: Language) {
  const monthsEn = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const monthsHi = ["जनवरी", "फ़रवरी", "मार्च", "एप्रिल", "मे", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "डिसम्बर"];
  const monthsMr = ["जानेवारी", "फेब्रुवारी", "मार्च", "एप्रिल", "मे", "जून", "जुलै", "ओगश्त", "सप्टेंबर", "ऑक्टोबर", "नोव्हेंबर", "डिसेंबर"];

  const months = locale === "hi" ? monthsHi : locale === "mr" ? monthsMr : monthsEn;
  return months.map((name, index) => ({ value: index + 1, label: name }));
}

export default function MonthlyReportPanel({ appMode, language, businessId = null }: Props) {
  const text = copy[language];
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [entries, setEntries] = useState<FinancialEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const monthOptions = useMemo(() => getMonthOptions(language), [language]);

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return Array.from({ length: 12 }, (_, i) => ({ value: currentYear - i, label: String(currentYear - i) }));
  }, []);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      if (appMode === "business" && !businessId) { setEntries([]); return; }

      const startDate = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-01`;
      const endDate = new Date(selectedYear, selectedMonth, 0);
      const endDateStr = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, "0")}-${String(endDate.getDate()).padStart(2, "0")}`;

      let query = createClient()
        .from("financial_entries")
        .select("*")
        .gte("occurred_on", startDate)
        .lte("occurred_on", endDateStr)
        .order("occurred_on", { ascending: false });

      if (appMode !== "both") query = query.eq("entry_mode", appMode);
      if (appMode === "personal") query = query.is("business_id", null);
      else if (appMode === "business" && businessId) query = query.eq("business_id", businessId);
      else if (businessId) query = query.or(`business_id.is.null,business_id.eq.${businessId}`);
      else query = query.is("business_id", null);

      const result = await query;
      if (result.error) throw result.error;
      setEntries(result.data ?? []);
    } catch (reportError) {
      logSupabaseError("monthly_report.load", reportError);
      setEntries([]);
      setError(text.failed);
    }
    finally { setLoading(false); }
  }, [appMode, businessId, selectedMonth, selectedYear, text.failed]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load, reloadKey]);

  const totals = useMemo(() => entries.reduce((result, entry) => {
    if (entry.entry_type === "income") result.income += Number(entry.amount); else result.expense += Number(entry.amount);
    return result;
  }, { income: 0, expense: 0 }), [entries]);

  const balance = totals.income - totals.expense;

  const personalEntries = useMemo(() => entries.filter(e => e.entry_mode === "personal"), [entries]);
  const businessEntries = useMemo(() => entries.filter(e => e.entry_mode === "business"), [entries]);

  const personalTotals = useMemo(() => personalEntries.reduce((result, entry) => {
    if (entry.entry_type === "income") result.income += Number(entry.amount); else result.expense += Number(entry.amount);
    return result;
  }, { income: 0, expense: 0 }), [personalEntries]);

  const businessTotals = useMemo(() => businessEntries.reduce((result, entry) => {
    if (entry.entry_type === "income") result.income += Number(entry.amount); else result.expense += Number(entry.amount);
    return result;
  }, { income: 0, expense: 0 }), [businessEntries]);

  const categoryTotals = useMemo(() => {
    return entries.reduce((acc, entry) => {
      const key = entry.description;
      if (!acc[key]) acc[key] = { income: 0, expense: 0 };
      if (entry.entry_type === "income") acc[key].income += Number(entry.amount);
      else acc[key].expense += Number(entry.amount);
      return acc;
    }, {} as Record<string, { income: number; expense: number }>);
  }, [entries]);

  const sortedCategories = Object.entries(categoryTotals)
    .map(([category, amounts]) => ({
      category,
      total: amounts.income + amounts.expense,
      income: amounts.income,
      expense: amounts.expense
    }))
    .sort((a, b) => b.total - a.total);

  function exportCsv() {
    const header = ["Date", "Type", "Mode", "Description", "Amount"];
    const rows = entries.map((entry) => [entry.occurred_on, entry.entry_type, entry.entry_mode, entry.description, String(entry.amount)]);
    const csv = [header, ...rows].map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `monthly-report-${selectedYear}-${selectedMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const totalExpenseAll = totals.expense;

  return (
    <section className="module-panel reports-panel monthly-report-panel">
      <div className="section-heading monthly-report-heading">
        <div>
          <h2 className="monthly-report-period">{monthOptions.find((m) => m.value === selectedMonth)?.label} {selectedYear}</h2>
        </div>
        <button type="button" className="entry-add-button monthly-export-button" onClick={exportCsv} disabled={entries.length === 0}>
          <FileDown size={16} /> {text.export}
        </button>
      </div>

      <div className="report-filters monthly-filters">
        <label>{text.month}
          <select value={selectedMonth} onChange={(event) => setSelectedMonth(Number(event.target.value))}>
            {monthOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </label>
        <label>{text.year}
          <select value={selectedYear} onChange={(event) => setSelectedYear(Number(event.target.value))}>
            {yearOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </label>
        <button type="button" className="primary-button monthly-refresh-button" onClick={() => setReloadKey((value) => value + 1)}>
          <RefreshCw size={16} /> {text.refresh}
        </button>
      </div>

      {error && <p className="error-message" role="alert">{error}</p>}

      <div className="monthly-cards" aria-label="Monthly totals">
        <article className="monthly-card">
          <span>{text.totalIncome}</span>
          <strong className="positive">{currency(totals.income)}</strong>
        </article>
        <article className="monthly-card">
          <span>{text.totalExpense}</span>
          <strong className="negative">{currency(totals.expense)}</strong>
        </article>
        <article className="monthly-card">
          <span>{text.balance}</span>
          <strong className={balance >= 0 ? "positive" : "negative"}>{balance >= 0 ? "+" : "-"}{currency(Math.abs(balance))}</strong>
        </article>
      </div>

      {loading ? (
        <p className="muted financial-entry-status">{text.loading}</p>
      ) : entries.length === 0 ? (
        <div className="module-empty-state monthly-empty-state">
          <div className="module-empty-icon" aria-hidden="true">📊</div>
          <p className="module-empty-title">{text.empty}</p>
          <p className="muted">Add income or expense entries to see this month’s report.</p>
        </div>
      ) : (
        <>
          <div className="monthly-breakdown">
            <h3 className="eyebrow">{text.business}</h3>
            <div className="monthly-summary-mini">
              <div><span>{text.income}</span><strong className="positive">{currency(businessTotals.income)}</strong></div>
              <div><span>{text.expense}</span><strong className="negative">-{currency(businessTotals.expense)}</strong></div>
            </div>
          </div>

          <div className="monthly-breakdown">
            <h3 className="eyebrow">{text.personal}</h3>
            <div className="monthly-summary-mini">
              <div><span>{text.income}</span><strong className="positive">{currency(personalTotals.income)}</strong></div>
              <div><span>{text.expense}</span><strong className="negative">-{currency(personalTotals.expense)}</strong></div>
            </div>
          </div>

          <div className="category-list">
            <h3 className="eyebrow">{text.category}</h3>
            <div className="category-stats">
              {sortedCategories.map(({ category, expense, income }) => {
                const max = Math.max(totalExpenseAll, totals.income, 1);
                const expensePct = Math.max(0, (expense / max) * 100);
                const incomePct = Math.max(0, (income / max) * 100);
                return (
                  <div key={category} className="category-row">
                    <div className="category-row-top">
                      <span className="category-name">{category}</span>
                      <span className="category-amounts">
                        {income > 0 && <span className="positive">+{currency(income)}</span>}
                        {expense > 0 && <span className="negative">-{currency(expense)}</span>}
                      </span>
                    </div>
                    <div className="category-bars" aria-hidden="true">
                      {income > 0 && <div className="category-bar-track"><div className="category-bar income-bar" style={{ width: `${incomePct}%` }} /></div>}
                      {expense > 0 && <div className="category-bar-track"><div className="category-bar expense-bar" style={{ width: `${expensePct}%` }} /></div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
