"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import type { User } from "@supabase/supabase-js";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { logSupabaseError } from "@/lib/supabase/log-error";
import SampleDashboard from "@/dashboards/SampleDashboard";
import type { EntryCopy } from "@/dashboards/FinancialEntriesPanel";
import type { WorkspaceMode } from "@/lib/supabase/database.types";
import {
  ArrowLeft, ArrowRight, BriefcaseBusiness, Check,
  Eye, EyeOff, MessageSquareText, ReceiptText, ShieldCheck, Smartphone,
  UserRound, WalletCards,
} from "lucide-react";

type Screen = "welcome" | "auth" | "otp" | "modes" | "dashboard";
type AuthMode = "login" | "signup";
type AppMode = WorkspaceMode;
type Language = "en" | "hi" | "mr" | "hinglish";

function getTimeGreeting(hour: number, language: Language) {
  if (hour >= 5 && hour < 12) {
    if (language === "hi") return "सुप्रभात";
    if (language === "mr") return "शुभ प्रभात";
    if (language === "hinglish") return "Good morning";
    return "Good morning";
  }
  if (hour >= 12 && hour < 17) {
    if (language === "hi") return "नमस्कार";
    if (language === "mr") return "नमस्कार";
    if (language === "hinglish") return "Good afternoon";
    return "Good afternoon";
  }
  if (hour >= 17 && hour < 21) {
    if (language === "hi") return "शुभ संध्या";
    if (language === "mr") return "शुभ संध्याकाळ";
    if (language === "hinglish") return "Good evening";
    return "Good evening";
  }
  if (language === "hi") return "शुभ रात्रि";
  if (language === "mr") return "शुभ रात्री";
  if (language === "hinglish") return "Good night";
  return "Good night";
}

