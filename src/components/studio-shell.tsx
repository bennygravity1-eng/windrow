"use client";

import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  BadgeDollarSign,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  House,
  List,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Redo2,
  RotateCcw,
  Sun,
  Sunrise,
  Sunset,
  Undo2,
  Upload,
} from "lucide-react";
import { useProject } from "@/components/project-store";
import { HousePreview } from "@/components/house-preview";
import { PlanCanvas } from "@/components/plan-canvas";
import { OpeningList } from "@/components/opening-list";
import { Inspector } from "@/components/inspector";
import { UploadPanel } from "@/components/upload-panel";
import { EstimatePanel } from "@/components/estimate-panel";
import { VersionMenu } from "@/components/version-menu";
import { AccountMenu } from "@/components/account-menu";
import { ProjectMenu } from "@/components/project-menu";
import { SyncStatus } from "@/components/sync-status";
import { RenderViewDialog, type RenderViewHandle } from "@/components/render-view-dialog";
import {
  DEFAULT_SCENE_ENVIRONMENT,
  LANDSCAPE_OPTIONS,
  TIME_OPTIONS,
  parseSceneEnvironment,
  type LandscapeStyle,
  type SceneEnvironment,
  type TimeOfDay,
} from "@/components/scene-environment";
import { estimateProject, formatRange } from "@/lib/pricing";
import type { CameraPreset, CameraView } from "@/components/house-canvas";

export type StudioStep = "upload" | "review" | "design" | "estimate";

const STEPS: Array<{ id: StudioStep; label: string; icon: typeof Upload }> = [
  { id: "upload", label: "Upload", icon: Upload },
  { id: "review", label: "Review", icon: ClipboardCheck },
  { id: "design", label: "Design", icon: House },
  { id: "estimate", label: "Price", icon: BadgeDollarSign },
];

const VIEW_LABELS = {
  plan: "Plan",
  exterior: "Outside",
  interior: "Inside",
} as const;

const QUALITY_STORAGE_KEY = "ai-architect:render-quality";
const qualityListeners = new Set<() => void>();
let qualityOverride: boolean | null = null;

function subscribeQuality(callback: () => void) {
  qualityListeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== QUALITY_STORAGE_KEY) return;
    qualityOverride = null;
    callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    qualityListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getQualitySnapshot(): boolean {
  if (qualityOverride !== null) return qualityOverride;
  try {
    return window.localStorage.getItem(QUALITY_STORAGE_KEY) === "enhanced";
  } catch {
    return false;
  }
}

function getServerQualitySnapshot(): boolean {
  return false;
}

function setQualityPreference(enhanced: boolean) {
  qualityOverride = enhanced;
  try {
    window.localStorage.setItem(QUALITY_STORAGE_KEY, enhanced ? "enhanced" : "standard");
  } catch {
    // Storage can be unavailable; the preference still works for this session.
  }
  qualityListeners.forEach((listener) => listener());
}

const ENVIRONMENT_STORAGE_KEY = "ai-architect:scene-environment";
const environmentListeners = new Set<() => void>();
let environmentSnapshot: SceneEnvironment | null = null;

function subscribeEnvironment(callback: () => void) {
  environmentListeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== ENVIRONMENT_STORAGE_KEY) return;
    environmentSnapshot = null;
    callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    environmentListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getEnvironmentSnapshot(): SceneEnvironment {
  if (!environmentSnapshot) {
    try {
      environmentSnapshot = parseSceneEnvironment(window.localStorage.getItem(ENVIRONMENT_STORAGE_KEY));
    } catch {
      environmentSnapshot = { ...DEFAULT_SCENE_ENVIRONMENT };
    }
  }
  return environmentSnapshot;
}

function getServerEnvironmentSnapshot(): SceneEnvironment {
  return DEFAULT_SCENE_ENVIRONMENT;
}

