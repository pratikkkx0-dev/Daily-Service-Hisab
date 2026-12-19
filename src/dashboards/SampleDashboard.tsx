"use client";

import {
  Bell,
  Calendar,
  CircleUserRound,
  LayoutDashboard,
  Menu,
  Package,
  ReceiptText,
  TrendingUp,
  UserRound,
  WalletCards,
} from "lucide-react";
import Image from "next/image";
import FinancialEntriesPanel, { type EntryCopy } from "@/dashboards/FinancialEntriesPanel";
import BusinessModulesPanel from "@/dashboards/BusinessModulesPanel";
import NotificationsPanel from "@/dashboards/NotificationsPanel";
import ProfilePanel from "@/dashboards/ProfilePanel";
import ReportsPanel from "@/dashboards/ReportsPanel";
import MonthlyReportPanel from "@/dashboards/MonthlyReportPanel";

type DashboardMode = "personal" | "business" | "both";
type Language = "en" | "hi" | "mr" | "hinglish";

interface DashboardCopy {
  dashboard: string;
  bills: string;
  expenses: string;
  reports: string;
  monthlyReport: string;
  customers: string;
  products: string;
  invoices: string;
  personalTitle: string;
  workspaceTitle: string;
  openMenu: string;
  notifications: string;
  viewAll: string;
  recentEntries: string;
  recentInvoices: string;
  addExpense: string;
  addService: string;
  newSale: string;
  addCustomer: string;
  home: string;
  records: string;
  profile: string;
  signOut: string;
  createNew: string;
  thisMonth: string;
  pendingBills: string;
  todaysSales: string;
  pendingDues: string;
}

interface SampleDashboardProps {
  appMode: DashboardMode;
  businessId: string | null;
  entryCopy: EntryCopy;
  copy: DashboardCopy;
  greeting: string;
  userLabel: string;
  dashboardTab: string;
  menuOpen: boolean;
  notificationsOpen: boolean;
  error: string;
  language: Language;
  onTabChange: (tab: string) => void;
  onMenuToggle: () => void;
  onNotificationsToggle: () => void;
  onClosePopovers: () => void;
  onSignOut: () => void;
  onModeChange: (mode: DashboardMode) => void;
  onLanguageChange: (language: Language) => void;
  onBusinessChange: (businessId: string | null) => void;
}