const copy = {
  en: {
    start: "Get started", login: "Already have an account? Log in", title: "Personal and business, in one place", continue: "Continue", otp: "Verify your number", google: "Continue with Google",
    personal: "Personal Mode", business: "Business Mode", both: "Both Modes", welcome: "Daily expenses and business records, together.", brandLine: "Personal accounting. Business accounting. All in one.", secure: "Secure account", secureDetail: "Every transaction stays with its account and business",
    authLogin: "Log in", authSignup: "Create your account", welcomeBack: "Welcome back", createAccount: "Create account", signupDetail: "Keep personal expenses and business accounts in one secure account.", mobile: "Mobile number", name: "Full name", mobileEmail: "Mobile number or email", password: "Password", forgot: "Forgot password?", newAccount: "Create a new account", loginExisting: "Already have an account? Log in",
    phoneVerification: "Phone verification", otpSent: "An OTP was sent to +91 {{phone}}.", verify: "Verify and continue", resend: "Resend OTP", otpErrorLength: "Enter the 6-digit OTP",
    chooseWorkspace: "Choose workspace", chooseMode: "Which mode would you like to use?", modeHint: "You can add or switch modes later.", personalDetail: "Expenses, bills and daily services", businessDetail: "Customers, sales, stock and invoices", bothDetail: "Personal and business accounting", openWorkspace: "Open workspace",
    dashboard: "Dashboard", bills: "Bills", expenses: "Expenses", reports: "Reports", monthlyReport: "Monthly Report", customers: "Customers", products: "Products", invoices: "Invoices", verified: "Account", goodMorning: "Good morning", personalTitle: "Personal Hisab", workspaceTitle: "Your Workspace", thisMonth: "This month", entries: "No entries yet", pendingBills: "Pending bills", dueSoon: "No bills due", todaysSales: "Today's sales", yesterday: "No sales yet", pendingDues: "Pending dues", customerCount: "No pending dues", recentEntries: "Recent entries", recentInvoices: "Recent invoices", emptyEntries: "No financial entries yet", viewAll: "View all", addExpense: "Add expense", addService: "Add service", newSale: "New sale", addCustomer: "Add customer", home: "Home", records: "Records", profile: "Profile", signOut: "Sign out", createNew: "Create new", openMenu: "Open menu", notifications: "Notifications",
  },
  hi: {
    start: "शुरू करें", login: "पहले से अकाउंट है? लॉगिन करें", title: "व्यक्तिगत और व्यवसाय का हिसाब, एक ही जगह", continue: "आगे बढ़ें", otp: "अपना मोबाइल नंबर सत्यापित करें", google: "Google से आगे बढ़ें",
    personal: "व्यक्तिगत मोड", business: "व्यवसाय मोड", both: "दोनों मोड", welcome: "घर और व्यवसाय का हिसाब, एक जगह।", brandLine: "व्यक्तिगत हिसाब। व्यवसाय हिसाब। सब एक जगह।", secure: "सुरक्षित अकाउंट", secureDetail: "हर लेनदेन सही खाते और दुकान से जुड़ा रहेगा",
    authLogin: "लॉगिन करें", authSignup: "अपना अकाउंट बनाएँ", welcomeBack: "वापसी पर स्वागत है", createAccount: "अकाउंट बनाएँ", signupDetail: "Personal और Business हिसाब के लिए एक सुरक्षित अकाउंट।", mobile: "मोबाइल नंबर", name: "पूरा नाम", mobileEmail: "मोबाइल नंबर या ईमेल", password: "पासवर्ड", forgot: "पासवर्ड भूल गए?", newAccount: "नया अकाउंट बनाएँ", loginExisting: "पहले से अकाउंट है? लॉगिन करें",
    phoneVerification: "मोबाइल सत्यापन", otpSent: "+91 {{phone}} पर OTP भेजा गया है।", verify: "सत्यापित करके आगे बढ़ें", resend: "OTP फिर से भेजें", otpErrorLength: "कृपया 6 अंकों का OTP दर्ज करें",
    chooseWorkspace: "Workspace चुनें", chooseMode: "आप कौन सा mode रखना चाहते हैं?", modeHint: "आप बाद में दोनों mode जोड़ या बदल सकते हैं।", personalDetail: "खर्च, bills और रोज़मर्रा की सेवाएँ", businessDetail: "ग्राहक, बिक्री, stock और invoices", bothDetail: "Personal और Business हिसाब दोनों", openWorkspace: "Workspace खोलें",
    dashboard: "डैशबोर्ड", bills: "बिल", expenses: "खर्च", reports: "रिपोर्ट", monthlyReport: "मासिक रिपोर्ट", customers: "ग्राहक", products: "उत्पाद", invoices: "बिल / चालान", verified: "अकाउंट", goodMorning: "नमस्ते", personalTitle: "व्यक्तिगत हिसाब", workspaceTitle: "आपका वर्कस्पेस", thisMonth: "इस महीने", entries: "अभी कोई एंट्री नहीं", pendingBills: "बकाया बिल", dueSoon: "कोई बिल बाकी नहीं", todaysSales: "आज की बिक्री", yesterday: "अभी कोई बिक्री नहीं", pendingDues: "बकाया रकम", customerCount: "कोई बकाया नहीं", recentEntries: "हाल के हिसाब", recentInvoices: "हाल के चालान", emptyEntries: "अभी कोई वित्तीय एंट्री नहीं", viewAll: "सभी देखें", addExpense: "खर्च जोड़ें", addService: "सेवा जोड़ें", newSale: "नई बिक्री", addCustomer: "ग्राहक जोड़ें", home: "मुख्य पृष्ठ", records: "रिकॉर्ड", profile: "प्रोफ़ाइल", signOut: "लॉग आउट", createNew: "नया जोड़ें", openMenu: "मेन्यू खोलें", notifications: "सूचनाएँ",
  },
  hinglish: {
    start: "Shuru karo", login: "Pehle se account hai? Login karo", title: "Personal aur business ka hisab, ek hi jagah", continue: "Aage badho", otp: "Apna mobile number verify karo", google: "Google se continue karo",
    personal: "Personal Mode", business: "Business Mode", both: "Dono Modes", welcome: "Ghar aur business ka hisab, ek hi jagah.", brandLine: "Personal hisab. Business hisab. Sab ek jagah.", secure: "Secure account", secureDetail: "Har transaction apne sahi account aur shop se connected rahega",
    authLogin: "Login karo", authSignup: "Apna account banao", welcomeBack: "Dobara welcome!", createAccount: "Account banayein", signupDetail: "Personal aur Business hisab ke liye ek secure account.", mobile: "Mobile number", name: "Pura naam", mobileEmail: "Mobile number ya email", password: "Password", forgot: "Password bhool gaye?", newAccount: "Naya account banayein", loginExisting: "Pehle se account hai? Login karo",
    phoneVerification: "Mobile verification", otpSent: "+91 {{phone}} par OTP bheja gaya hai.", verify: "Verify karke aage badho", resend: "OTP dobara bhejein", otpErrorLength: "Please 6 digit OTP enter karo",
    chooseWorkspace: "Workspace chunein", chooseMode: "Aap kis mode mein jaana chahte hain?", modeHint: "Aap baad mein bhi dono modes add ya switch kar sakte hain.", personalDetail: "Kharcha, bills aur daily services", businessDetail: "Customers, sales, stock aur invoices", bothDetail: "Personal aur Business dono hisab", openWorkspace: "Workspace kholo",
    dashboard: "Dashboard", bills: "Bills", expenses: "Expenses", reports: "Reports", monthlyReport: "Monthly Report", customers: "Customers", products: "Products", invoices: "Invoices", verified: "Account", goodMorning: "Good morning", personalTitle: "Personal Hisab", workspaceTitle: "Aapka Workspace", thisMonth: "Is month", entries: "Abhi koi entry nahi", pendingBills: "Pending bills", dueSoon: "Koi bill baaki nahi", todaysSales: "Aaj ki sales", yesterday: "Abhi koi sale nahi", pendingDues: "Pending dues", customerCount: "Koi dues nahi", recentEntries: "Recent entries", recentInvoices: "Recent invoices", emptyEntries: "Abhi koi financial entry nahi", viewAll: "Sab dekhein", addExpense: "Expense add karein", addService: "Service add karein", newSale: "New sale", addCustomer: "Customer add karein", home: "Home", records: "Records", profile: "Profile", signOut: "Sign out", createNew: "Naya banayein", openMenu: "Menu kholo", notifications: "Notifications",
  },
  mr: {
    start: "सुरू करा", login: "आधीच अकाउंट आहे? लॉगिन करा", title: "वैयक्तिक आणि व्यवसायाचा हिसाब, एकाच ठिकाणी.", continue: "पुढे जा", otp: "तुमचा मोबाइल नंबर सत्यापित करा", google: "Google वरून पुढे जा",
    personal: "वैयक्तिक मोड", business: "व्यवसाय मोड", both: "दोन्ही मोड", welcome: "घर आणि व्यवसायाचा हिसाब, एकाच ठिकाणी.", brandLine: "वैयक्तिक हिसाब. व्यवसाय हिसाब. सर्वकाही एकाच ठिकाणी.", secure: "सुरक्षित अकाउंट", secureDetail: "प्रत्येक व्यवहार योग्य खात्यासह जोडला राहील",
    authLogin: "लॉगिन करा", authSignup: "तुमचे अकाउंट तयार करा", welcomeBack: "पुन्हा स्वागत आहे", createAccount: "अकाउंट तयार करा", signupDetail: "Personal आणि Business हिसाबासाठी एक सुरक्षित अकाउंट.", mobile: "मोबाइल नंबर", name: "पूर्ण नाव", mobileEmail: "मोबाइल नंबर किंवा ईमेल", password: "पासवर्ड", forgot: "पासवर्ड विसरलात?", newAccount: "नवीन अकाउंट तयार करा", loginExisting: "आधीच अकाउंट आहे? लॉगिन करा",
    phoneVerification: "मोबाइल सत्यापन", otpSent: "+91 {{phone}} वर OTP पाठवला आहे.", verify: "सत्यापित करून पुढे जा", resend: "OTP पुन्हा पाठवा", otpErrorLength: "कृपया 6 अंकी OTP टाका",
    chooseWorkspace: "Workspace निवडा", chooseMode: "तुम्हाला कोणता mode वापरायचा आहे?", modeHint: "तुम्ही नंतर दोन्ही mode जोडू किंवा बदलू शकता.", personalDetail: "खर्च, bills आणि रोजच्या सेवा", businessDetail: "ग्राहक, विक्री, stock आणि invoices", bothDetail: "Personal आणि Business हिसाब दोन्ही", openWorkspace: "Workspace उघडा",
    dashboard: "डॅशबोर्ड", bills: "बिले", expenses: "खर्च", reports: "अहवाल", monthlyReport: "महिनावारी अहवाल", customers: "ग्राहक", products: "उत्पादने", invoices: "बिले / पावत्या", verified: "अकाउंट", goodMorning: "नमस्कार", personalTitle: "वैयक्तिक हिसाब", workspaceTitle: "तुमचा वर्कस्पेस", thisMonth: "या महिन्यात", entries: "अजून नोंदी नाहीत", pendingBills: "थकीत बिले", dueSoon: "थकीत बिल नाही", todaysSales: "आजची विक्री", yesterday: "अजून विक्री नाही", pendingDues: "थकबाकी रक्कम", customerCount: "थकबाकी नाही", recentEntries: "अलीकडच्या नोंदी", recentInvoices: "अलीकडच्या पावत्या", emptyEntries: "अजून आर्थिक नोंदी नाहीत", viewAll: "सर्व पहा", addExpense: "खर्च जोडा", addService: "सेवा जोडा", newSale: "नवीन विक्री", addCustomer: "ग्राहक जोडा", home: "मुख्यपृष्ठ", records: "नोंदी", profile: "प्रोफाइल", signOut: "लॉग आउट", createNew: "नवीन तयार करा", openMenu: "मेनू उघडा", notifications: "सूचना",
  },
};

