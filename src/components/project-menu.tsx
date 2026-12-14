"use client";

import { useRef, useState } from "react";
import { Archive, Check, ChevronDown, FolderOpen, Plus, RefreshCw, X } from "lucide-react";
import { useProject } from "@/components/project-store";
import { ApiError, archiveProjectApi, listProjects } from "@/lib/api";
import type { ProjectSummary } from "@/lib/api";

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function ProjectMenu() {
  const { state, switchProject, createProject, renameProject } = useProject();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>(state.projects);
  const [newName, setNewName] = useState("");
  const [renameName, setRenameName] = useState(state.revision.projectName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const refresh = async () => {
    try {
      const result = await listProjects();
      setProjects(result.projects);
    } catch {
      setProjects(state.projects);
    }
  };

  const open = () => {
    setRenameName(state.revision.projectName);
    setError(null);
    setConfirmArchive(false);
    setProjects(state.projects);
    dialogRef.current?.showModal();
    void refresh();
  };

  const close = () => dialogRef.current?.close();

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "That project action failed.");
    } finally {
      setBusy(false);
    }
  };

  const choose = (projectId: string) => {
    if (projectId === state.projectId) {
      close();
      return;
    }
    void run(async () => {
      await switchProject(projectId);
      close();
    });
  };

  const create = () => {
    void run(async () => {
      await createProject(newName.trim() || undefined);
      setNewName("");
      close();
    });
  };

  const rename = () => {
    void run(async () => {
      await renameProject(renameName);
      setRenameName(renameName.trim());
      close();
    });
  };

  const archive = () => {
    const projectId = state.projectId;
    if (!projectId) return;
    void run(async () => {
      await archiveProjectApi(projectId);
      window.location.reload();
    });
  };

  return (
    <>
      <button type="button" className="project-trigger" aria-label="Project menu" onClick={open}>
        <strong>{state.revision.projectName}</strong>
        <ChevronDown size={15} />
      </button>
      <dialog ref={dialogRef} className="version-dialog project-dialog" aria-labelledby="project-title" onClick={(event) => { if (event.target === dialogRef.current) close(); }}>
        <div className="version-dialog__inner">
          <div className="version-dialog__heading">
            <div><span className="eyebrow">Projects</span><h2 id="project-title">One house at a time.</h2></div>
            <button type="button" className="icon-button" aria-label="Close projects" onClick={close}><X size={18} /></button>
          </div>

          <div className="project-list" aria-label="Your projects">
            {projects.length === 0 ? (
              <div className="empty-state compact"><strong>No saved projects</strong><span>Create one to begin from the demo shell.</span></div>
            ) : projects.map((project) => (
              <div key={project.id} className={`project-row ${project.id === state.projectId ? "is-current" : ""}`}>
                <button type="button" className="project-row__open" onClick={() => choose(project.id)} disabled={busy}>
                  <FolderOpen size={17} />
                  <span><strong>{project.name}</strong><small>{project.revisionCount} revisions · updated {formatDate(project.updatedAt)}</small></span>
                  {project.id === state.projectId && <Check size={16} aria-label="Current project" />}
                </button>
              </div>
            ))}
          </div>

          <div className="project-create">
            <label className="field">
              <span>New project name</span>
              <input value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Untitled house" maxLength={120} />
            </label>
            <button type="button" className="button button--primary" disabled={busy} onClick={create}><Plus size={16} /> Create project</button>
          </div>
          <p className="field-hint">New projects start from the demo shell until manual geometry editing ships.</p>

          <div className="project-rename">
            <label className="field">
              <span>Rename current project</span>
              <input value={renameName} onChange={(event) => setRenameName(event.target.value)} maxLength={120} />
            </label>
            <button type="button" className="button button--secondary" disabled={busy || !renameName.trim() || renameName.trim() === state.revision.projectName} onClick={rename}><RefreshCw size={15} /> Rename</button>
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="project-archive">
            {confirmArchive ? (
              <div className="project-archive__confirm">
                <span>Archive “{state.revision.projectName}”? It disappears from your project list.</span>
                <div>
                  <button type="button" className="button button--secondary" onClick={() => setConfirmArchive(false)} disabled={busy}>Cancel</button>
                  <button type="button" className="button button--primary" onClick={archive} disabled={busy}><Archive size={15} /> Archive project</button>
                </div>
              </div>
            ) : (
              <button type="button" className="button button--text" onClick={() => setConfirmArchive(true)} disabled={busy}><Archive size={15} /> Archive this project</button>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