function setEnvironmentPreference(patch: Partial<SceneEnvironment>) {
  const next = { ...getEnvironmentSnapshot(), ...patch };
  environmentSnapshot = next;
  try {
    window.localStorage.setItem(ENVIRONMENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable; the preference still works for this session.
  }
  environmentListeners.forEach((listener) => listener());
}

const TIME_ICONS = {
  morning: Sunrise,
  midday: Sun,
  golden: Sunset,
  night: Moon,
} as const;

const PANEL_STORAGE_KEY = "ai-architect:studio-panels";
const SIDEBAR_QUERY = "(min-width: 1024px)";
const WIDE_QUERY = "(min-width: 1200px)";
const DEFAULT_PANELS = { left: true, inspector: true } as const;
type PanelPreferences = { left: boolean; inspector: boolean };
const panelListeners = new Set<() => void>();
let panelSnapshot: PanelPreferences | null = null;

function subscribePanels(callback: () => void) {
  panelListeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== PANEL_STORAGE_KEY) return;
    panelSnapshot = null;
    callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    panelListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getPanelSnapshot(): PanelPreferences {
  if (!panelSnapshot) {
    try {
      const stored = JSON.parse(window.localStorage.getItem(PANEL_STORAGE_KEY) ?? "");
      panelSnapshot = {
        left: stored?.left !== false,
        inspector: stored?.inspector !== false,
      };
    } catch {
      panelSnapshot = { ...DEFAULT_PANELS };
    }
  }
  return panelSnapshot;
}

function getServerPanelSnapshot(): PanelPreferences {
  return DEFAULT_PANELS;
}

function setPanelPreference(patch: Partial<PanelPreferences>) {
  const current = getPanelSnapshot();
  const next = { ...current, ...patch };
  if (next.left === current.left && next.inspector === current.inspector) return;
  panelSnapshot = next;
  try {
    window.localStorage.setItem(PANEL_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable; the preference still works for this session.
  }
  panelListeners.forEach((listener) => listener());
}

function subscribeSidebarLayout(callback: () => void) {
  const query = window.matchMedia(SIDEBAR_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

function getSidebarLayoutSnapshot() {
  return window.matchMedia(SIDEBAR_QUERY).matches;
}

function getServerSidebarLayoutSnapshot() {
  return true;
}

function subscribeWide(callback: () => void) {
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

function getWideSnapshot() {
  return window.matchMedia(WIDE_QUERY).matches;
}

function getServerWideSnapshot() {
  return true;
}

export function StudioShell({ initialStep = "design" }: { initialStep?: StudioStep }) {
  const { state, dispatch, setUnit } = useProject();
  const [step, setStep] = useState<StudioStep>(initialStep);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("iso");
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [listOpen, setListOpen] = useState(false);
  const [inspectorExpanded, setInspectorExpanded] = useState(false);
  const [frozenView, setFrozenView] = useState<CameraView | null>(null);
  const panels = useSyncExternalStore(subscribePanels, getPanelSnapshot, getServerPanelSnapshot);
  const sidebarLayout = useSyncExternalStore(subscribeSidebarLayout, getSidebarLayoutSnapshot, getServerSidebarLayoutSnapshot);
  const wideLayout = useSyncExternalStore(subscribeWide, getWideSnapshot, getServerWideSnapshot);
  const enhanced = useSyncExternalStore(subscribeQuality, getQualitySnapshot, getServerQualitySnapshot);
  const sceneEnvironment = useSyncExternalStore(subscribeEnvironment, getEnvironmentSnapshot, getServerEnvironmentSnapshot);
  const renderViewRef = useRef<RenderViewHandle>(null);
  const cameraViewRef = useRef<CameraView | null>(null);
  const handleViewChange = useCallback((view: CameraView) => {
    cameraViewRef.current = view;
  }, []);

  const toggleLeftPanel = () => {
    if (wideLayout) {
      setPanelPreference({ left: !panels.left });
    } else {
      setListOpen((value) => !value);
    }
  };
  const toggleInspectorPanel = () => setPanelPreference({ inspector: !panels.inspector });
  const leftPanelVisible = wideLayout ? panels.left : listOpen;

  const toggleEnhanced = () => {
    setFrozenView(cameraViewRef.current);
    setQualityPreference(!enhanced);
  };
  const changeViewMode = (viewMode: "plan" | "exterior" | "interior") => {
    setFrozenView(null);
    dispatch({ type: "set-view", viewMode });
  };
  const chooseCamera = (preset: Exclude<CameraPreset, "opening">) => {
    setCameraPreset(preset);
    setCameraResetNonce((value) => value + 1);
  };
  const TimeIcon = TIME_ICONS[sceneEnvironment.timeOfDay];
  const selected = state.revision.openings.find((opening) => opening.id === state.selectedOpeningId);
  const selectedWall = state.revision.walls.find((wall) => wall.id === state.selectedWallId);
  const selectedWallIndex = selectedWall ? state.revision.walls.findIndex((wall) => wall.id === selectedWall.id) : -1;
  const estimate = estimateProject(state.revision, state.currency);
  const reviewCount = state.revision.openings.filter((opening) => opening.reviewStatus === "needs_review").length;
  const estimatedDraft =
    state.revision.importMeta?.sourceKind === "elevations" ||
    state.revision.importMeta?.sourceKind === "photos";

  const goToStep = (next: StudioStep) => {
    setStep(next);
    setListOpen(false);
    if (next === "review") changeViewMode("plan");
    if (next === "design") changeViewMode("exterior");
  };

  const selectOpening = (openingId: string) => {
    dispatch({ type: "select-opening", openingId });
    setInspectorExpanded(true);
    setPanelPreference({ inspector: true });
    setListOpen(false);
  };

  const selectWall = (wallId: string) => {
    dispatch({ type: "select-wall", wallId });
    setInspectorExpanded(true);
    setPanelPreference({ inspector: true });
    setListOpen(false);
  };

  const selectedLabel = selected
    ? `${selected.label} · ${selected.shortId}`
    : selectedWall
      ? `Wall ${selectedWallIndex + 1}`
      : "Nothing selected";

  const showInspector = step === "design" || step === "review";
  const firstToReview = state.revision.openings.find((opening) => opening.reviewStatus === "needs_review");

  return (
    <div className={`studio-shell studio-shell--${step}`}>
      <a href="#workspace-main" className="skip-link">Skip to workspace</a>
      <header className="studio-header">
        <div className="studio-header__project">
          <Link href="/" className="brand" aria-label="AI Architect home"><span>AI</span> Architect</Link>
          <span className="studio-header__divider" />
          <div className="studio-header__meta">
            <ProjectMenu />
            <SyncStatus />
          </div>
        </div>
        <div className="studio-header__actions">
          <div className="history-controls">
            <button type="button" className="icon-button" aria-label="Undo" disabled={!state.past.length} onClick={() => dispatch({ type: "undo" })}><Undo2 size={20} /></button>
            <button type="button" className="icon-button" aria-label="Redo" disabled={!state.future.length} onClick={() => dispatch({ type: "redo" })}><Redo2 size={20} /></button>
          </div>
          <AccountMenu />
          <VersionMenu />
          <button type="button" className="button button--primary studio-header__estimate" aria-label="See the preliminary price range" onClick={() => goToStep("estimate")}>
            <span>Price</span>
            <strong>{formatRange(estimate.total, state.currency)}</strong>
          </button>
        </div>
      </header>

      <div className="studio-mobile-tools">
        <button type="button" className="toolbar-button studio-mobile-home" onClick={toggleLeftPanel} aria-expanded={leftPanelVisible} aria-controls="studio-left-panel" aria-label={leftPanelVisible ? "Hide your home list" : "Show your home list"}><List size={19} /> Your home <ChevronDown size={16} className="studio-mobile-home__chevron" aria-hidden="true" /></button>
        <span>{selectedLabel}</span>
      </div>

      <div className={`studio-layout ${showInspector ? "" : "studio-layout--wide"} ${wideLayout && !panels.left ? "is-left-collapsed" : ""} ${showInspector && sidebarLayout && !panels.inspector ? "is-inspector-collapsed" : ""}`}>
        <div
          id="studio-left-panel"
          className={`studio-left ${listOpen ? "is-open" : ""}`}
          inert={wideLayout ? !panels.left : !listOpen}
          aria-hidden={wideLayout ? (!panels.left || undefined) : (!listOpen || undefined)}
        >
          <button type="button" className="studio-left__close icon-button" aria-label="Close your home list" onClick={() => setListOpen(false)}>×</button>
          <nav className="studio-steps" aria-label="Project steps">
            {STEPS.map((item, index) => {
              const StepIcon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={step === item.id ? "is-active" : ""}
                  onClick={() => goToStep(item.id)}
                  aria-label={item.id === "review" && reviewCount > 0 ? `Step ${index + 1}: ${item.label}, ${reviewCount} to check` : `Step ${index + 1}: ${item.label}`}
                >
                  <StepIcon size={19} aria-hidden="true" />
                  <span className="studio-steps__label">{item.label}</span>
                  {item.id === "review" && reviewCount > 0
                    ? <small className="studio-steps__badge">{reviewCount}</small>
                    : <span className="studio-steps__number" aria-hidden="true">{index + 1}</span>}
                </button>
              );
            })}
          </nav>
          <OpeningList onSelect={selectOpening} onSelectWall={selectWall} />
        </div>
        {!wideLayout && listOpen && <button type="button" className="drawer-backdrop" aria-label="Close your home list" onClick={() => setListOpen(false)} />}

        <main id="workspace-main" className="workspace-main">
          {showInspector && (
            <div className="workspace-bar">
              <div className="workspace-bar__group">
                <button
                  type="button"
                  className={`panel-toggle${leftPanelVisible ? "" : " is-closed"}`}
                  aria-expanded={leftPanelVisible}
                  aria-controls="studio-left-panel"
                  aria-label={leftPanelVisible ? "Hide your home list" : "Show your home list"}
                  title={leftPanelVisible ? "Hide your home list" : "Show your home list"}
                  onClick={toggleLeftPanel}
                >
                  {leftPanelVisible ? <PanelLeftClose size={18} aria-hidden="true" /> : <PanelLeftOpen size={18} aria-hidden="true" />}
                  <span>Your home</span>
                </button>
                <div className="segmented-control workspace-bar__views" aria-label="View mode">
                  {(["plan", "exterior", "interior"] as const).map((view) => (
                    <button key={view} type="button" className={state.viewMode === view ? "is-active" : ""} onClick={() => changeViewMode(view)}>{VIEW_LABELS[view]}</button>
                  ))}
                </div>
              </div>
              <div className="workspace-bar__group workspace-bar__group--end">
                <label className="unit-select">
                  <span>Measurements</span>
                  <select aria-label="Units" value={state.unit} onChange={(event) => setUnit(event.target.value === "metric" ? "metric" : "imperial")}>
                    <option value="imperial">Inches</option>
                    <option value="metric">Millimetres</option>
                  </select>
                </label>
                <button
                  type="button"
                  className={`panel-toggle panel-toggle--inspector${panels.inspector ? "" : " is-closed"}`}
                  aria-expanded={panels.inspector}
                  aria-controls="studio-inspector-panel"
                  aria-label={panels.inspector ? "Hide details" : "Show details"}
                  title={panels.inspector ? "Hide details" : "Show details"}
                  onClick={toggleInspectorPanel}
                >
                  {panels.inspector ? <PanelRightClose size={18} aria-hidden="true" /> : <PanelRightOpen size={18} aria-hidden="true" />}
                  <span>Details</span>
                </button>
              </div>
            </div>
          )}

          {step === "review" && (
            <div className="review-banner" aria-live="polite" aria-atomic="true">
              <div>
                <strong>{reviewCount ? `${reviewCount} ${reviewCount === 1 ? "size needs" : "sizes need"} checking` : "Everything is checked"}</strong>
                <span>
                  {reviewCount ? "Choose a window or door, then confirm its size on the right." : "You can change any size or style later."}
                  {estimatedDraft ? " No floor plan was visible, so this footprint and opening layout is estimated from the exterior views. Check every wall and size." : ""}
                </span>
              </div>
              {reviewCount > 0 ? (
                <button
                  type="button"
                  className="button button--primary"
                  onClick={() => { if (firstToReview) selectOpening(firstToReview.id); }}
                >
                  Check the first one
                </button>
              ) : (
                <button type="button" className="button button--primary" onClick={() => goToStep("design")}><Check size={17} /> Go to design</button>
              )}
            </div>
          )}

          <div className={`workspace-canvas ${step === "estimate" ? "workspace-canvas--document" : ""}`}>
            {step === "upload" && <UploadPanel onContinue={() => goToStep("review")} />}
            {step === "estimate" && <EstimatePanel />}
            {showInspector && state.viewMode === "plan" && <PlanCanvas revision={state.revision} selectedOpeningId={state.selectedOpeningId} selectedWallId={state.selectedWallId} onSelectOpening={selectOpening} onSelectWall={selectWall} />}
            {showInspector && state.viewMode !== "plan" && (
              <>
                <div className="camera-controls" role="group" aria-label={state.viewMode === "exterior" ? "Camera and view quality" : "View quality"}>
                  {state.viewMode === "exterior" && (
                    <>
                      <label className="camera-controls__view">
                        <span className="sr-only">Camera view</span>
                        <select aria-label="Camera view" value={cameraPreset === "opening" ? "iso" : cameraPreset} onChange={(event) => chooseCamera(event.target.value as Exclude<CameraPreset, "opening">)}>
                          <option value="iso">Perspective</option>
                          <option value="front">Front</option>
                          <option value="rear">Back</option>
                          <option value="left">Left side</option>
                          <option value="right">Right side</option>
                        </select>
                      </label>
                      <button type="button" className="camera-controls__reset" aria-label="Reset view" title="Reset the camera" onClick={() => chooseCamera("iso")}><RotateCcw size={17} /></button>
                    </>
                  )}
                  <button
                    type="button"
                    className={`camera-controls__quality${enhanced ? " is-active" : ""}`}
                    aria-pressed={enhanced}
                    aria-label="Realistic lighting, landscaping, and materials"
                    onClick={toggleEnhanced}
                    title="Use the enhanced sky, sunlight, landscaping, shadows, and materials in this interactive view"
                  >
                    <Sun size={16} /> Realistic
                  </button>
                  {enhanced && (
                    <div className="camera-controls__scene">
                      <label className="camera-controls__select" title="Choose the landscaping around the house">
                        <span className="sr-only">Landscape</span>
                        <select
                          value={sceneEnvironment.landscape}
                          onChange={(event) => setEnvironmentPreference({ landscape: event.target.value as LandscapeStyle })}
                          aria-label="Landscape design"
                        >
                          {LANDSCAPE_OPTIONS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                        </select>
                      </label>
                      <label className="camera-controls__select" title="Choose the time of day and sunlight">
                        <TimeIcon size={16} aria-hidden="true" />
                        <select
                          value={sceneEnvironment.timeOfDay}
                          onChange={(event) => setEnvironmentPreference({ timeOfDay: event.target.value as TimeOfDay })}
                          aria-label="Time of day"
                        >
                          {TIME_OPTIONS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                        </select>
                      </label>
                    </div>
                  )}
                  {state.viewMode === "exterior" && state.revision.walls.length > 0 && (
                    <button
                      type="button"
                      className="camera-controls__render"
                      onClick={() => renderViewRef.current?.open()}
                      aria-haspopup="dialog"
                      aria-label="Save a high-quality picture of this view"
                      title="Save a high-quality picture of this exact view"
                    >
                      <Camera size={16} /> Save picture
                    </button>
                  )}
                </div>
                {enhanced && (
                  <div className="canvas-caption">
                    <span>Real measurements · illustrative lighting</span>
                  </div>
                )}
                <HousePreview
                  revision={state.revision}
                  selectedOpeningId={state.selectedOpeningId}
                  onSelect={selectOpening}
                  interior={state.viewMode === "interior"}
                  cameraPreset={cameraPreset}
                  cameraResetNonce={cameraResetNonce}
                  onViewChange={handleViewChange}
                  enhanced={enhanced}
                  environment={sceneEnvironment}
                  initialView={frozenView}
                />
              </>
            )}
          </div>

          {!leftPanelVisible && (
            <button
              type="button"
              className="panel-reopen panel-reopen--left"
              aria-label="Show your home list"
              aria-controls="studio-left-panel"
              aria-expanded={false}
              title="Show your home list"
              onClick={toggleLeftPanel}
            >
              <PanelLeftOpen size={18} aria-hidden="true" />
            </button>
          )}
          {sidebarLayout && showInspector && !panels.inspector && (
            <button
              type="button"
              className="panel-reopen panel-reopen--right"
              aria-label="Show details"
              aria-controls="studio-inspector-panel"
              aria-expanded={false}
              title="Show details"
              onClick={toggleInspectorPanel}
            >
              <PanelRightOpen size={18} aria-hidden="true" />
            </button>
          )}
        </main>

        {showInspector && (
          <div
            id="studio-inspector-panel"
            className={`inspector-wrap ${inspectorExpanded ? "is-expanded" : "is-collapsed"}`}
            inert={sidebarLayout && !panels.inspector ? true : undefined}
            aria-hidden={sidebarLayout && !panels.inspector ? true : undefined}
          >
            <button type="button" className="inspector-resize" onClick={() => setInspectorExpanded((value) => !value)} aria-label={inspectorExpanded ? "Collapse details" : "Show details"}>
              {inspectorExpanded ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
              <span>{inspectorExpanded ? "Hide details" : selectedLabel}</span>
            </button>
            <Inspector />
          </div>
        )}
      </div>

      <RenderViewDialog
        ref={renderViewRef}
        projectId={state.projectId ?? ""}
        revision={state.revision}
        preset={cameraPreset === "opening" ? "iso" : cameraPreset}
        environment={sceneEnvironment}
        interior={state.viewMode === "interior"}
        getView={() => cameraViewRef.current}
      />
    </div>
  );
}
