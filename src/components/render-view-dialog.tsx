"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Download, Loader2, Sparkles, X } from "lucide-react";
import type { CameraPreset, CameraView } from "@/components/house-canvas";
import { createReferenceImage, renderCurrentView, renderImageSize, type RenderStage } from "@/components/render-view";
import { landscapeLabel, timeOfDayLabel, type SceneEnvironment } from "@/components/scene-environment";
import { createRealisticPhoto } from "@/lib/api";
import type { SceneRevision } from "@/lib/scene";

export interface RenderViewHandle {
  open: () => void;
}

interface RenderViewDialogProps {
  projectId: string;
  revision: SceneRevision;
  preset: Exclude<CameraPreset, "opening">;
  environment: SceneEnvironment;
  interior: boolean;
  getView: () => CameraView | null;
}

type RenderStatus = "idle" | "rendering" | "ready" | "error";
type PhotoStatus = "idle" | "creating" | "ready" | "error";

interface RealisticPhoto {
  dataUrl: string;
  width: number;
  height: number;
}

const STAGE_COPY: Record<RenderStage, string> = {
  preparing: "Getting your house ready",
  lighting: "Adding sunlight and shadows",
  rendering: "Making your picture",
  encoding: "Finishing your picture",
};

export const RenderViewDialog = forwardRef<RenderViewHandle, RenderViewDialogProps>(function RenderViewDialog(
  { projectId, revision, preset, environment, interior, getView },
  ref,
) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const imageUrlRef = useRef<string | null>(null);
  const renderBlobRef = useRef<Blob | null>(null);
  const runRef = useRef(0);
  const photoRunRef = useRef(0);
  const [status, setStatus] = useState<RenderStatus>("idle");
  const [stage, setStage] = useState<RenderStage>("preparing");
  const [imageUrl, setImageUrl] = useState("");
  const [error, setError] = useState("");
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [photo, setPhoto] = useState<RealisticPhoto | null>(null);
  const [photoStatus, setPhotoStatus] = useState<PhotoStatus>("idle");
  const [photoError, setPhotoError] = useState("");
  const [preview, setPreview] = useState<"render" | "photo">("render");

  useEffect(() => () => {
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
  }, []);

  const releaseImage = () => {
    if (imageUrlRef.current) {
      URL.revokeObjectURL(imageUrlRef.current);
      imageUrlRef.current = null;
    }
    renderBlobRef.current = null;
    setImageUrl("");
  };

  const resetPhoto = () => {
    photoRunRef.current += 1;
    setPhoto(null);
    setPhotoStatus("idle");
    setPhotoError("");
    setPreview("render");
  };

  const startRender = async () => {
    const run = runRef.current + 1;
    runRef.current = run;
    resetPhoto();
    releaseImage();
    setError("");
    setStatus("rendering");
    setStage("preparing");
    const view = getView();
    const nextSize = renderImageSize(window.innerWidth, view?.aspect ?? 1.5);
    setSize(nextSize);

    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve());
    });

    try {
      const result = await renderCurrentView({
        revision,
        view,
        preset,
        width: nextSize.width,
        height: nextSize.height,
        environment,
        onStage: (nextStage) => {
          if (run === runRef.current) setStage(nextStage);
        },
      });
      if (run !== runRef.current) return;
      renderBlobRef.current = result.blob;
      const url = URL.createObjectURL(result.blob);
      imageUrlRef.current = url;
      setImageUrl(url);
      setStatus("ready");
    } catch (caught) {
      if (run !== runRef.current) return;
      setError(caught instanceof Error ? caught.message : "The render could not be created.");
      setStatus("error");
    }
  };

  const makeRealisticPhoto = async () => {
    const blob = renderBlobRef.current;
    if (!blob || photoStatus === "creating") return;
    if (!projectId) {
      setPhotoError("Your project is still loading. Wait a moment and try again.");
      setPhotoStatus("error");
      return;
    }
    const run = photoRunRef.current + 1;
    photoRunRef.current = run;
    setPhotoStatus("creating");
    setPhotoError("");

    try {
      const reference = await createReferenceImage(blob);
      if (run !== photoRunRef.current) return;
      const result = await createRealisticPhoto(projectId, {
        imageDataUrl: reference.dataUrl,
        view: interior ? "inside" : "outside",
        landscape: environment.landscape,
        timeOfDay: environment.timeOfDay,
        width: reference.width,
        height: reference.height,
      });
      if (run !== photoRunRef.current) return;
      setPhoto({ dataUrl: result.photo.dataUrl, width: 0, height: 0 });
      setPhotoStatus("ready");
      setPreview("photo");
    } catch (caught) {
      if (run !== photoRunRef.current) return;
      setPhotoError(caught instanceof Error ? caught.message : "The realistic photo could not be made.");
      setPhotoStatus("error");
    }
  };

  useImperativeHandle(ref, () => ({
    open: () => {
      if (dialogRef.current?.open) return;
      dialogRef.current?.showModal();
      void startRender();
    },
  }));

  const close = () => {
    dialogRef.current?.close();
  };

  const handleClose = () => {
    runRef.current += 1;
    photoRunRef.current += 1;
    releaseImage();
    setPhoto(null);
    setPhotoStatus("idle");
    setPhotoError("");
    setPreview("render");
    setError("");
    setSize(null);
    setStatus("idle");
  };

  const showingPhoto = preview === "photo" && photo !== null;
  const renderFilename = `ai-architect-${environment.landscape}-${environment.timeOfDay}.png`;
  const photoFilename = `ai-architect-photo-${environment.landscape}-${environment.timeOfDay}.jpg`;

  return (
    <dialog
      ref={dialogRef}
      className="render-dialog"
      aria-labelledby="render-view-title"
      aria-describedby="render-view-description"
      onClose={handleClose}
      onClick={(event) => { if (event.target === dialogRef.current) close(); }}
    >
      <div className="render-dialog__inner">
        <div className="render-dialog__heading">
          <div>
            <span className="eyebrow">Picture</span>
            <h2 id="render-view-title">Save a picture of this view.</h2>
            <p id="render-view-description" className="render-dialog__lede">
              It keeps the angle you chose. Download the clean render, or turn it into a camera-style photo.
            </p>
          </div>
          <button type="button" className="icon-button" aria-label="Close render" onClick={close}><X size={18} /></button>
        </div>

        {photo && status === "ready" && (
          <div className="render-compare" role="group" aria-label="Choose which picture to show">
            <button type="button" aria-pressed={preview === "render"} onClick={() => setPreview("render")}>Rendered view</button>
            <button type="button" aria-pressed={preview === "photo"} onClick={() => setPreview("photo")}>Realistic photo</button>
          </div>
        )}

        <div className={`render-stage render-stage--${status}`} aria-busy={status === "rendering"}>
          {status === "rendering" && (
            <div className="render-stage__message" role="status">
              <Loader2 size={30} className="render-spinner" aria-hidden="true" />
              <strong>{STAGE_COPY[stage]}</strong>
              <span>{size?.width ?? 3_000} × {size?.height ?? 2_000}</span>
            </div>
          )}
          {status === "ready" && (showingPhoto ? photo : imageUrl) && (
            // eslint-disable-next-line @next/next/no-img-element -- local blob or data URL from the renderer
            <img
              className="render-stage__image"
              src={showingPhoto ? photo.dataUrl : imageUrl}
              alt={showingPhoto
                ? `AI-enhanced photorealistic photo of the current ${interior ? "interior" : "exterior"} house view with a ${landscapeLabel(environment.landscape).toLowerCase()} landscape and ${timeOfDayLabel(environment.timeOfDay).toLowerCase()} lighting`
                : `High-quality render of the current 3D house view with a ${landscapeLabel(environment.landscape).toLowerCase()} landscape and ${timeOfDayLabel(environment.timeOfDay).toLowerCase()} lighting`}
              width={showingPhoto ? photo.width || undefined : size?.width}
              height={showingPhoto ? photo.height || undefined : size?.height}
              onLoad={(event) => {
                if (!showingPhoto || (photo.width && photo.height)) return;
                const width = event.currentTarget.naturalWidth;
                const height = event.currentTarget.naturalHeight;
                setPhoto((current) => (current ? { ...current, width, height } : current));
              }}
            />
          )}
          {status === "error" && (
            <div className="render-stage__message" role="alert">
              <strong>The picture could not be made</strong>
              <span>{error}</span>
              <span>Nothing in your design has changed.</span>
            </div>
          )}
        </div>
        <p className="sr-only" role="status">
          {status === "ready" ? "Render ready. The PNG can be downloaded." : ""}
          {photoStatus === "creating" ? " Making the realistic photo." : ""}
          {photoStatus === "ready" ? " Realistic photo ready." : ""}
        </p>

        {status === "ready" && (
          <div className="render-dialog__meta">
            {showingPhoto && photo ? (
              <>
                <span>AI photo · {photo.width && photo.height ? `${photo.width} × ${photo.height} ` : ""}JPEG</span>
                <span>Same camera and layout · AI-added realism</span>
              </>
            ) : (
              <>
                <span>Current view · {size?.width} × {size?.height} PNG</span>
                <span>Your layout is unchanged · lighting and planting illustrative</span>
              </>
            )}
          </div>
        )}

        {status === "ready" && imageUrl && (
          <div className={`render-photo${photoStatus === "error" ? " render-photo--error" : ""}`}>
            <div className="render-photo__copy">
              <strong>
                {photoStatus === "ready" && photo
                  ? "Realistic photo ready."
                  : photoStatus === "error"
                    ? "The realistic photo could not be made."
                    : "Want it to look like a real photo?"}
              </strong>
              <span>
                {photoStatus === "error"
                  ? photoError
                  : photoStatus === "ready" && photo
                    ? "AI added camera realism. Your walls, windows, and camera stay the same."
                    : "AI adds camera realism and fine materials. Your walls, windows, and camera stay the same."}
              </span>
            </div>
            {photoStatus === "creating" ? (
              <span className="render-photo__status" role="status">
                <Loader2 size={18} className="render-spinner" aria-hidden="true" /> Making your photo… up to two minutes.
              </span>
            ) : photoStatus === "error" ? (
              <button type="button" className="button button--secondary" onClick={() => { void makeRealisticPhoto(); }}>
                Try again
              </button>
            ) : photoStatus === "ready" && photo ? (
              <button type="button" className="button button--secondary" onClick={() => { void makeRealisticPhoto(); }}>
                <Sparkles size={16} /> Make another
              </button>
            ) : (
              <button type="button" className="button button--primary" onClick={() => { void makeRealisticPhoto(); }}>
                <Sparkles size={16} /> Make it look real
              </button>
            )}
          </div>
        )}

        <div className="render-dialog__actions">
          {status === "ready" && imageUrl && (
            <a
              className="button button--primary"
              href={showingPhoto && photo ? photo.dataUrl : imageUrl}
              download={showingPhoto ? photoFilename : renderFilename}
            >
              <Download size={16} /> {showingPhoto ? "Download photo" : "Download picture"}
            </a>
          )}
          {status === "ready" && showingPhoto && imageUrl && (
            <a className="button button--secondary" href={imageUrl} download={renderFilename}>
              <Download size={16} /> Save original render
            </a>
          )}
          {status === "error" && (
            <button type="button" className="button button--primary" onClick={() => { void startRender(); }}>
              Try again
            </button>
          )}
          <button type="button" className="button button--secondary" onClick={close}>{status === "rendering" ? "Close and keep editing" : "Close"}</button>
        </div>
      </div>
    </dialog>
  );
});
