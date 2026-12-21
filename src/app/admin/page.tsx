import { Suspense } from "react";
import { connection } from "next/server";
import AdminPanel from "@/app/admin/AdminPanel";
import AdminAccessDenied from "@/app/admin/AdminAccessDenied";
import { isConfiguredAdmin } from "@/lib/admin-auth";
import { createClient } from "@/lib/supabase/server";

export default function AdminPage() {
  return (
    <Suspense fallback={<main className="admin-checking"><span className="admin-checking-spinner" aria-hidden="true" />Checking admin access...</main>}>
      <AdminAccess />
    </Suspense>
  );
}

function formatError(error: unknown): string {
  if (error && typeof error === "object") {
    const details = error as { code?: unknown; message?: unknown; details?: unknown; hint?: unknown };
    const parts = [
      typeof details.code === "string" && details.code ? `code=${details.code}` : null,
      typeof details.message === "string" && details.message ? `message=${details.message}` : null,
      typeof details.details === "string" && details.details ? `details=${details.details}` : null,
      typeof details.hint === "string" && details.hint ? `hint=${details.hint}` : null,
    ].filter(Boolean);
    if (parts.length > 0) return parts.join("\n");
  }
  if (error instanceof Error) return error.message;
  return String(error);
}

async function AdminAccess() {
  await connection();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    const reason = "Admin access is not configured on the server (missing Supabase environment variables).";
    console.error("[Daily Service Hisab] admin.config", { reason: "missing_supabase_env" });
    return <AdminAccessDenied reason={reason} details="NEXT_PUBLIC_SUPABASE_URL and/or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing." />;
  }

  const configuredAdminEmail = process.env.ADMIN_EMAIL;
  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError) {
    console.error("[Daily Service Hisab] admin.getUser", { code: authError.code ?? "UNKNOWN", message: authError.message });
    return <AdminAccessDenied reason="Could not verify your sign-in session." details={formatError(authError)} />;
  }

  if (!user) {
    console.error("[Daily Service Hisab] admin.accessDenied", { reason: "not_signed_in" });
    return <AdminAccessDenied reason="You are not signed in. Sign in with the configured admin account, then open /admin again." />;
  }

  if (!isConfiguredAdmin(user.email, configuredAdminEmail)) {
    console.error("[Daily Service Hisab] admin.accessDenied", {
      reason: "email_not_configured_admin",
      userId: user.id,
      email: user.email ?? null,
    });
    const configured = configuredAdminEmail?.trim() ? "a configured admin email" : "no ADMIN_EMAIL value (server env is missing)";
    return (
      <AdminAccessDenied
        reason={`Signed-in email is not the configured admin email.`}
        details={`Signed in as: ${user.email ?? "(no email)"}\nServer has ${configured}.\nAccess requires the signed-in email to match ADMIN_EMAIL.`}
        userId={user.id}
        email={user.email ?? null}
      />
    );
  }

  // Fresh DB read (no cached session role): fetch the profile row by user_id.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("user_id, role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("[Daily Service Hisab] admin.profileRole", { code: profileError.code ?? "UNKNOWN", message: profileError.message });
    return (
      <AdminAccessDenied
        reason="Could not load your profile role from the database."
        details={formatError(profileError)}
        userId={user.id}
        email={user.email ?? null}
      />
    );
  }

  if (!profile) {
    console.error("[Daily Service Hisab] admin.accessDenied", { reason: "profile_not_found", userId: user.id });
    return (
      <AdminAccessDenied
        reason={`No profile row was found for this user.`}
        details={`user_id: ${user.id}\nExpected a row in public.profiles with user_id = this user and role = 'admin'.\nRun docs/admin-panel-supabase.sql on the same Supabase project used by this deployment.`}
        userId={user.id}
        email={user.email ?? null}
      />
    );
  }

  if (profile.role !== "admin") {
    console.error("[Daily Service Hisab] admin.accessDenied", { reason: "role_not_admin", userId: user.id, role: profile.role });
    return (
      <AdminAccessDenied
        reason={`Your profile role is not admin.`}
        details={`user_id: ${user.id}\nprofiles.role: '${profile.role}' (required: 'admin')\nUpdate the role via docs/admin-panel-supabase.sql / admin provisioning for the configured admin account.`}
        userId={user.id}
        email={user.email ?? null}
      />
    );
  }

  return <AdminPanel adminUserId={user.id} adminEmail={user.email ?? ""} />;
}
