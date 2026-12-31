"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const SESSION_DURATION_MS = 5 * 60 * 60 * 1000;

export function SessionGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  const expire = useCallback(() => {
    localStorage.removeItem("nexus_token");
    localStorage.removeItem("nexus_login_at");
    // Keep private drafts in the mounted editor during reauthentication.
    // Only a successful response from the normal login endpoint unlocks it.
    if (locked || !window.dispatchEvent(new Event("nexus:can-leave", { cancelable: true }))) {
      setLocked(true);
    } else {
      router.replace("/login");
    }
  }, [locked, router]);

  useEffect(() => {
    if (locked) {
      const prompt = dialog.current!;
      prompt.showModal();
      return () => prompt.close();
    }
    function check() {
      const since = Number(localStorage.getItem("nexus_login_at"));
      if (!localStorage.getItem("nexus_token") || !since || Date.now() - since >= SESSION_DURATION_MS)
        expire();
    }
    const interval = setInterval(check, 30_000);
    const events = ["click", "keydown", "focus", "pageshow", "storage"];
    events.forEach((event) => window.addEventListener(event, check, true));
    window.addEventListener("nexus:unauthorized", expire);
    check();
    return () => {
      clearInterval(interval);
      events.forEach((event) => window.removeEventListener(event, check, true));
      window.removeEventListener("nexus:unauthorized", expire);
    };
  }, [expire, locked]);

  async function unlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    setBusy(true);
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = await response.json();
      if (!response.ok || !result.success || !result.token) {
        setError(result.error || "Sign-in failed");
        return;
      }
      localStorage.setItem("nexus_token", result.token);
      localStorage.setItem("nexus_login_at", String(Date.now()));
      setError("");
      setLocked(false);
    } catch {
      setError("Could not sign in. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div hidden={locked}>{children}</div>
      {locked && (
        <dialog
          ref={dialog}
          onCancel={(e) => e.preventDefault()}
          aria-labelledby="session-title"
          className="m-auto max-w-sm w-[92vw] p-6 bg-surface text-text rounded-xl backdrop:bg-bg"
        >
          <form onSubmit={unlock} className="flex flex-col gap-4">
            <h1 className="text-xl font-semibold" id="session-title">
              Session expired
            </h1>
            <p>Sign in to return to your unsaved edits. Keep this page open until you save them.</p>
            <label>
              Passphrase
              <input
                name="password"
                required
                type="password"
                autoComplete="current-password"
                autoFocus
                className="block mt-2 w-full p-3 bg-bg border rounded-lg"
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="rounded-lg p-3 bg-blue-700 text-white">
              Sign in
            </button>
          </form>
        </dialog>
      )}
    </>
  );
}
