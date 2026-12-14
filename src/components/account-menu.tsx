"use client";

import { useRef, useState } from "react";
import { Check, LogOut, Mail, ShieldCheck, UserRound, X } from "lucide-react";
import { useProject } from "@/components/project-store";
import { ApiError, logoutApi, requestMagicLink } from "@/lib/api";

export function AccountMenu() {
  const { state } = useProject();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [devLink, setDevLink] = useState<string | null>(null);

  const close = () => {
    dialogRef.current?.close();
    setError(null);
    setSent(false);
    setDevLink(null);
  };

  const open = () => {
    setEmail(state.user?.email ?? "");
    setError(null);
    setSent(false);
    setDevLink(null);
    dialogRef.current?.showModal();
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await requestMagicLink(email);
      setSent(true);
      setDevLink(result.devLink ?? null);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The sign-in link could not be requested.");
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    setBusy(true);
    try {
      await logoutApi();
      window.location.reload();
    } catch {
      setError("Signing out failed. Try again.");
      setBusy(false);
    }
  };

  const signedIn = state.user && !state.user.isGuest;

  return (
    <>
      <button type="button" className="toolbar-button account-trigger" aria-label={signedIn ? "Account" : "Save with email"} onClick={open}>
        {signedIn ? <ShieldCheck size={16} /> : <UserRound size={16} />}
        <span>{signedIn ? "Account" : "Save work"}</span>
      </button>
      <dialog ref={dialogRef} className="version-dialog account-dialog" aria-labelledby="account-title" onClick={(event) => { if (event.target === dialogRef.current) close(); }}>
        <div className="version-dialog__inner">
          <div className="version-dialog__heading">
            <div>
              <span className="eyebrow">{signedIn ? "Your account" : "Guest workspace"}</span>
              <h2 id="account-title">{signedIn ? "Your work is saved." : "Keep this house."}</h2>
            </div>
            <button type="button" className="icon-button" aria-label="Close account" onClick={close}><X size={18} /></button>
          </div>

          {signedIn ? (
            <div className="account-summary">
              <div className="account-summary__email"><Mail size={17} /><div><strong>{state.user?.email}</strong><span>Magic-link account · project saved to this server</span></div></div>
              <p>Your guest project was claimed when you signed in. Signing out removes this browser’s access and starts a new guest workspace.</p>
              <button type="button" className="button button--secondary" disabled={busy} onClick={signOut}><LogOut size={16} /> Sign out</button>
              {error && <p className="form-error" role="alert">{error}</p>}
            </div>
          ) : sent ? (
            <div className="account-summary">
              <div className="account-summary__email"><Check size={17} /><div><strong>Sign-in link ready</strong><span>It expires in 15 minutes and works once.</span></div></div>
              {devLink ? (
                <>
                  <p>Email delivery is not configured on this development server, so the link is shown here instead.</p>
                  <a className="button button--primary" href={devLink}>Open sign-in link</a>
                </>
              ) : (
                <p>Check <strong>{email}</strong> and open the link on this device. Your guest project will come with you.</p>
              )}
              <button type="button" className="button button--text" onClick={() => { setSent(false); setDevLink(null); }}>Use a different email</button>
            </div>
          ) : (
            <form className="account-form" onSubmit={submit}>
              <p>Add your email to save this project beyond this browser and to keep access when you return. No password.</p>
              <label className="field">
                <span>Email address</span>
                <input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
              </label>
              <button type="submit" className="button button--primary" disabled={busy || !email.trim()}>
                <Mail size={16} /> {busy ? "Preparing link…" : "Email me a sign-in link"}
              </button>
              {error && <p className="form-error" role="alert">{error}</p>}
              <p className="field-hint">We only use this email for access. It is not marketing lead capture.</p>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
