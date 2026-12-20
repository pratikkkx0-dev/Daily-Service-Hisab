import { Suspense } from "react";
import { redirect } from "next/navigation";
import AdminPanel from "@/app/admin/AdminPanel";
import { isConfiguredAdmin } from "@/lib/admin-auth";
import { createClient } from "@/lib/supabase/server";

export default function AdminPage() {
  return (
    <Suspense fallback={<main className="admin-checking">Checking admin access...</main>}>
      <AdminAccess />
    </Suspense>
  );
}

async function AdminAccess() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    console.error("[Daily Service Hisab] admin.config", { reason: "missing_supabase_env" });
    redirect("/");
  }

  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user || !isConfiguredAdmin(user.email, process.env.ADMIN_EMAIL)) {
    if (authError) console.error("[Daily Service Hisab] admin.getUser", { code: authError.code ?? "UNKNOWN", message: authError.message });
    if (!authError && user && !isConfiguredAdmin(user.email, process.env.ADMIN_EMAIL)) {
      console.error("[Daily Service Hisab] admin.accessDenied", { reason: "email_not_configured_admin", email: user.email ?? null });
    }
    redirect("/");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || profile?.role !== "admin") {
    if (error) console.error("[Daily Service Hisab] admin.profileRole", { code: error.code ?? "UNKNOWN", message: error.message });
    else console.error("[Daily Service Hisab] admin.accessDenied", { reason: "role_not_admin", userId: user.id });
    redirect("/");
  }

  return <AdminPanel adminUserId={user.id} adminEmail={user.email ?? ""} />;
}