export default function SampleDashboard({
  appMode,
  businessId,
  entryCopy,
  copy,
  greeting,
  userLabel,
  dashboardTab,
  menuOpen,
  notificationsOpen,
  error,
  language,
  onTabChange,
  onMenuToggle,
  onNotificationsToggle,
  onClosePopovers,
  onSignOut,
  onModeChange,
  onLanguageChange,
  onBusinessChange,
}: SampleDashboardProps) {
  const personal = appMode === "personal";
  const initials = userLabel
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <main className="dashboard-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <Image src="/hisab-mark.svg" alt="Daily Service Hisab" width={40} height={40} />
          </span>
          <strong>Hisab</strong>
        </div>
        <nav>
          <button
            type="button"
            className={`nav-item ${dashboardTab === "home" ? "active" : ""}`}
            onClick={() => onTabChange("home")}
          >
            <LayoutDashboard size={19} />
            {copy.dashboard}
          </button>
          {personal ? (
            <>
              <button type="button" className={`nav-item ${dashboardTab === "bills" ? "active" : ""}`} onClick={() => onTabChange("bills")}>
                <ReceiptText size={19} />
                {copy.bills}
              </button>
              <button type="button" className={`nav-item ${dashboardTab === "expenses" ? "active" : ""}`} onClick={() => onTabChange("expenses")}>
                <WalletCards size={19} />
                {copy.expenses}
              </button>
              <button type="button" className={`nav-item ${dashboardTab === "reports" ? "active" : ""}`} onClick={() => onTabChange("reports")}>
                <TrendingUp size={19} />
                {copy.reports}
              </button>
              <button type="button" className={`nav-item ${dashboardTab === "monthly-report" ? "active" : ""}`} onClick={() => onTabChange("monthly-report")}>
                <Calendar size={19} />
                {copy.monthlyReport}
              </button>
            </>
          ) : (
            <>
              <button type="button" className={`nav-item ${dashboardTab === "customers" ? "active" : ""}`} onClick={() => onTabChange("customers")}>
                <UserRound size={19} />
                {copy.customers}
              </button>
              <button type="button" className={`nav-item ${dashboardTab === "products" ? "active" : ""}`} onClick={() => onTabChange("products")}>
                <Package size={19} />
                {copy.products}
              </button>
              <button type="button" className={`nav-item ${dashboardTab === "invoices" ? "active" : ""}`} onClick={() => onTabChange("invoices")}>
                <ReceiptText size={19} />
                {copy.invoices}
              </button>
            </>
          )}
          <button type="button" className={`nav-item ${dashboardTab === "profile" ? "active" : ""}`} onClick={() => onTabChange("profile")}>
            <CircleUserRound size={19} />
            {copy.profile}
          </button>
        </nav>
        <button type="button" className="profile-button" onClick={onSignOut}>
          <span>{initials}</span>
          <span>
            <strong>{userLabel}</strong>
            <small>{copy.signOut}</small>
          </span>
        </button>
      </aside>

      <section className="dashboard-content">
        <header className="dashboard-header">
          <button type="button" className="icon-button mobile-menu" aria-label={copy.openMenu} aria-expanded={menuOpen} onClick={onMenuToggle}>
            <Menu />
          </button>
          <div>
            <p className="greeting">{greeting}</p>
            <h1>{personal ? copy.personalTitle : copy.workspaceTitle}</h1>
          </div>
          <button type="button" className="icon-button" aria-label={copy.notifications} aria-expanded={notificationsOpen} onClick={onNotificationsToggle}>
            <Bell size={20} />
          </button>
        </header>

        {menuOpen && (
          <div className="dashboard-popover menu-popover">
            <button type="button" onClick={() => { onTabChange("home"); onClosePopovers(); }}><LayoutDashboard size={18} />{copy.dashboard}</button>
            {personal ? (
              <>
                <button type="button" onClick={() => { onTabChange("expenses"); onClosePopovers(); }}><WalletCards size={18} />{copy.expenses}</button>
                <button type="button" onClick={() => { onTabChange("records"); onClosePopovers(); }}><ReceiptText size={18} />{copy.records}</button>
                <button type="button" onClick={() => { onTabChange("reports"); onClosePopovers(); }}><TrendingUp size={18} />{copy.reports}</button>
                <button type="button" onClick={() => { onTabChange("monthly-report"); onClosePopovers(); }}><Calendar size={18} />{copy.monthlyReport}</button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => { onTabChange("customers"); onClosePopovers(); }}><UserRound size={18} />{copy.customers}</button>
                <button type="button" onClick={() => { onTabChange("invoices"); onClosePopovers(); }}><ReceiptText size={18} />{copy.invoices}</button>
              </>
            )}
            <button type="button" onClick={() => { onTabChange("profile"); onClosePopovers(); }}><CircleUserRound size={18} />{copy.profile}</button>
          </div>
        )}
        {notificationsOpen && (
          <NotificationsPanel language={language} appMode={appMode} businessId={businessId} />
        )}

        {error && <p className="error-message" role="alert">{error}</p>}
        {dashboardTab === "monthly-report" ? <MonthlyReportPanel appMode={appMode} language={language} businessId={businessId} />
          : dashboardTab === "reports" ? <ReportsPanel appMode={appMode} language={language} businessId={businessId} />
          : dashboardTab === "customers" || dashboardTab === "products" || dashboardTab === "invoices" ? <BusinessModulesPanel view={dashboardTab} language={language} businessId={businessId} />
          : dashboardTab === "profile" ? <ProfilePanel userLabel={userLabel} appMode={appMode} language={language} businessId={businessId} onModeChange={onModeChange} onLanguageChange={onLanguageChange} onBusinessChange={onBusinessChange} onSignOut={onSignOut} />
          : <FinancialEntriesPanel appMode={appMode} dashboardTab={dashboardTab} copy={entryCopy} businessId={businessId} />}
      </section>

      <nav className="bottom-nav" aria-label="Mobile navigation">
        <button type="button" className={dashboardTab === "home" ? "active" : ""} onClick={() => onTabChange("home")}><LayoutDashboard /><span>{copy.home}</span></button>
        <button type="button" className={dashboardTab === "expenses" || dashboardTab === "customers" ? "active" : ""} onClick={() => onTabChange(personal ? "expenses" : "customers")}>{personal ? <WalletCards /> : <UserRound />}<span>{personal ? copy.expenses : copy.customers}</span></button>
        <button type="button" className={`create-button ${dashboardTab === "sales" || (personal && dashboardTab === "expenses") ? "active" : ""}`} aria-label={copy.createNew} onClick={() => onTabChange(personal ? "expenses" : "sales")}><span>+</span></button>
        <button type="button" className={dashboardTab === "monthly-report" || dashboardTab === "records" || dashboardTab === "invoices" ? "active" : ""} onClick={() => onTabChange(personal ? "monthly-report" : "invoices")}><Calendar /><span>{personal ? copy.monthlyReport : copy.invoices}</span></button>
        <button type="button" className={dashboardTab === "profile" ? "active" : ""} onClick={() => onTabChange("profile")}><CircleUserRound /><span>{copy.profile}</span></button>
      </nav>
    </main>
  );
}
