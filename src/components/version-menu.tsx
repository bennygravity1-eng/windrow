"use client";

import { useRef, useState } from "react";
import { History, Plus, X } from "lucide-react";
import { useProject } from "@/components/project-store";
import { ApiError } from "@/lib/api";

export function VersionMenu() {
  const { state, dispatch, saveVersion } = useProject();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    dialogRef.current?.close();
    setError(null);
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await saveVersion(name);
      setName("");
      close();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? `${caught.message} The version is still saved on this device.`
          : "The version is saved on this device but could not reach the server.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className="toolbar-button" aria-label="Versions" onClick={() => dialogRef.current?.showModal()}><History size={16} /><span>Versions</span></button>
      <dialog ref={dialogRef} className="version-dialog" aria-labelledby="versions-title" onClick={(event) => { if (event.target === dialogRef.current) close(); }}>
        <div className="version-dialog__inner">
          <div className="version-dialog__heading">
            <div><span className="eyebrow">Design history</span><h2 id="versions-title">Explore without losing a thing.</h2></div>
            <button type="button" className="icon-button" aria-label="Close versions" onClick={close}><X size={18} /></button>
          </div>
          <div className="version-save">
            <label><span>Version name</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder={`Option ${state.versions.length + 1}`} maxLength={80} /></label>
            <button type="button" className="button button--primary" onClick={save} disabled={busy}><Plus size={16} /> {busy ? "Saving…" : "Save current version"}</button>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="version-list">
            {state.versions.length === 0 ? (
              <div className="empty-state compact"><strong>No named versions yet</strong><span>Save a version before trying another product or style.</span></div>
            ) : state.versions.map((version) => (
              <div className="version-row" key={version.id}>
                <div><strong>{version.name}</strong><span>{new Date(version.savedAt).toLocaleString()}</span></div>
                <button type="button" className="button button--text" onClick={() => { dispatch({ type: "restore-version", versionId: version.id }); close(); }}>Restore as new</button>
              </div>
            ))}
          </div>
          <p className="field-hint">Named versions are stored with this project and restore as a new immutable revision. Your current design stays in history.</p>
        </div>
      </dialog>
    </>
  );
}
