"use client";

import BusinessWorkspacePanel from "@/dashboards/BusinessWorkspacePanel";

type Language = "en" | "hi" | "mr" | "hinglish";
type AppMode = "personal" | "business" | "both";
type Props = { userLabel: string; appMode: AppMode; language: Language; businessId: string | null; onModeChange: (mode: AppMode) => void; onLanguageChange: (language: Language) => void; onBusinessChange: (businessId: string | null) => void; onSignOut: () => void };

const text = {
  en: { profile: "Profile & settings", account: "Signed in account", workspace: "Workspace mode", language: "Language", personal: "Personal", business: "Business", both: "Both", signOut: "Sign out" },
  hi: { profile: "प्रोफ़ाइल और सेटिंग्स", account: "लॉगिन अकाउंट", workspace: "वर्कस्पेस मोड", language: "भाषा", personal: "व्यक्तिगत", business: "व्यवसाय", both: "दोनों", signOut: "लॉग आउट" },
  mr: { profile: "प्रोफाइल आणि सेटिंग्ज", account: "लॉगिन खाते", workspace: "वर्कस्पेस मोड", language: "भाषा", personal: "वैयक्तिक", business: "व्यवसाय", both: "दोन्ही", signOut: "लॉग आउट" },
  hinglish: { profile: "Profile & settings", account: "Logged-in account", workspace: "Workspace mode", language: "Language", personal: "Personal", business: "Business", both: "Dono", signOut: "Sign out" },
} as const;

export default function ProfilePanel({ userLabel, appMode, language, businessId, onModeChange, onLanguageChange, onBusinessChange, onSignOut }: Props) {
  const copy = text[language];
  const initials = userLabel.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "U";
  return (
    <section className="module-panel profile-panel ios-profile">
      <div className="profile-group">
        <p className="profile-group-label">{copy.account}</p>
        <div className="profile-card profile-card-ios">
          <span className="profile-avatar">{initials}</span>
          <div className="profile-card-copy">
            <strong>{userLabel || "Account"}</strong>
            <small>{appMode === "personal" ? copy.personal : appMode === "business" ? copy.business : copy.both}</small>
          </div>
        </div>
      </div>

      <div className="profile-group">
        <p className="profile-group-label">{copy.workspace}</p>
        <div className="settings-group profile-settings-group">
          <div className="settings-options settings-options-3">{(["personal", "business", "both"] as AppMode[]).map((mode) => <button type="button" key={mode} className={appMode === mode ? "selected" : ""} onClick={() => onModeChange(mode)}>{copy[mode]}</button>)}</div>
        </div>
      </div>

      <div className="profile-group">
        <p className="profile-group-label">{copy.language}</p>
        <div className="settings-group profile-settings-group">
          <div className="settings-options settings-options-3 settings-options-language">{(["en", "hi", "mr", "hinglish"] as Language[]).map((value) => <button type="button" key={value} className={language === value ? "selected" : ""} onClick={() => onLanguageChange(value)}>{value === "hinglish" ? "Hinglish" : value === "en" ? "English" : value === "hi" ? "हिन्दी" : "मराठी"}</button>)}</div>
        </div>
      </div>

      <div className="profile-group">
        <p className="profile-group-label">Business workspace</p>
        <BusinessWorkspacePanel language={language} businessId={businessId} onBusinessChange={onBusinessChange} />
      </div>

      <div className="profile-group profile-signout-group">
        <button type="button" className="primary-button profile-signout" onClick={onSignOut}>{copy.signOut}</button>
      </div>
    </section>
  );
}
