import Link from "next/link";

export default function AuthErrorPage() {
  return (
    <main className="auth-layout">
      <section className="auth-panel">
        <div className="screen-card form-card">
          <p className="eyebrow">Sign-in error</p>
          <h1>Sign-in could not be completed</h1>
          <p className="muted">Return to the sign-in page and try again.</p>
          <Link className="primary-button" href="/">Return to sign in</Link>
        </div>
      </section>
    </main>
  );
}