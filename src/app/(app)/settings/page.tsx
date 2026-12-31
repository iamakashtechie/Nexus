"use client";

import { useEffect, useState } from "react";
import {
  Archive,
  ArrowLeft,
  Check,
  ChevronRight,
  ExternalLink,
  Globe,
  Laptop,
  LogOut,
  RefreshCw,
  Save,
  ShieldCheck,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useTheme } from "@/components/ui/ThemeProvider";
import { useDownload } from "@/hooks/useDownload";
import { useController } from "@/components/workspace/WorkspaceProvider";
import { Dialog } from "@/components/workspace/Controls";
import type { Startup } from "@/lib/workspace";
import "./settings.css";

export default function SettingsPage() {
  const w = useController();
  const { notes, prefs } = w;
  const { theme, setTheme } = useTheme();
  const { downloadFile } = useDownload();
  const router = useRouter();
  const [clear, setClear] = useState(false);
  const dirty = Object.keys(notes.snapshots).filter((id) => notes.status(id) !== "saved");
  useEffect(() => {
    document.title = "Settings · Nexus";
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || w.busy || document.querySelector("dialog[open]")) return;
      if (e.key === "Escape" || e.key === "Backspace") {
        e.preventDefault();
        if (!e.repeat) w.leaveSettings();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [w]);

  return (
    <div className="nx nx-preferences">
      <header>
        <div>
          <button onClick={w.leaveSettings} aria-label="Back to workspace">
            <ArrowLeft />
          </button>
          <h1>Settings</h1>
        </div>
      </header>
      <main inert={w.busy}>
        <fieldset>
          <legend>Appearance</legend>
          <div className="nx-schemes">
            {(["system", "light", "dark", "claude"] as const).map((value) => (
              <label key={value} data-theme={value}>
                <input type="radio" name="theme" checked={theme === value} onChange={() => setTheme(value)} />
                <span className="nx-swatch" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span>
                  {value[0].toUpperCase() + value.slice(1)}
                  {value === theme && <Check size={15} />}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <section>
          <h2>Workspace</h2>
          <div>
            <label className="nx-startup">
              <Laptop />
              <span>On desktop startup</span>
              <select
                value={prefs.startup}
                disabled={!w.ready}
                onChange={(e) => w.setPrefs({ ...prefs, startup: e.target.value as Startup })}
              >
                <option value="fresh">Start fresh in Library</option>
                <option value="restore">Restore tabs with Library active</option>
                <option value="resume">Resume where I left off</option>
              </select>
            </label>
            <label>
              <Save />
              <span>
                Auto-save notes<small>Applies to this session.</small>
              </span>
              <input
                type="checkbox"
                aria-label="Auto-save notes this session"
                checked={notes.autoSaveEnabled}
                onChange={(e) => notes.setAutoSaveEnabled(e.target.checked)}
              />
            </label>
            <label>
              <ShieldCheck />
              <span>
                Draft recovery
                <small>
                  Keep unsaved edits in this browser for up to seven days, even after logout. Turn this off on
                  shared devices.
                </small>
              </span>
              <input
                type="checkbox"
                aria-label="Recover unsaved drafts on this device"
                disabled={!w.ready}
                checked={notes.recovery.enabled}
                onChange={(e) => (e.target.checked ? void notes.configureRecovery(true) : setClear(true))}
              />
            </label>
            {notes.recovery.error && (
              <p role="alert">Local draft storage is unavailable. Save edits before leaving.</p>
            )}
            {w.error && <p role="alert">Library unavailable. Refresh to load your workspace preferences.</p>}
          </div>
        </section>
        <section aria-labelledby="mcp-setup">
          <h2 id="mcp-setup">MCP setup instructions</h2>
          <small className="nx-guide-note">
            These official guides cover Model Context Protocol (MCP) setup in compatible apps. Nexus
            doesn’t support MCP connections yet.
          </small>
          <div>
            <a
              href="https://modelcontextprotocol.io/docs/develop/connect-local-servers"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Laptop />
              Connect to a local MCP server
              <span className="sr-only"> (opens in a new tab)</span>
              <ExternalLink />
            </a>
            <a
              href="https://modelcontextprotocol.io/docs/develop/connect-remote-servers"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Globe />
              Connect to a remote MCP server
              <span className="sr-only"> (opens in a new tab)</span>
              <ExternalLink />
            </a>
          </div>
        </section>
        <section>
          <h2>Library and account</h2>
          <div>
            <button
              onClick={() =>
                void w.guard(dirty, async () => {
                  try {
                    await downloadFile("/api/notes/download", "nexus-backup.zip", "Download started");
                  } catch {
                    toast.error("Could not download file");
                  }
                })
              }
            >
              <Archive />
              Download all notes
              <ChevronRight />
            </button>
            <button onClick={() => void w.guard(dirty, () => window.location.reload())}>
              <RefreshCw />
              Refresh library
              <ChevronRight />
            </button>
            <button
              className="nx-danger"
              onClick={() =>
                void w.guard(dirty, async () => {
                  try {
                    await fetch("/api/auth/logout", { method: "POST" });
                  } finally {
                    localStorage.removeItem("nexus_token");
                    localStorage.removeItem("nexus_login_at");
                    router.replace("/login");
                  }
                })
              }
            >
              <LogOut />
              Log out
            </button>
          </div>
        </section>
      </main>
      {clear && (
        <Dialog title="Turn off draft recovery?" cancel={() => setClear(false)}>
          <p>
            This erases all Nexus draft backups on this browser, including any from other windows. Open notes
            stay in memory.
          </p>
          <button
            className="nx-danger"
            onClick={() => {
              void notes.configureRecovery(false);
              setClear(false);
            }}
          >
            Erase backups and turn off
          </button>
          <button onClick={() => setClear(false)}>Cancel</button>
        </Dialog>
      )}
    </div>
  );
}
