"use client";

import { AlertTriangle, Check, Cloud, CloudOff, LoaderCircle } from "lucide-react";
import { useProject } from "@/components/project-store";

export function SyncStatus() {
  const { state, retrySync, reloadProject } = useProject();

  if (!state.projectId) {
    return (
      <span className="save-state" aria-live="polite">
        {state.hydrated ? "Demo · saved on this device" : "Loading project…"}
      </span>
    );
  }

  if (state.syncStatus === "syncing" || state.syncStatus === "loading") {
    return (
      <span className="save-state save-state--sync" aria-live="polite">
        <LoaderCircle size={13} className="spin" /> Saving to server…
      </span>
    );
  }

  if (state.syncStatus === "conflict") {
    return (
      <button type="button" className="save-state save-state--warning" onClick={() => { void reloadProject().catch(() => {}); }} title={state.syncError ?? undefined}>
        <AlertTriangle size={13} /> Sync conflict · reload
      </button>
    );
  }

  if (state.syncStatus === "offline") {
    return (
      <button type="button" className="save-state save-state--warning" onClick={() => { void retrySync().catch(() => {}); }} title={state.syncError ?? undefined}>
        <CloudOff size={13} /> Offline · retry save
      </button>
    );
  }

  if (state.syncStatus === "local") {
    return (
      <span className="save-state save-state--sync" aria-live="polite">
        <CloudOff size={13} /> Saved on this device
      </span>
    );
  }

  return (
    <span className="save-state save-state--ok" aria-live="polite" title={state.savedAt ? `Last saved ${new Date(state.savedAt).toLocaleTimeString()}` : undefined}>
      {state.revision.id === state.serverRevisionId ? <Check size={13} /> : <Cloud size={13} />} Saved to server
    </span>
  );
}
