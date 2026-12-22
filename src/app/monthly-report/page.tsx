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


  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    let active = true;
    void supabase.auth.getUser().then(({ data, error: authError }) => {
      if (active && !authError && data.user) {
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


  return (
    <main className="dashboard-shell monthly-route-shell">
      <div className="dashboard-content monthly-route-content">
        <header className="dashboard-header monthly-route-header">
          <div className="dashboard-header-copy">
            <button type="button" className="text-button monthly-back-link" onClick={() => router.push("/")}>
              <ArrowLeft size={18} /> {t.back}
            </button>
            <h1 className="dashboard-screen-title">{t.title}</h1>
          </div>
          <button type="button" className="text-button" onClick={signOut}>{t.logout}</button>
        </header>

        <Suspense fallback={<section className="module-panel reports-panel monthly-report-panel" aria-busy="true"><p className="muted financial-entry-status">Loading report…</p></section>}>
          <MonthlyReportPanel appMode={appMode} language={language} businessId={businessId} />
        </Suspense>
      </div>
    </main>
  );
}
