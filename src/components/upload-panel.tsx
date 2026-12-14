"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, FileImage, FileText, Info, Upload, X } from "lucide-react";
import { useProject } from "@/components/project-store";
import { ApiError, importPlan, listUploads, uploadFile } from "@/lib/api";
import type { PlanImportPage, PlanImportResult, UploadRecord } from "@/lib/api";
import { MAX_IMPORT_PAGES, planImagesFromFile } from "@/lib/plan-images";

interface UploadPanelProps {
  onContinue: () => void;
}

interface PendingUpload {
  key: string;
  name: string;
  size: number;
  progress: number;
  status: "uploading" | "reading" | "error";
  message?: string;
}

const MAX_FILES = 20;
const MAX_BYTES = 100 * 1024 * 1024;

function formatMegabytes(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function importTag(upload: UploadRecord): { label: string; tone: string } | null {
  if (!upload.import) return null;
  if (upload.import.status === "succeeded") {
    const walls = upload.import.stats?.walls;
    return { label: typeof walls === "number" ? `AI draft · ${walls} walls` : "AI draft ready", tone: "ok" };
  }
  if (upload.import.status === "running") return { label: "Reading plan…", tone: "reading" };
  return { label: "Not read", tone: "error" };
}

export function UploadPanel({ onContinue }: UploadPanelProps) {
  const { state, flushPending, reloadProject } = useProject();
  const inputRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const [uploads, setUploads] = useState<UploadRecord[]>([]);
  const [pending, setPending] = useState<PendingUpload[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [ready, setReady] = useState<PlanImportResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const projectId = state.projectId;

  const refreshUploads = async () => {
    if (!projectId) return;
    try {
      const result = await listUploads(projectId);
      setUploads(result.uploads);
    } catch {
      setNotice("Stored files could not be refreshed. Your design is unchanged.");
    }
  };

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    setLoading(true);
    listUploads(projectId)
      .then((result) => {
        if (active) setUploads(result.uploads);
      })
      .catch(() => {
        if (active) setNotice("Stored files could not be loaded. You can still use the demo house.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId]);

  const markPending = (keys: Set<string>, changes: Partial<PendingUpload>) => {
    setPending((current) => current.map((item) => (keys.has(item.key) ? { ...item, ...changes } : item)));
  };

  const processFiles = async (files: File[], queued: PendingUpload[]) => {
    if (!projectId) {
      markPending(new Set(queued.map((item) => item.key)), {
        status: "error",
        message: "The project server is offline, so this file was not stored.",
      });
      return;
    }

    const uploaded: Array<{ key: string; file: File; upload: UploadRecord }> = [];
    for (let index = 0; index < files.length; index += 1) {
      const key = queued[index].key;
      try {
        const result = await uploadFile(projectId, files[index], (progress) => {
          setPending((current) => current.map((item) => (item.key === key ? { ...item, progress } : item)));
        });
        setUploads((current) => [result.upload, ...current.filter((item) => item.id !== result.upload.id)]);
        uploaded.push({ key, file: files[index], upload: result.upload });
      } catch (caught) {
        setPending((current) => current.map((item) => item.key === key
          ? { ...item, status: "error", message: caught instanceof ApiError ? caught.message : "The upload failed." }
          : item));
      }
    }

    if (uploaded.length === 0) return;

    const images: PlanImportPage[] = [];
    let primary: (typeof uploaded)[number] | null = null;
    const renderFailures: string[] = [];
    for (const item of uploaded) {
      if (images.length >= MAX_IMPORT_PAGES) break;
      try {
        const pages = await planImagesFromFile(item.file, MAX_IMPORT_PAGES - images.length);
        images.push(...pages);
        if (!primary && pages.length > 0) primary = item;
      } catch {
        renderFailures.push(item.upload.filename);
      }
    }

    if (!primary || images.length === 0) {
      const message = renderFailures.length
        ? "Those pages could not be opened for reading. Your files are saved; try a fresh PDF export or a clear JPG."
        : "No readable plan pages were found. Your files are saved; try another file.";
      setNotice(message);
      setPending((current) => current.filter((item) => !uploaded.some((entry) => entry.key === item.key)));
      await refreshUploads();
      return;
    }

    const uploadedKeys = new Set(uploaded.map((item) => item.key));
    markPending(uploadedKeys, {
      progress: 100,
      status: "reading",
      message: `Reading ${images.length} plan page${images.length === 1 ? "" : "s"} with AI.`,
    });
    setReady(null);

    try {
      const baseRevisionId = await flushPending();
      if (!baseRevisionId) {
        throw new ApiError(0, "project_not_ready", "The project is still loading. Wait a moment, then try again.");
      }
      const { import: result } = await importPlan(projectId, primary.upload.id, { baseRevisionId, images });
      setPending((current) => current.filter((item) => !uploadedKeys.has(item.key)));
      setUploads((current) => current.map((item) => item.id === primary.upload.id
        ? {
            ...item,
            import: {
              status: "succeeded" as const,
              revisionId: result.revisionId,
              error: null,
              stats: result.stats,
              updatedAt: new Date().toISOString(),
            },
          }
        : item));
      setReady(result);
      setNotice(null);
      try {
        await reloadProject();
      } catch {
        setNotice("Your plan was read. Reload the page to see the new draft.");
      }
      await refreshUploads();
    } catch (caught) {
      const message = caught instanceof ApiError
        ? caught.message
        : "The plan could not be read. Your file is saved and your design is unchanged.";
      setNotice(message);
      setPending((current) => current.filter((item) => !uploadedKeys.has(item.key)));
      await refreshUploads();
      if (renderFailures.length) {
        setNotice(`${message} ${renderFailures.length} file${renderFailures.length === 1 ? "" : "s"} could not be opened.`);
      }
    }
  };

  const addFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    if (busyRef.current) {
      setNotice("Your plan is being read. Add more files when that finishes.");
      return;
    }
    const incomingFiles = Array.from(incoming);
    if (incomingFiles.length === 0) return;
    const storedBytes = uploads.reduce((total, upload) => total + upload.sizeBytes, 0);
    const pendingCount = pending.filter((item) => item.status !== "error").length;
    if (uploads.length + pendingCount + incomingFiles.length > MAX_FILES) {
      setNotice(`This project accepts up to ${MAX_FILES} files.`);
      return;
    }
    const totalBytes = storedBytes + pending.reduce((total, item) => total + item.size, 0) + incomingFiles.reduce((total, file) => total + file.size, 0);
    if (totalBytes > MAX_BYTES) {
      setNotice("This project accepts up to 100 MB total. Remove a file before adding more.");
      return;
    }
    setNotice(null);
    setReady(null);
    const queued: PendingUpload[] = incomingFiles.map((file, index) => ({
      key: `${file.name}-${file.size}-${Date.now()}-${index}`,
      name: file.name,
      size: file.size,
      progress: 0,
      status: "uploading" as const,
    }));
    setPending((current) => [...current, ...queued]);
    busyRef.current = true;
    setBusy(true);
    void processFiles(incomingFiles, queued).finally(() => {
      busyRef.current = false;
      setBusy(false);
    });
  };

  const removePending = (key: string) => {
    setPending((current) => current.filter((item) => item.key !== key));
  };

  const storedBytes = uploads.reduce((total, upload) => total + upload.sizeBytes, 0);

  return (
    <section className="upload-view" aria-labelledby="upload-title">
      <div className="upload-view__intro">
        <span className="eyebrow">Step 1</span>
        <h1 id="upload-title">Add your plans or photos.</h1>
        <p>Use a floor plan, an elevation, or clear photographs. The AI reader builds a draft you review before pricing.</p>
      </div>
      <div
        className="upload-dropzone"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => { event.preventDefault(); addFiles(event.dataTransfer.files); }}
      >
        <span className="upload-dropzone__icon"><Upload size={26} /></span>
        <h2>Drag files here</h2>
        <p>or choose them from your computer</p>
        <button
          type="button"
          className="button button--primary button--large"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          {busy ? "Reading your plan…" : "Choose files"}
        </button>
        <small>PDF, PNG, or JPG · up to 20 files and 100 MB</small>
        <input
          ref={inputRef}
          className="sr-only"
          type="file"
          multiple
          accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
          onChange={(event) => { addFiles(event.target.files); event.target.value = ""; }}
        />
      </div>

      {pending.length > 0 && (
        <div className="upload-files" aria-label="Uploading files" aria-live="polite">
          {pending.map((item) => (
            <div className={`upload-file ${item.status === "error" ? "upload-file--error" : ""}`} key={item.key}>
              {item.name.toLowerCase().endsWith(".pdf") ? <FileText size={22} /> : <FileImage size={22} />}
              <div>
                <strong>{item.name}</strong>
                <span>
                  {formatMegabytes(item.size)} ·{" "}
                  {item.status === "error"
                    ? item.message
                    : item.status === "reading"
                      ? "Reading the plan with AI"
                      : `Uploading ${item.progress}%`}
                </span>
                {item.status === "uploading" && (
                  <span className="upload-progress" role="progressbar" aria-valuenow={item.progress} aria-valuemin={0} aria-valuemax={100}>
                    <span style={{ width: `${item.progress}%` }} />
                  </span>
                )}
                {item.status === "reading" && (
                  <span className="upload-reading" role="status">
                    Reading rooms, walls, windows, and doors. This can take a minute.
                  </span>
                )}
              </div>
              <button type="button" className="icon-button" aria-label={`Remove ${item.name}`} onClick={() => removePending(item.key)}><X size={18} /></button>
            </div>
          ))}
        </div>
      )}

      {ready && (
        <div className="upload-result" role="status">
          <span className="upload-result__icon"><Check size={22} /></span>
          <div>
            <strong>{ready.projectName} is ready to review.</strong>
            <span>
              {ready.stats.levels} level{ready.stats.levels === 1 ? "" : "s"} · {ready.stats.walls} walls · {ready.stats.openings} window and door openings.{" "}
              {ready.stats.sourceKind === "elevations" || ready.stats.sourceKind === "photos"
                ? "No floor plan was visible, so the footprint and openings are estimated from the exterior views. Check every size."
                : "Sizes are an AI first draft, so check them before pricing."}
            </span>
          </div>
          <button type="button" className="button button--primary" onClick={onContinue}>
            Review your house <ArrowRight size={18} />
          </button>
        </div>
      )}

      {(uploads.length > 0 || loading) && (
        <div className="upload-files" aria-label="Stored files">
          {loading && <p className="field-hint">Loading stored files…</p>}
          {uploads.map((upload) => {
            const tag = importTag(upload);
            return (
              <div className="upload-file" key={upload.id}>
                {upload.mime === "application/pdf" ? <FileText size={22} /> : <FileImage size={22} />}
                <div>
                  <strong>{upload.filename}</strong>
                  <span>
                    {formatMegabytes(upload.sizeBytes)}
                    {upload.pageCount ? ` · ${upload.pageCount} pages` : ""} · Stored privately
                    {upload.import?.status === "succeeded" ? " · Read by AI" : ""}
                    {upload.import?.status === "running" ? " · Reading…" : ""}
                    {upload.import?.status === "failed" && upload.import.error ? ` · ${upload.import.error}` : ""}
                  </span>
                </div>
                {tag ? (
                  <span className={`upload-file__tag upload-file__tag--${tag.tone}`}>{tag.label}</span>
                ) : (
                  <span className="upload-file__tag">Stored</span>
                )}
              </div>
            );
          })}
          {uploads.length > 0 && <p className="field-hint">{uploads.length} of {MAX_FILES} files · {formatMegabytes(storedBytes)} of 100 MB used</p>}
        </div>
      )}

      {notice && <p className="form-error" role="status">{notice}</p>}

      <div className="upload-guidance">
        <Info size={20} />
        <div>
          <strong>The AI draft is a starting point, not a survey.</strong>
          <span>Walls and openings are read from your plan and marked for review. Check every size before you price the project.</span>
        </div>
      </div>
      <div className="upload-view__actions">
        <button type="button" className="button button--primary button--large" onClick={onContinue}>
          <Check size={18} /> {ready ? "Review your house" : "Continue to review"} <ArrowRight size={18} />
        </button>
        <span className="field-hint">You can continue without files and use the demo house.</span>
      </div>
    </section>
  );
}
