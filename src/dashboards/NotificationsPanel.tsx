"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Language = "en" | "hi" | "mr" | "hinglish";
type AppMode = "personal" | "business" | "both";
type Notice = { invoice_number: string; title: string; total: number; due_date: string | null; status: string };
const copy = {
  en: { title: "Notifications", loading: "Checking due invoices...", empty: "No pending invoice alerts.", error: "Could not load notifications.", due: "Due" },
  hi: { title: "सूचनाएँ", loading: "बकाया चालान देख रहे हैं...", empty: "कोई बकाया चालान अलर्ट नहीं।", error: "सूचनाएँ लोड नहीं हो सकीं।", due: "अंतिम तारीख" },
  mr: { title: "सूचना", loading: "थकीत पावत्या तपासत आहे...", empty: "थकीत पावत्यांच्या सूचना नाहीत.", error: "सूचना लोड झाल्या नाहीत.", due: "अंतिम तारीख" },
  hinglish: { title: "Notifications", loading: "Due invoices check kar rahe hain...", empty: "Koi pending invoice alert nahi.", error: "Notifications load nahi hui.", due: "Due" },
} as const;

export default function NotificationsPanel({ language, appMode = "personal", businessId = null }: { language: Language; appMode?: AppMode; businessId?: string | null }) {
  const text = copy[language];
  const [items, setItems] = useState<Notice[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    const end = new Date(); end.setDate(end.getDate() + 7);
    void (async () => {
      try {
        if (appMode === "business" && !businessId) { setItems([]); setState("ready"); return; }
        let query = createClient().from("invoices").select("invoice_number,title,total,due_date,status").neq("status", "paid").neq("status", "cancelled").not("due_date", "is", null).lte("due_date", end.toISOString().slice(0, 10)).order("due_date", { ascending: true });
        if (appMode === "personal" || !businessId) query = query.is("business_id", null);
        else if (appMode === "business") query = query.eq("business_id", businessId);
        else query = query.or(`business_id.is.null,business_id.eq.${businessId}`);
        const { data, error } = await query;
        if (error) { setState("error"); return; }
        setItems((data ?? []) as Notice[]); setState("ready");
      } catch { setState("error"); }
    })();
  }, [appMode, businessId]);
  return <div className="dashboard-popover notifications-popover"><strong>{text.title}</strong>{state === "loading" && <p>{text.loading}</p>}{state === "error" && <p>{text.error}</p>}{state === "ready" && items.length === 0 && <p>{text.empty}</p>}{state === "ready" && items.map((item) => <p className="notification-item" key={item.invoice_number}><strong>{item.invoice_number}</strong> · {item.title}<br /><small>{text.due}: {item.due_date} · ₹{Number(item.total).toLocaleString("en-IN")}</small></p>)}</div>;
}
