"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  Building2,
  Calendar,
  CircleUserRound,
  Ellipsis,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ReceiptText,
  Settings,
  Shield,
  TrendingUp,
  UserRound,
  WalletCards,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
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
  const [moreOpen, setMoreOpen] = useState(false);
  const [addChooserOpen, setAddChooserOpen] = useState(false);
  const [quickAdd, setQuickAdd] = useState<{ type: "income" | "expense"; id: number } | null>(null);

  useEffect(() => {
    const open = moreOpen || addChooserOpen;
    if (open) document.body.classList.add("sheet-open");
    else window.setTimeout(() => { if (!document.querySelector('.sheet-backdrop.open, .ios-action-sheet-backdrop')) document.body.classList.remove('sheet-open'); }, 0);
    return () => { window.setTimeout(() => { if (!document.querySelector('.sheet-backdrop.open, .ios-action-sheet-backdrop')) document.body.classList.remove('sheet-open'); }, 0); };
  }, [moreOpen, addChooserOpen]);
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
          <div className="dashboard-header-copy">
            {dashboardTab === "home" && <p className="greeting">{greeting}</p>}
            <h1 className="dashboard-screen-title">{
              dashboardTab === "home" ? "Home"
              : dashboardTab === "expenses" || dashboardTab === "bills" ? copy.expenses
              : dashboardTab === "sales" ? copy.records
              : dashboardTab === "records" ? copy.records
              : dashboardTab === "invoices" ? copy.invoices
              : dashboardTab === "customers" ? copy.customers
              : dashboardTab === "products" ? copy.products
              : dashboardTab === "profile" ? copy.profile
              : dashboardTab === "reports" ? copy.reports
              : dashboardTab === "monthly-report" ? copy.monthlyReport
              : (personal ? copy.personalTitle : copy.workspaceTitle)
            }</h1>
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
          : dashboardTab === "customers" || dashboardTab === "products" || dashboardTab === "invoices" ? <BusinessModulesPanel view={dashboardTab} language={language} businessId={businessId} onTabChange={onTabChange} />
          : dashboardTab === "profile" ? <ProfilePanel userLabel={userLabel} appMode={appMode} language={language} businessId={businessId} onModeChange={onModeChange} onLanguageChange={onLanguageChange} onBusinessChange={onBusinessChange} onSignOut={onSignOut} />
          : <FinancialEntriesPanel appMode={appMode} dashboardTab={dashboardTab} copy={entryCopy} businessId={businessId} onTabChange={onTabChange} quickAdd={quickAdd} onQuickAddHandled={() => setQuickAdd(null)} />}
      </section>

      <nav className="bottom-nav" aria-label="Mobile navigation">
        <button type="button" className={dashboardTab === "home" ? "active" : ""} onClick={() => { setMoreOpen(false); onTabChange("home"); }}><LayoutDashboard /><span>{copy.home}</span></button>
        <button type="button" className={dashboardTab === "expenses" || dashboardTab === "bills" || dashboardTab === "sales" || dashboardTab === "records" ? "active" : ""} onClick={() => { setMoreOpen(false); onTabChange(personal ? "expenses" : "invoices"); }}><WalletCards /><span>{personal ? copy.expenses : copy.invoices}</span></button>
        <button type="button" className="create-button" aria-label={copy.createNew} onClick={() => { setMoreOpen(false); setAddChooserOpen(true); }}><span>+</span></button>
        <button type="button" className={dashboardTab === "customers" || dashboardTab === "products" || dashboardTab === "monthly-report" || dashboardTab === "reports" ? "active" : ""} onClick={() => { setMoreOpen(false); onTabChange(personal ? "monthly-report" : "customers"); }}>{personal ? <Calendar /> : <UserRound />}<span>{personal ? copy.monthlyReport : copy.customers}</span></button>
        <button type="button" className={moreOpen || dashboardTab === "profile" ? "active" : ""} onClick={() => setMoreOpen((value) => !value)} aria-expanded={moreOpen} aria-haspopup="dialog"><Ellipsis /><span>More</span></button>
      </nav>

      {addChooserOpen && (
        <div className="ios-action-sheet-backdrop" role="dialog" aria-modal="true" aria-label={copy.createNew} onClick={(event) => event.target === event.currentTarget && setAddChooserOpen(false)}>
          <div className="ios-action-sheet">
            <div className="ios-action-sheet-group">
              <p className="ios-action-sheet-message">{copy.createNew}</p>
              <button type="button" className="ios-action-sheet-button" onClick={() => { setAddChooserOpen(false); onTabChange("home"); setQuickAdd({ type: "expense", id: Date.now() }); }}>{entryCopy.addExpense}</button>
              <button type="button" className="ios-action-sheet-button" onClick={() => { setAddChooserOpen(false); onTabChange("home"); setQuickAdd({ type: "income", id: Date.now() }); }}>{entryCopy.addIncome}</button>
            </div>
            <button type="button" className="ios-action-sheet-button cancel" onClick={() => setAddChooserOpen(false)}>{entryCopy.cancel}</button>
          </div>
        </div>
      )}
      {moreOpen && (
        <div className="mobile-more-backdrop" onClick={() => setMoreOpen(false)}>
          <div className="mobile-more-sheet" role="dialog" aria-modal="true" aria-label="More" onClick={(event) => event.stopPropagation()}>
            <div className="sheet-grip" />
            <div className="mobile-more-head">
              <strong>More</strong>
              <button type="button" className="icon-button" aria-label="Close" onClick={() => setMoreOpen(false)}><X size={18} /></button>
            </div>
            <div className="mobile-more-group">
              <button type="button" className="mobile-more-row" onClick={() => { onTabChange("reports"); setMoreOpen(false); }}><span className="mobile-more-icon"><TrendingUp size={18} /></span><span>Reports</span><span className="mobile-more-chevron">›</span></button>
              <button type="button" className="mobile-more-row" onClick={() => { onTabChange("monthly-report"); setMoreOpen(false); }}><span className="mobile-more-icon"><Calendar size={18} /></span><span>{copy.monthlyReport}</span><span className="mobile-more-chevron">›</span></button>
              {!personal && <button type="button" className="mobile-more-row" onClick={() => { onTabChange("products"); setMoreOpen(false); }}><span className="mobile-more-icon"><Package size={18} /></span><span>{copy.products}</span><span className="mobile-more-chevron">›</span></button>}
              {!personal && <button type="button" className="mobile-more-row" onClick={() => { onTabChange("invoices"); setMoreOpen(false); }}><span className="mobile-more-icon"><FileText size={18} /></span><span>{copy.invoices}</span><span className="mobile-more-chevron">›</span></button>}
              <button type="button" className="mobile-more-row" onClick={() => { onTabChange("profile"); setMoreOpen(false); }}><span className="mobile-more-icon"><Settings size={18} /></span><span>{copy.profile}</span><span className="mobile-more-chevron">›</span></button>
              <Link className="mobile-more-row" href="/admin" onClick={() => setMoreOpen(false)}><span className="mobile-more-icon"><Shield size={18} /></span><span>Admin Panel</span><span className="mobile-more-chevron">›</span></Link>
            </div>
            <div className="mobile-more-group">
              <button type="button" className="mobile-more-row danger" onClick={() => { setMoreOpen(false); onSignOut(); }}><span className="mobile-more-icon"><LogOut size={18} /></span><span>{copy.signOut}</span></button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