const entryCopy: Record<Language, EntryCopy> = {
  en: {
    addExpense: "Add expense", addIncome: "Add income", income: "Income", expense: "Expense", description: "Description", amount: "Amount", date: "Date", type: "Type", mode: "Account", personal: "Personal", business: "Business", save: "Save entry", cancel: "Cancel", edit: "Edit", delete: "Delete", loading: "Loading...", loadMore: "Load more", retry: "Retry", noEntries: "No matching entries yet.", recentEntries: "Recent entries", loadFailed: "Could not load financial entries. Please try again.", saveFailed: "Could not save this entry. Please check the values and try again.", deleteFailed: "Could not delete this entry. Please try again.", deleteConfirm: "Are you sure you want to delete this entry?", recentIncome: "Total income", recentExpenses: "Total expense", totalIncome: "Total Income", totalExpense: "Total Expense", balance: "Balance",
  },
  hi: {
    addExpense: "खर्च जोड़ें", addIncome: "आय जोड़ें", income: "आय", expense: "खर्च", description: "विवरण", amount: "रकम", date: "तारीख", type: "प्रकार", mode: "खाता", personal: "व्यक्तिगत", business: "व्यवसाय", save: "एंट्री सेव करें", cancel: "रद्द करें", edit: "बदलें", delete: "हटाएँ", loading: "लोड हो रहा है...", loadMore: "और देखें", retry: "फिर कोशिश करें", noEntries: "अभी कोई एंट्री नहीं है।", recentEntries: "हाल की एंट्री", loadFailed: "वित्तीय एंट्री लोड नहीं हो सकीं। फिर कोशिश करें।", saveFailed: "एंट्री सेव नहीं हुई। विवरण जाँचकर फिर कोशिश करें।", deleteFailed: "एंट्री हटाई नहीं जा सकी। फिर कोशिश करें।", deleteConfirm: "क्या आप इस एंट्री को हटाना चाहते हैं?", recentIncome: "कुल आय", recentExpenses: "कुल खर्च", totalIncome: "कुल आय", totalExpense: "कुल खर्च", balance: "बैलेंस",
  },
  hinglish: {
    addExpense: "Expense add karein", addIncome: "Income add karein", income: "Income", expense: "Expense", description: "Details", amount: "Amount", date: "Date", type: "Type", mode: "Account", personal: "Personal", business: "Business", save: "Entry save karein", cancel: "Cancel", edit: "Edit", delete: "Delete", loading: "Load ho raha hai...", loadMore: "Aur dekhein", retry: "Dobara try karein", noEntries: "Abhi koi matching entry nahi hai.", recentEntries: "Recent entries", loadFailed: "Financial entries load nahi hui. Dobara try karein.", saveFailed: "Entry save nahi hui. Details check karke dobara try karein.", deleteFailed: "Entry delete nahi hui. Dobara try karein.", deleteConfirm: "Kya aap is entry ko delete karna chahte hain?", recentIncome: "Total income", recentExpenses: "Total expense", totalIncome: "Total Income", totalExpense: "Total Expense", balance: "Balance",
  },
  mr: {
    addExpense: "खर्च जोडा", addIncome: "उत्पन्न जोडा", income: "उत्पन्न", expense: "खर्च", description: "तपशील", amount: "रक्कम", date: "तारीख", type: "प्रकार", mode: "खाते", personal: "वैयक्तिक", business: "व्यवसाय", save: "नोंद जतन करा", cancel: "रद्द करा", edit: "बदला", delete: "हटवा", loading: "लोड होत आहे...", loadMore: "आणखी पहा", retry: "पुन्हा प्रयत्न करा", noEntries: "अजून जुळणाऱ्या नोंदी नाहीत.", recentEntries: "अलीकडील नोंदी", loadFailed: "आर्थिक नोंदी लोड झाल्या नाहीत. पुन्हा प्रयत्न करा.", saveFailed: "नोंद जतन झाली नाही. तपशील तपासून पुन्हा प्रयत्न करा.", deleteFailed: "नोंद हटवता आली नाही. पुन्हा प्रयत्न करा.", deleteConfirm: "तुम्ही ही नोंद हटवू इच्छिता?", recentIncome: "एकूण उत्पन्न", recentExpenses: "एकूण खर्च", totalIncome: "एकूण उत्पन्न", totalExpense: "एकूण खर्च", balance: "आय",
  },
};

