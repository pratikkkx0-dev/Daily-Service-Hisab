"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { logSupabaseError } from "@/lib/supabase/log-error";
import type { Business, BusinessMember, BusinessRole } from "@/lib/supabase/database.types";

type Language = "en" | "hi" | "mr" | "hinglish";
type Props = { language: Language; businessId: string | null; onBusinessChange: (businessId: string | null) => void };
const text = {
  en: { title: "Business workspace", create: "Create business", switch: "Active business", name: "Business name", save: "Create", members: "Members & roles", email: "Existing user email", role: "Role", add: "Add / update member", owner: "Owner", admin: "Admin", accountant: "Accountant", staff: "Staff", viewer: "Viewer", empty: "Create a business to invite members.", error: "Could not update the business workspace.", remove: "Remove" },
  hi: { title: "बिज़नेस वर्कस्पेस", create: "बिज़नेस बनाएँ", switch: "सक्रिय बिज़नेस", name: "बिज़नेस नाम", save: "बनाएँ", members: "सदस्य और भूमिकाएँ", email: "मौजूदा यूज़र का ईमेल", role: "भूमिका", add: "सदस्य जोड़ें / बदलें", owner: "मालिक", admin: "एडमिन", accountant: "अकाउंटेंट", staff: "स्टाफ", viewer: "दर्शक", empty: "सदस्य जोड़ने के लिए बिज़नेस बनाएँ।", error: "बिज़नेस अपडेट नहीं हो सका।", remove: "हटाएँ" },
  mr: { title: "बिझनेस वर्कस्पेस", create: "बिझनेस तयार करा", switch: "सक्रिय बिझनेस", name: "बिझनेस नाव", save: "तयार करा", members: "सदस्य आणि भूमिका", email: "विद्यमान यूजरचा ईमेल", role: "भूमिका", add: "सदस्य जोडा / बदला", owner: "मालक", admin: "अॅडमिन", accountant: "अकाउंटंट", staff: "स्टाफ", viewer: "दर्शक", empty: "सदस्य जोडण्यासाठी बिझनेस तयार करा.", error: "बिझनेस अपडेट झाला नाही.", remove: "हटवा" },
  hinglish: { title: "Business workspace", create: "Business banayein", switch: "Active business", name: "Business name", save: "Create", members: "Members & roles", email: "Existing user email", role: "Role", add: "Member add/update", owner: "Owner", admin: "Admin", accountant: "Accountant", staff: "Staff", viewer: "Viewer", empty: "Members add karne ke liye business banao.", error: "Business update nahi hua.", remove: "Remove" },
} as const;

const roles: Exclude<BusinessRole, "owner">[] = ["admin", "accountant", "staff", "viewer"];

export default function BusinessWorkspacePanel({ language, businessId, onBusinessChange }: Props) {
  const copy = text[language];
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [members, setMembers] = useState<BusinessMember[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Exclude<BusinessRole, "owner">>("staff");
  const [error, setError] = useState("");

  const loadBusinesses = useCallback(async () => {
    const result = await createClient().from("businesses").select("*").order("created_at", { ascending: true });
    if (result.error) {
      logSupabaseError("businesses.load", result.error);
      throw result.error;
    }
    setBusinesses(result.data ?? []);
    if (!businessId && result.data?.[0]) onBusinessChange(result.data[0].id);
  }, [businessId, onBusinessChange]);

  const loadMembers = useCallback(async () => {
    if (!businessId) { setMembers([]); return; }
    const result = await createClient().rpc("get_business_members", { p_business_id: businessId });
    if (result.error) {
      logSupabaseError("business_members.load", result.error);
      throw result.error;
    }
    setMembers((result.data ?? []) as BusinessMember[]);
  }, [businessId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void Promise.all([loadBusinesses(), loadMembers()]).catch(() => setError(copy.error)); }, 0);
    return () => window.clearTimeout(timer);
  }, [copy.error, loadBusinesses, loadMembers]);

  async function createBusiness(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    try {
      const result = await createClient().rpc("create_business", { business_name: name.trim() });
      if (result.error) throw result.error;
      setName(""); onBusinessChange(result.data); await loadBusinesses(); await loadMembers();
    } catch (createError) {
      logSupabaseError("businesses.create", createError);
      setError(copy.error);
    }
  }

  async function addMember(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!businessId || !email.trim()) return;
    try {
      const result = await createClient().rpc("add_business_member_by_email", { p_business_id: businessId, p_email: email.trim(), p_role: role });
      if (result.error) throw result.error;
      setEmail(""); await loadMembers();
    } catch (addMemberError) {
      logSupabaseError("business_members.add", addMemberError);
      setError(copy.error);
    }
  }

  async function changeRole(userId: string, nextRole: Exclude<BusinessRole, "owner">) {
    if (!businessId) return;
    try { const result = await createClient().rpc("update_business_member_role", { p_business_id: businessId, p_user_id: userId, p_role: nextRole }); if (result.error) throw result.error; await loadMembers(); } catch (changeRoleError) { logSupabaseError("business_members.changeRole", changeRoleError); setError(copy.error); }
  }

  async function removeMember(userId: string) {
    if (!businessId || !window.confirm(`${copy.remove}?`)) return;
    try { const result = await createClient().rpc("remove_business_member", { p_business_id: businessId, p_user_id: userId }); if (result.error) throw result.error; await loadMembers(); } catch (removeMemberError) { logSupabaseError("business_members.remove", removeMemberError); setError(copy.error); }
  }

  return <section className="settings-group business-workspace-panel"><strong>{copy.title}</strong>{error && <p className="error-message" role="alert">{error}</p>}<label>{copy.switch}<select value={businessId ?? ""} onChange={(event) => onBusinessChange(event.target.value || null)}><option value="">{copy.empty}</option>{businesses.map((business) => <option key={business.id} value={business.id}>{business.name}</option>)}</select></label><form className="workspace-inline-form" onSubmit={createBusiness}><input aria-label={copy.name} placeholder={copy.name} value={name} onChange={(event) => setName(event.target.value)} /><button type="submit" className="entry-add-button">{copy.create}</button></form>{businessId && <><strong>{copy.members}</strong><form className="workspace-inline-form" onSubmit={addMember}><input type="email" required aria-label={copy.email} placeholder={copy.email} value={email} onChange={(event) => setEmail(event.target.value)} /><select aria-label={copy.role} value={role} onChange={(event) => setRole(event.target.value as Exclude<BusinessRole, "owner">)}>{roles.map((value) => <option key={value} value={value}>{copy[value]}</option>)}</select><button type="submit" className="entry-add-button">{copy.add}</button></form><div className="workspace-member-list">{members.map((member) => <div className="workspace-member" key={member.id}><span><strong>{member.email || member.user_id}</strong><small>{copy[member.role]}</small></span>{member.role !== "owner" && <span><select value={member.role} onChange={(event) => void changeRole(member.user_id, event.target.value as Exclude<BusinessRole, "owner">)} aria-label={copy.role}><option value="admin">{copy.admin}</option><option value="accountant">{copy.accountant}</option><option value="staff">{copy.staff}</option><option value="viewer">{copy.viewer}</option></select><button type="button" className="text-button" onClick={() => void removeMember(member.user_id)}>{copy.remove}</button></span>}</div>)}</div></>}</section>;
}
