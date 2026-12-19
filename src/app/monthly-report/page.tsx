"use client";

import { Suspense, startTransition, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import MonthlyReportPanel from "@/dashboards/MonthlyReportPanel";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { ArrowLeft } from "lucide-react";

type Language = "en" | "hi" | "mr" | "hinglish";
type AppMode = "personal" | "business" | "both";

const copy = {
  en: {
    title: "Monthly Report",
    logout: "Sign out",
    back: "Back to Dashboard",
  },
  hi: {
    title: "मासिक रिपोर्ट",
    logout: "लॉग आउट",
    back: "डैशबोर्ड वापस",
  },
  mr: {
    title: "महिनावारी अहवाल",
    logout: "लॉग आउट",
    back: "डॅशबोर्ड परत",
  },
  hinglish: {
    title: "Monthly Report",
    logout: "Sign out",
    back: "Dashboard pe return",
  },
};

export default function MonthlyReportPage() {
  const router = useRouter();
  const [language, setLanguage] = useState<Language>("en");
  const [appMode, setAppMode] = useState<AppMode>("personal");
  const [businessId, setBusinessId] = useState<string | null>(null);

  useEffect(() => {
    const savedLanguage = window.localStorage.getItem("dsh-language") as Language | null;
    const savedMode = window.localStorage.getItem("dsh-mode") as AppMode | null;
    const savedBusinessId = window.localStorage.getItem("dsh-business-id");
    startTransition(() => {
      if (savedLanguage && ["en", "hi", "mr", "hinglish"].includes(savedLanguage)) setLanguage(savedLanguage);
      if (savedMode && ["personal", "business", "both"].includes(savedMode)) setAppMode(savedMode as AppMode);
      if (savedBusinessId) setBusinessId(savedBusinessId);
    });
  }, []);

  const [userLabel, setUserLabel] = useState("");

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    let active = true;
    void supabase.auth.getUser().then(({ data, error: authError }) => {
      if (active && !authError && data.user) {
        setUserLabel(data.user.user_metadata.full_name || data.user.email || data.user.phone || "Account");
        const mode = data.user.user_metadata.app_mode;
        if (["personal", "business", "both"].includes(mode)) {
          setAppMode(mode);
        }
        const bId = data.user.user_metadata.business_id;
        if (bId) setBusinessId(bId);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const t = copy[language];

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
  }

  const initials = userLabel
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header" style={{ gridColumn: "1 / -1", paddingBottom: "28px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <button type="button" className="text-button" onClick={() => router.push("/")}>
            <ArrowLeft size={18} /> {t.back}
          </button>
          <h1 style={{ margin: 0 }}>{t.title}</h1>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span className="muted">{initials}</span>
          <button type="button" className="text-button" onClick={signOut}>{t.logout}</button>
        </div>
      </header>

      <Suspense fallback={<section className="module-panel reports-panel monthly-report-panel" aria-busy="true"><p className="muted financial-entry-status">Loading report…</p></section>}>
        <MonthlyReportPanel appMode={appMode} language={language} businessId={businessId} />
      </Suspense>
    </main>
  );
}