const VALID_LANGUAGES: Language[] = ["en", "hi", "mr", "hinglish"];
const VALID_MODES: AppMode[] = ["personal", "business", "both"];

function readStoredLanguage(): Language {
  if (typeof window === "undefined") return "en";
  const value = window.localStorage.getItem("dsh-language");
  return VALID_LANGUAGES.includes(value as Language) ? (value as Language) : "en";
}

function readStoredMode(): AppMode {
  if (typeof window === "undefined") return "personal";
  const value = window.localStorage.getItem("dsh-mode");
  return VALID_MODES.includes(value as AppMode) ? (value as AppMode) : "personal";
}

function readStoredBusinessId(): string | null {
  if (typeof window === "undefined") return null;
  const value = window.localStorage.getItem("dsh-business-id");
  return value && value.trim() ? value : null;
}

export default function Page() {
  const [screen, setScreen] = useState<Screen>("welcome");
  const [booting, setBooting] = useState(true);
  const [language, setLanguage] = useState<Language>(() => readStoredLanguage());
  const [languageSheetOpen, setLanguageSheetOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [loginMethod, setLoginMethod] = useState<"password" | "otp">("otp");
  const [appMode, setAppMode] = useState<AppMode>(() => readStoredMode());
  const [businessId, setBusinessId] = useState<string | null>(() => readStoredBusinessId());
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [workspaceBusy, setWorkspaceBusy] = useState(false);
  const [userLabel, setUserLabel] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [dashboardTab, setDashboardTab] = useState("home");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [currentHour, setCurrentHour] = useState(12);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const syncHour = () => setCurrentHour(new Date().getHours());
    syncHour();
    const timer = window.setInterval(syncHour, 60_000);
    window.addEventListener("focus", syncHour);
    document.addEventListener("visibilitychange", syncHour);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", syncHour);
      document.removeEventListener("visibilitychange", syncHour);
    };
  }, []);


  useEffect(() => {
    document.documentElement.lang = language === "mr" ? "mr-IN" : language === "hi" ? "hi-IN" : "en-IN";
    window.localStorage.setItem("dsh-language", language);
  }, [language]);

  useEffect(() => {
    window.localStorage.setItem("dsh-mode", appMode);
  }, [appMode]);

  useEffect(() => {
    if (businessId) window.localStorage.setItem("dsh-business-id", businessId);
    else window.localStorage.removeItem("dsh-business-id");
  }, [businessId]);

  useEffect(() => {
    let active = true;
    let subscription: { unsubscribe: () => void } | null = null;
    let maxBootTimer: number | null = null;
    const finishBoot = () => { if (active) setBooting(false); };

    const run = async () => {
      const cachedMode = readStoredMode();
      const cachedLanguage = readStoredLanguage();
      const cachedBusinessId = readStoredBusinessId();
      const hasCachedSessionHint = Boolean(window.localStorage.getItem("dsh-has-session"));

      if (!active) return;
      setLanguage(cachedLanguage);
      setAppMode(cachedMode);
      setBusinessId(cachedBusinessId);

      if (!isSupabaseConfigured()) {
        setBooting(false);
        return;
      }

      const supabase = createClient();
      maxBootTimer = window.setTimeout(finishBoot, 1200);

      if (hasCachedSessionHint) {
        setScreen("dashboard");
        finishBoot();
      }

      try {
        const { data, error: authError } = await supabase.auth.getUser();
        if (authError) logSupabaseError("auth.getUser", authError);
        if (!active) return;
        if (data.user) {
          window.localStorage.setItem("dsh-has-session", "1");
          await routeAuthenticatedUser(data.user);
          if (active) finishBoot();
          return;
        }
        window.localStorage.removeItem("dsh-has-session");
        setIsAdmin(false);
        setUserLabel("");
        setScreen("welcome");
        finishBoot();
      } catch (error: unknown) {
        logSupabaseError("auth.getUser", error);
        // Do not clear an existing session hint on transient errors.
        if (!hasCachedSessionHint) {
          setIsAdmin(false);
          setUserLabel("");
          setScreen("welcome");
        }
        finishBoot();
      }

      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        if (!active) return;
        if (event === "SIGNED_OUT") {
          window.localStorage.removeItem("dsh-has-session");
          setIsAdmin(false);
          setUserLabel("");
          setScreen("welcome");
          setBooting(false);
        } else if ((event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") && session?.user) {
          window.localStorage.setItem("dsh-has-session", "1");
          void routeAuthenticatedUser(session.user).finally(() => { if (active) setBooting(false); });
        }
      });
      subscription = data.subscription;
    };

    void run();

    return () => {
      active = false;
      if (maxBootTimer !== null) window.clearTimeout(maxBootTimer);
      subscription?.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const t = copy[language];

  function getSupabaseClient() {
    if (!isSupabaseConfigured()) {
      setError("Authentication is not configured. Add the Supabase URL and publishable key.");
      return null;
    }
    return createClient();
  }

  async function routeAuthenticatedUser(user: User) {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    setUserLabel(user.user_metadata?.full_name || user.email || user.phone || "Account");
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("workspace_mode, role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (profileError) {
      logSupabaseError("profiles.loadWorkspaceMode", profileError);
      // Keep valid session on dashboard using local fallback; do not show false auth error.
      setIsAdmin(false);
      setAppMode(readStoredMode());
      setScreen("dashboard");
      return;
    }

    let savedWorkspaceMode = profile?.workspace_mode ?? null;
    setIsAdmin(((profile as { role?: string | null } | null)?.role ?? null) === "admin");
    if (!profile) {
      const { error: createProfileError } = await supabase
        .from("profiles")
        .upsert({ user_id: user.id, workspace_mode: null }, { onConflict: "user_id", ignoreDuplicates: true });
      if (createProfileError) {
        logSupabaseError("profiles.create", createProfileError);
        setAppMode(readStoredMode());
        setScreen("dashboard");
        return;
      }
      const { data: createdProfile, error: reloadProfileError } = await supabase
        .from("profiles")
        .select("workspace_mode, role")
        .eq("user_id", user.id)
        .maybeSingle();
      if (reloadProfileError) {
        logSupabaseError("profiles.reloadWorkspaceMode", reloadProfileError);
        setAppMode(readStoredMode());
        setScreen("dashboard");
        return;
      }
      savedWorkspaceMode = createdProfile?.workspace_mode ?? null;
      setIsAdmin(((createdProfile as { role?: string | null } | null)?.role ?? null) === "admin");
    }

    const workspaceMode = savedWorkspaceMode;
    if (workspaceMode === "personal" || workspaceMode === "business" || workspaceMode === "both") {
      setAppMode(workspaceMode);
      window.localStorage.setItem("dsh-mode", workspaceMode);
      setScreen("dashboard");
    } else {
      setAppMode("personal");
      setScreen("modes");
    }
  }

  useEffect(() => {
    if (screen !== "dashboard") return;
    if (appMode === "personal") return;
    if (businessId) return;
    if (!isSupabaseConfigured()) return;
    let active = true;
    void (async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase.from("businesses").select("id").order("created_at", { ascending: true }).limit(1);
        if (!active || error || !data?.[0]?.id) return;
        setBusinessId(data[0].id);
      } catch (err) {
        logSupabaseError("businesses.loadDefault", err);
      }
    })();
    return () => { active = false; };
  }, [screen, appMode, businessId]);

  async function saveWorkspaceMode(mode: AppMode) {
    if (workspaceBusy) return false;
    if (mode !== "personal" && mode !== "business" && mode !== "both") {
      setError("Invalid workspace mode.");
      return false;
    }

    const supabase = getSupabaseClient();
    if (!supabase) return false;

    setWorkspaceBusy(true);
    setError("");
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) {
        logSupabaseError("auth.getUserForWorkspaceSave", userError);
        setError("Could not save workspace settings. Please try again.");
        return false;
      }
      if (!user) {
        setError("Please sign in again to save workspace settings.");
        setScreen("auth");
        return false;
      }

      const profilePayload = {
        user_id: user.id,
        workspace_mode: mode,
        language,
        updated_at: new Date().toISOString(),
      };

      const { error: saveError } = await supabase
        .from("profiles")
        .upsert(profilePayload, { onConflict: "user_id" });
      if (saveError) {
        logSupabaseError("profiles.saveWorkspaceMode", saveError);
        setError("Could not save workspace settings. Please try again.");
        return false;
      }

      setAppMode(mode);
      setError("");
      if (screen === "modes") setScreen("dashboard");
      return true;
    } catch (saveError) {
      logSupabaseError("profiles.saveWorkspaceMode.unexpected", saveError);
      setError("Could not save workspace settings. Please try again.");
      return false;
    } finally {
      setWorkspaceBusy(false);
    }
  }

  async function requestOtp() {
    if (authMode === "signup" && name.trim().length < 2) {
      setError(language === "hi" ? "पूरा नाम दर्ज करें।" : language === "mr" ? "पूर्ण नाव टाका." : "Enter your full name.");
      return;
    }
    if (!/^\d{10}$/.test(phone)) {
      setError(language === "hi" ? "10 अंकों का सही मोबाइल नंबर दर्ज करें।" : language === "mr" ? "10 अंकी योग्य मोबाइल नंबर टाका." : "Enter a valid 10-digit mobile number.");
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setAuthBusy(true);
    const { error: authError } = await supabase.auth.signInWithOtp({
      phone: `+91${phone}`,
      options: authMode === "signup"
        ? { data: { full_name: name.trim() }, shouldCreateUser: true }
        : { shouldCreateUser: false },
    });
    setAuthBusy(false);
    if (authError) {
      logSupabaseError("auth.signInWithOtp", authError);
      setError(authError.message);
      return;
    }
    setError("");
    setNotice("");
    setOtp(["", "", "", "", "", ""]);
    setScreen("otp");
  }

  async function verifyOtp() {
    if (otp.join("").length !== 6) return setError(t.otpErrorLength);
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setAuthBusy(true);
    const { data, error: authError } = await supabase.auth.verifyOtp({ phone: `+91${phone}`, token: otp.join(""), type: "sms" });
    setAuthBusy(false);
    if (authError) {
      logSupabaseError("auth.verifyOtp", authError);
      return setError(authError.message);
    }
    setError("");
    setNotice("");
    if (data.user) await routeAuthenticatedUser(data.user);
  }

  async function submitPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const identity = (phone || email).trim();
    const isEmail = identity.includes("@");
    if (isEmail ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identity) : !/^\d{10}$/.test(identity)) {
      setError("Enter a valid mobile number or email.");
      return;
    }
    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }
    if (authMode === "signup" && name.trim().length < 2) {
      setError("Enter your full name.");
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const credentials = isEmail ? { email: identity } : { phone: `+91${identity}` };
    setAuthBusy(true);
    const result = authMode === "signup"
      ? await supabase.auth.signUp({ ...credentials, password, options: { data: { full_name: name.trim() }, emailRedirectTo: `${window.location.origin}/auth/callback` } })
      : await supabase.auth.signInWithPassword({ ...credentials, password });
    setAuthBusy(false);
    if (result.error) {
      logSupabaseError(authMode === "signup" ? "auth.signUp" : "auth.signInWithPassword", result.error);
      setError(result.error.message);
      return;
    }
    if (authMode === "signup" && !result.data.session) {
      setError("");
      setNotice("Check your email or phone for a confirmation message, then log in.");
      return;
    }
    setError("");
    setNotice("");
    if (result.data.user) await routeAuthenticatedUser(result.data.user);
  }

  async function requestPasswordReset() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Enter your account email to reset your password. Phone accounts can sign in with OTP.");
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setAuthBusy(true);
    try {
      const { error: authError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/auth/update-password`,
      });
      if (authError) {
        logSupabaseError("auth.requestPasswordReset", authError);
        setError(authError.message);
      }
      else {
        setError("");
        setNotice("If an account exists for this email, a password reset link has been sent.");
      }
    } catch (resetError) {
      logSupabaseError("auth.requestPasswordReset", resetError);
      setError("Could not request a password reset. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signInWithGoogle() {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setAuthBusy(true);
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    setAuthBusy(false);
    if (authError) {
      logSupabaseError("auth.signInWithGoogle", authError);
      setError(authError.message);
    }
  }

  function handleOtpPaste(event: React.ClipboardEvent<HTMLDivElement>) {
    const digits = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6).split("");
    if (!digits.length) return;
    event.preventDefault();
    setOtp((current) => current.map((_, index) => digits[index] ?? ""));
  }

  if (booting) {
    return (
      <main className="boot-shell" aria-busy="true" aria-label="Loading">
        <div className="boot-card">
          <span className="brand-mark boot-mark"><Image src="/hisab-mark.svg" alt="Daily Service Hisab" width={44} height={44} priority /></span>
          <strong className="boot-wordmark">Daily Service Hisab</strong>
          <span className="boot-spinner" aria-hidden="true" />
        </div>
      </main>
    );
  }

  if (screen === "dashboard") {
    return (
      <SampleDashboard
        appMode={appMode}
        businessId={businessId}
        entryCopy={entryCopy[language]}
        copy={t}
        greeting={getTimeGreeting(currentHour, language)}
        userLabel={userLabel}
        dashboardTab={dashboardTab}
        notificationsOpen={notificationsOpen}
        error={error}
        language={language}
        isAdmin={isAdmin}
        onTabChange={(tab) => {
          setDashboardTab(tab);
          setNotificationsOpen(false);
        }}
        onNotificationsToggle={() => {
          setNotificationsOpen((value) => !value);
        }}
        
        onSignOut={() => {
          void (async () => {
            const supabase = getSupabaseClient();
            if (!supabase) return;
            window.localStorage.removeItem("dsh-has-session");
            setIsAdmin(false);
            setError("");
            const { error: authError } = await supabase.auth.signOut();
            if (authError) {
              logSupabaseError("auth.signOut", authError);
              setError(authError.message);
            }
            setUserLabel("");
            setScreen("welcome");
          })();
        }}
        onModeChange={(mode) => { void saveWorkspaceMode(mode).then((saved) => { if (saved) setDashboardTab("home"); }); }}
        onLanguageChange={setLanguage}
        onBusinessChange={setBusinessId}
      />
    );
  }

  return (
    <main className={`auth-layout${languageSheetOpen ? " language-sheet-open" : ""}`}>
      <section className="auth-brand">
        <div className="brand brand-large"><span className="brand-mark"><Image src="/hisab-mark.svg" alt="Daily Service Hisab" width={40} height={40} /></span><strong>Daily Service Hisab</strong></div>
        <div className="brand-message">
          <p>{t.brandLine}</p>
          <h1 key={language + screen} className="brand-headline">{(screen === "otp" ? t.otp : screen === "welcome" ? t.title : t.authLogin).split(" ").map((word, index, words) => <span key={`${word}-${index}`} style={{ "--word-index": index } as React.CSSProperties}>{word}{index < words.length - 1 ? " " : ""}</span>)}</h1>
          <div className="brand-proof"><ShieldCheck size={18} /><span>{t.secure}<br /><b>{t.secureDetail}</b></span></div>
        </div>
      </section>

      <section className="auth-panel">
        {screen === "welcome" && <div key="welcome" className="screen-card welcome-card">
          <button key={language} className="language-chip" aria-haspopup="dialog" aria-expanded={languageSheetOpen} aria-label="Choose language" title="Choose language" onClick={() => setLanguageSheetOpen(true)}>{language === "en" ? "EN" : language === "hi" ? "हि" : language === "mr" ? "मरा" : "HIN"}</button>
          <div className="mobile-brand"><span className="brand-mark"><Image src="/hisab-mark.svg" alt="Daily Service Hisab" width={40} height={40} /></span><strong>Hisab</strong></div>
          <div className="welcome-illustration"><span><WalletCards size={31} /></span><span><ReceiptText size={31} /></span><span><BriefcaseBusiness size={31} /></span></div>
          <p className="eyebrow">Daily Service Hisab</p><h1 key={`title-${language}`} className="welcome-headline">{t.title.split(" ").map((word, index, words) => <span key={`${word}-${index}`} style={{ "--word-index": index } as React.CSSProperties}>{word}{index < words.length - 1 ? " " : ""}</span>)}</h1>
          <p key={`welcome-${language}`} className="muted">{t.welcome}</p>
          <button className="primary-button" onClick={() => setScreen("auth")}>{t.start}<ArrowRight size={18} /></button>
          <button className="text-button" onClick={() => { setAuthMode("login"); setScreen("auth"); }}>{t.login}</button>
          {languageSheetOpen && <div className="language-sheet-backdrop" onClick={() => setLanguageSheetOpen(false)}><div className="language-sheet" role="dialog" aria-modal="true" aria-label="Using language" onClick={(event) => event.stopPropagation()}><div className="sheet-grip" /><p>Using language</p>{(["hi", "mr", "en", "hinglish"] as const).map((item) => <button key={item} aria-pressed={language === item} className={language === item ? "selected" : ""} onClick={() => { setLanguage(item); setLanguageSheetOpen(false); }}><span>{item === "hi" ? "हिन्दी" : item === "mr" ? "मराठी" : item === "hinglish" ? "Hinglish" : "English"}</span>{language === item && <Check size={18} />}</button>)}</div></div>}
        </div>}

        {screen === "auth" && <div key="auth" className="screen-card form-card">
          <button className="back-button" onClick={() => setScreen("welcome")} aria-label="Go back"><ArrowLeft size={19} /></button>
          <p className="eyebrow">{authMode === "signup" ? t.createAccount : t.welcomeBack}</p><h1>{authMode === "signup" ? t.authSignup : t.authLogin}</h1>
          {authMode === "signup" && <p className="muted">{t.signupDetail}</p>}
          <div className="method-tabs" role="tablist" aria-label="Login method"><button type="button" role="tab" aria-selected={loginMethod === "otp"} className={loginMethod === "otp" ? "active" : ""} onClick={() => setLoginMethod("otp")}>OTP</button><button type="button" role="tab" aria-selected={loginMethod === "password"} className={loginMethod === "password" ? "active" : ""} onClick={() => setLoginMethod("password")}>Password</button></div>
          {loginMethod === "otp" ? <form onSubmit={(event) => { event.preventDefault(); void requestOtp(); }}>
            <label>{t.mobile}</label><div className="phone-input"><span>+91</span><input aria-label={t.mobile} inputMode="tel" autoComplete="tel-national" value={phone} onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="98765 43210" /></div>
            {authMode === "signup" && <><label>{t.name}</label><input className="text-input" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder={t.name} /></>}
            <button className="primary-button" type="submit">{t.continue}<ArrowRight size={18} /></button>
          </form> : <form onSubmit={submitPassword}>
            {authMode === "signup" && <><label>{t.name}</label><input className="text-input" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder={t.name} /></>}
            <label>{t.mobileEmail}</label><input className="text-input" autoComplete="username" value={phone || email} onChange={(event) => { const value = event.target.value; if (value.includes("@")) { setEmail(value); setPhone(""); } else { setPhone(value.replace(/\D/g, "").slice(0, 10)); setEmail(""); } }} placeholder="98765 43210" />
            <label>{t.password}</label><div className="password-input"><input type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder={t.password} /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff /> : <Eye />}</button></div>
            <button className="text-button forgot" type="button" disabled={authBusy} onClick={() => void requestPasswordReset()}>{t.forgot}</button>
            <button className="primary-button" type="submit" disabled={authBusy}>{authMode === "signup" ? t.createAccount : t.authLogin}<ArrowRight size={18} /></button>
          </form>}
          {error && <p className="error-message" role="alert">{error}</p>}
          {notice && <p className="muted" role="status">{notice}</p>}
          <div className="social-divider"><span>or</span></div>
          <button className="google-button" type="button" disabled={authBusy} onClick={() => void signInWithGoogle()}><svg className="google-mark" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.4Z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.9-1.8-5.7-4.2H3V16c1.6 3.6 5.2 6 9 6Z"/><path fill="#FBBC05" d="M6.3 13.9a6 6 0 0 1 0-3.8V7.6H3a10 10 0 0 0 0 8.8l3.3-2.5Z"/><path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.8A9.7 9.7 0 0 0 12 2a10 10 0 0 0-9 5.6l3.3 2.5A5.9 5.9 0 0 1 12 5.9Z"/></svg><span>{t.google}</span></button>
          <button className="text-button create-account-link" onClick={() => { setError(""); setAuthMode(authMode === "login" ? "signup" : "login"); }}>{authMode === "login" ? t.newAccount : t.loginExisting}</button>
        </div>}

        {screen === "otp" && <div key="otp" className="screen-card form-card">
          <button className="back-button" onClick={() => setScreen("auth")} aria-label="Go back"><ArrowLeft size={19} /></button>
          <div className="otp-icon"><MessageSquareText size={24} /></div><p className="eyebrow">{t.phoneVerification}</p><h1>{t.otp}</h1>
          <p className="muted">{t.otpSent.replace("{{phone}}", phone.replace(/(\d{5})(\d{5})/, "$1 $2"))}</p>
          <div className="otp-inputs" onPaste={handleOtpPaste} role="group" aria-label={t.otp}>{otp.map((digit, index) => <input key={index} aria-label={`OTP digit ${index + 1}`} inputMode="numeric" maxLength={1} value={digit} onChange={(event) => { const next = [...otp]; next[index] = event.target.value.replace(/\D/g, ""); setOtp(next); if (event.target.value && index < 5) (event.target.nextElementSibling as HTMLInputElement)?.focus(); }} />)}</div>
          {error && <p className="error-message" role="alert">{error}</p>}
          <button className="primary-button" disabled={authBusy} onClick={() => void verifyOtp()}>{authBusy ? "Verifying..." : t.verify}<ArrowRight size={18} /></button>
          <button className="text-button resend" disabled={authBusy} onClick={() => void requestOtp()}>{t.resend}</button>
        </div>}

        {screen === "modes" && <div key="modes" className="screen-card mode-card">
          <p className="eyebrow">{t.chooseWorkspace}</p><h1>{t.chooseMode}</h1><p className="muted">{t.modeHint}</p>
          <div className="mode-options">
            <button aria-pressed={appMode === "personal"} className={appMode === "personal" ? "selected" : ""} disabled={workspaceBusy} onClick={() => { setError(""); setAppMode("personal"); }}><span><UserRound /></span><span><strong>{t.personal}</strong><small>{t.personalDetail}</small></span>{appMode === "personal" && <Check />}</button>
            <button aria-pressed={appMode === "business"} className={appMode === "business" ? "selected" : ""} disabled={workspaceBusy} onClick={() => { setError(""); setAppMode("business"); }}><span><BriefcaseBusiness /></span><span><strong>{t.business}</strong><small>{t.businessDetail}</small></span>{appMode === "business" && <Check />}</button>
            <button aria-pressed={appMode === "both"} className={appMode === "both" ? "selected" : ""} disabled={workspaceBusy} onClick={() => { setError(""); setAppMode("both"); }}><span><Smartphone /></span><span><strong>{t.both}</strong><small>{t.bothDetail}</small></span>{appMode === "both" && <Check />}</button>
          </div>
          {error && <p className="error-message" role="alert">{error}</p>}
          <button className="primary-button" disabled={workspaceBusy} onClick={() => void saveWorkspaceMode(appMode)}>{workspaceBusy ? "Saving..." : t.openWorkspace}<ArrowRight size={18} /></button>
        </div>}
      </section>
    </main>
  );
}

