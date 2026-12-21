"use client";

import { useEffect } from "react";
import Link from "next/link";

type AdminAccessDeniedProps = {
  reason: string;
  details?: string;
  userId?: string | null;
  email?: string | null;
};

export default function AdminAccessDenied({ reason, details, userId, email }: AdminAccessDeniedProps) {
  useEffect(() => {
    console.error("[Daily Service Hisab] admin.accessDenied", {
      reason,
      details: details ?? null,
      userId: userId ?? null,
      email: email ?? null,
    });
  }, [reason, details, userId, email]);

  return (
    <main className="admin-access-denied">
      <div className="admin-access-denied-card" role="alert">
        <p className="admin-access-denied-eyebrow">Admin access</p>
        <h1>Access Denied</h1>
        <p className="admin-access-denied-reason">{reason}</p>
        {details ? <pre className="admin-access-denied-details">{details}</pre> : null}
        <dl className="admin-access-denied-meta">
          <div>
            <dt>Signed-in email</dt>
            <dd>{email || "Not available"}</dd>
          </div>
          <div>
            <dt>User ID</dt>
            <dd>{userId || "Not available"}</dd>
          </div>
        </dl>
        <div className="admin-access-denied-actions">
          <Link className="admin-primary-button" href="/">Go to home / sign in</Link>
        </div>
      </div>
    </main>
  );
}
