"use client";

import { createContext, useContext, useEffect, useMemo, useReducer, useRef } from "react";
import { usePathname } from "next/navigation";
import { createDemoRevision, DEMO_WALLS } from "@/data/demo-project";
import {
  addOpening as addOpeningToScene,
  addWall as addWallToScene,
  createDefaultWall,
  createRevision,
  createRevisionId,
  deleteOpening as deleteOpeningFromScene,
  deleteWall as deleteWallFromScene,
  moveOpeningToWall,
  normalizeRevision,
  reclassifyOpening as reclassifySceneOpening,
  updateOpening,
  updateWall,
} from "@/lib/scene";
import type { Currency, Opening, OpeningKind, OpeningType, SceneRevision, UnitSystem, ViewMode, Wall } from "@/lib/scene";
import {
  ApiError,
  bootstrapSession,
  createProject as createProjectApi,
  fetchProject,
  renameProjectApi,
  saveRevisionApi,
  saveVersionApi,
  updateProjectSettingsApi,
} from "@/lib/api";
import type { ProjectStateResponse, ProjectSummary, SessionUser } from "@/lib/api";

const STORAGE_KEY = "ai-architect-project-v1";

export interface DesignVersion {
  id: string;
  name: string;
  savedAt: string;
  revision: SceneRevision;
}

type SyncStatus = "loading" | "local" | "syncing" | "synced" | "offline" | "conflict";

interface ProjectState {
  revision: SceneRevision;
  past: SceneRevision[];
  future: SceneRevision[];
  selectedOpeningId: string;
  selectedWallId: string;
  viewMode: ViewMode;
  unit: UnitSystem;
  currency: Currency;
  versions: DesignVersion[];
  hydrated: boolean;
  savedAt: string | null;
  projectId: string | null;
  serverRevisionId: string | null;
  user: SessionUser | null;
  projects: ProjectSummary[];
  syncStatus: SyncStatus;
  syncError: string | null;
  geometryError: string | null;
}

interface CachedProject {
  revision: SceneRevision;
  past: SceneRevision[];
  future: SceneRevision[];
  selectedOpeningId: string;
  selectedWallId?: string;
  viewMode: ViewMode;
  unit: UnitSystem;
  currency: Currency;
  versions: DesignVersion[];
  projectId: string | null;
  serverRevisionId: string | null;
}

type Action =
  | { type: "hydrate"; state: Partial<CachedProject> }
  | { type: "load-project"; data: ProjectStateResponse; cached: CachedProject | null }
  | { type: "select-opening"; openingId: string }
  | { type: "select-wall"; wallId: string }
  | { type: "set-view"; viewMode: ViewMode }
  | { type: "set-unit"; unit: UnitSystem }
  | { type: "set-currency"; currency: Currency }
  | { type: "edit-opening"; openingId: string; changes: Partial<Opening> }
  | { type: "add-opening"; wallId: string; kind: OpeningKind }
  | { type: "delete-opening"; openingId: string }
  | { type: "reclassify-opening"; openingId: string; openingType: OpeningType }
  | { type: "move-opening"; openingId: string; wallId: string }
  | { type: "add-wall"; wall?: Wall }
  | { type: "edit-wall"; wallId: string; changes: Partial<Wall> }
  | { type: "delete-wall"; wallId: string }
  | { type: "dismiss-geometry-error" }
  | { type: "confirm-all" }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "add-version"; version: DesignVersion }
  | { type: "restore-version"; versionId: string }
  | { type: "set-user"; user: SessionUser | null; projects?: ProjectSummary[] }
  | { type: "mark-syncing" }
  | { type: "mark-synced"; revisionId: string; savedAt: string }
  | { type: "mark-offline"; message: string }
  | { type: "mark-conflict"; message: string }
  | { type: "mark-saved"; savedAt: string };

function initialState(): ProjectState {
  const revision = createDemoRevision();
  return {
    revision,
    past: [],
    future: [],
    selectedOpeningId: revision.openings[0].id,
    selectedWallId: "",
    viewMode: "exterior",
    unit: "imperial",
    currency: "USD",
    versions: [],
    hydrated: false,
    savedAt: null,
    projectId: null,
    serverRevisionId: null,
    user: null,
    projects: [],
    syncStatus: "local",
    syncError: null,
    geometryError: null,
  };
}

function selectedOpening(revision: SceneRevision, preferred?: string): string {
  if (preferred && revision.openings.some((opening) => opening.id === preferred)) return preferred;
  return revision.openings[0]?.id ?? "";
}

function selectedWall(revision: SceneRevision, preferred?: string): string {
  if (preferred && revision.walls.some((wall) => wall.id === preferred)) return preferred;
  return "";
}

function geometryMessage(error: unknown): string {
  return error instanceof Error ? error.message : "That change would make the geometry invalid.";
}

function applyScene(
  state: ProjectState,
  operation: () => SceneRevision,
  selection: Partial<Pick<ProjectState, "selectedOpeningId" | "selectedWallId">> = {},
): ProjectState {
  try {
    const revision = operation();
    const openingId = selection.selectedOpeningId ?? state.selectedOpeningId;
    const wallId = selection.selectedWallId ?? "";
    const clearOpening = selection.selectedOpeningId === "";
    return {
      ...state,
      revision,
      past: [...state.past.slice(-39), state.revision],
      future: [],
      selectedOpeningId: clearOpening
        ? ""
        : revision.openings.some((opening) => opening.id === openingId)
          ? openingId
          : revision.openings[0]?.id ?? "",
      selectedWallId: revision.walls.some((wall) => wall.id === wallId) ? wallId : "",
      geometryError: null,
    };
  } catch (error) {
    return { ...state, geometryError: geometryMessage(error) };
  }
}

function reducer(state: ProjectState, action: Action): ProjectState {
  switch (action.type) {
    case "hydrate": {
      const fallback = initialState();
      const source = action.state.revision;
      const revision = source && Array.isArray(source.openings)
        ? normalizeRevision(source, DEMO_WALLS)
        : fallback.revision;
      const wallId = selectedWall(revision, action.state.selectedWallId);
      return {
        ...fallback,
        ...action.state,
        revision,
        past: (action.state.past ?? []).map((item) => normalizeRevision(item, DEMO_WALLS)),
        future: (action.state.future ?? []).map((item) => normalizeRevision(item, DEMO_WALLS)),
        selectedOpeningId: wallId ? "" : selectedOpening(revision, action.state.selectedOpeningId),
        selectedWallId: wallId,
        versions: action.state.versions ?? [],
        projectId: action.state.projectId ?? null,
        serverRevisionId: action.state.serverRevisionId ?? null,
        hydrated: true,
        syncStatus: "local",
        geometryError: null,
      };
    }
    case "load-project": {
      const cached = action.cached;
      const sameProject = cached?.projectId === action.data.project.id;
      const serverRevision = normalizeRevision(action.data.revision, DEMO_WALLS);
      const localRevision = sameProject && cached ? normalizeRevision(cached.revision, DEMO_WALLS) : undefined;
      const localIsUnsynced = Boolean(localRevision && localRevision.id !== serverRevision.id);
      const canReplay = localIsUnsynced && cached?.serverRevisionId === serverRevision.id;
      const diverged = localIsUnsynced && !canReplay;
      const revision = canReplay && localRevision ? localRevision : serverRevision;
      const wallId = sameProject ? selectedWall(revision, cached?.selectedWallId) : "";
      const projects = action.data.projects ?? [
        action.data.project,
        ...state.projects.filter((project) => project.id !== action.data.project.id),
      ];
      const now = new Date().toISOString();
      return {
        ...state,
        revision,
        past: sameProject ? (cached?.past ?? []).map((item) => normalizeRevision(item, DEMO_WALLS)) : [],
        future: sameProject ? (cached?.future ?? []).map((item) => normalizeRevision(item, DEMO_WALLS)) : [],
        selectedOpeningId: wallId ? "" : selectedOpening(revision, sameProject ? cached?.selectedOpeningId : undefined),
        selectedWallId: wallId,
        viewMode: sameProject ? cached?.viewMode ?? state.viewMode : state.viewMode,
        unit: sameProject ? cached?.unit ?? action.data.project.unit : action.data.project.unit,
        currency: sameProject ? cached?.currency ?? action.data.project.currency : action.data.project.currency,
        versions: action.data.versions,
        hydrated: true,
        savedAt: now,
        projectId: action.data.project.id,
        serverRevisionId: serverRevision.id,
        user: action.data.user ?? state.user,
        projects,
        syncStatus: canReplay ? "local" : diverged ? "conflict" : "synced",
        syncError: diverged
          ? "This house changed on another device before this copy could save. The server copy is open; the unsynced local copy stays cached on this device."
          : null,
        geometryError: null,
      };
    }
    case "select-opening":
      return { ...state, selectedOpeningId: action.openingId, selectedWallId: "", geometryError: null };
    case "select-wall":
      return { ...state, selectedWallId: action.wallId, selectedOpeningId: "", geometryError: null };
    case "set-view":
      return { ...state, viewMode: action.viewMode };
    case "set-unit":
      return { ...state, unit: action.unit };
    case "set-currency":
      return { ...state, currency: action.currency };
    case "dismiss-geometry-error":
      return { ...state, geometryError: null };
    case "edit-opening":
      return applyScene(state, () => updateOpening(state.revision, action.openingId, action.changes));
    case "add-opening": {
      try {
        const { revision, opening } = addOpeningToScene(state.revision, action.wallId, action.kind);
        return {
          ...state,
          revision,
          past: [...state.past.slice(-39), state.revision],
          future: [],
          selectedOpeningId: opening.id,
          selectedWallId: "",
          geometryError: null,
        };
      } catch (error) {
        return { ...state, geometryError: geometryMessage(error) };
      }
    }
    case "delete-opening": {
      const hostWallId = state.revision.openings.find((opening) => opening.id === action.openingId)?.hostWallId ?? "";
      return applyScene(
        state,
        () => deleteOpeningFromScene(state.revision, action.openingId),
        { selectedOpeningId: "", selectedWallId: hostWallId },
      );
    }
    case "reclassify-opening":
      return applyScene(
        state,
        () => reclassifySceneOpening(state.revision, action.openingId, action.openingType),
      );
    case "move-opening":
      return applyScene(
        state,
        () => moveOpeningToWall(state.revision, action.openingId, action.wallId),
      );
    case "add-wall": {
      try {
        const wall = action.wall ?? createDefaultWall(state.revision);
        const revision = addWallToScene(state.revision, wall);
        return {
          ...state,
          revision,
          past: [...state.past.slice(-39), state.revision],
          future: [],
          selectedWallId: wall.id,
          selectedOpeningId: "",
          geometryError: null,
        };
      } catch (error) {
        return { ...state, geometryError: geometryMessage(error) };
      }
    }
    case "edit-wall":
      return applyScene(
        state,
        () => updateWall(state.revision, action.wallId, action.changes),
        { selectedWallId: action.wallId },
      );
    case "delete-wall":
      return applyScene(
        state,
        () => deleteWallFromScene(state.revision, action.wallId),
        { selectedWallId: "", selectedOpeningId: "" },
      );
    case "confirm-all": {
      const revision = createRevision(
        state.revision,
        state.revision.openings.map((opening) => ({ ...opening, reviewStatus: "confirmed" })),
      );
      return {
        ...state,
        revision,
        past: [...state.past.slice(-39), state.revision],
        future: [],
        geometryError: null,
      };
    }
    case "undo": {
      const previous = state.past.at(-1);
      if (!previous) return state;
      const openingExists = previous.openings.some((opening) => opening.id === state.selectedOpeningId);
      const wallExists = previous.walls.some((wall) => wall.id === state.selectedWallId);
      return {
        ...state,
        revision: previous,
        past: state.past.slice(0, -1),
        future: [state.revision, ...state.future],
        selectedOpeningId: wallExists ? "" : openingExists ? state.selectedOpeningId : previous.openings[0]?.id ?? "",
        selectedWallId: wallExists ? state.selectedWallId : "",
        geometryError: null,
      };
    }
    case "redo": {
      const next = state.future[0];
      if (!next) return state;
      const openingExists = next.openings.some((opening) => opening.id === state.selectedOpeningId);
      const wallExists = next.walls.some((wall) => wall.id === state.selectedWallId);
      return {
        ...state,
        revision: next,
        past: [...state.past, state.revision],
        future: state.future.slice(1),
        selectedOpeningId: wallExists ? "" : openingExists ? state.selectedOpeningId : next.openings[0]?.id ?? "",
        selectedWallId: wallExists ? state.selectedWallId : "",
        geometryError: null,
      };
    }
    case "add-version":
      return { ...state, versions: [action.version, ...state.versions] };
    case "restore-version": {
      const version = state.versions.find((candidate) => candidate.id === action.versionId);
      if (!version) return state;
      const restored = normalizeRevision(version.revision, DEMO_WALLS);
      const revision = { ...restored, id: createRevisionId(), parentId: state.revision.id };
      const openingExists = revision.openings.some((opening) => opening.id === state.selectedOpeningId);
      const wallExists = revision.walls.some((wall) => wall.id === state.selectedWallId);
      const wallId = wallExists ? state.selectedWallId : "";
      return {
        ...state,
        revision,
        past: [...state.past.slice(-39), state.revision],
        future: [],
        selectedOpeningId: wallId ? "" : openingExists ? state.selectedOpeningId : revision.openings[0]?.id ?? "",
        selectedWallId: wallId,
        geometryError: null,
      };
    }
    case "set-user":
      return {
        ...state,
        user: action.user,
        projects: action.projects ?? state.projects,
      };
    case "mark-syncing":
      return { ...state, syncStatus: "syncing", syncError: null };
    case "mark-synced":
      return {
        ...state,
        serverRevisionId: action.revisionId,
        syncStatus: "synced",
        syncError: null,
        savedAt: action.savedAt,
      };
    case "mark-offline":
      return { ...state, syncStatus: "offline", syncError: action.message };
    case "mark-conflict":
      return { ...state, syncStatus: "conflict", syncError: action.message };
    case "mark-saved":
      return { ...state, savedAt: action.savedAt };
    default:
      return state;
  }
}

function readCache(): CachedProject | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as Partial<CachedProject>;
    if (!parsed.revision || !Array.isArray(parsed.revision.openings)) return null;
    return {
      revision: normalizeRevision(parsed.revision, DEMO_WALLS),
      past: (parsed.past ?? []).map((item) => normalizeRevision(item, DEMO_WALLS)),
      future: (parsed.future ?? []).map((item) => normalizeRevision(item, DEMO_WALLS)),
      selectedOpeningId: parsed.selectedOpeningId ?? parsed.revision.openings[0]?.id ?? "",
      selectedWallId: parsed.selectedWallId ?? "",
      viewMode: parsed.viewMode ?? "exterior",
      unit: parsed.unit ?? "imperial",
      currency: parsed.currency ?? "USD",
      versions: parsed.versions ?? [],
      projectId: parsed.projectId ?? null,
      serverRevisionId: parsed.serverRevisionId ?? null,
    };
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

interface ProjectContextValue {
  state: ProjectState;
  dispatch: React.Dispatch<Action>;
  flushPending: () => Promise<string | null>;
  saveVersion: (name: string) => Promise<void>;
  retrySync: () => Promise<void>;
  reloadProject: () => Promise<void>;
  switchProject: (projectId: string) => Promise<void>;
  createProject: (name?: string) => Promise<void>;
  renameProject: (name: string) => Promise<void>;
  setUnit: (unit: UnitSystem) => void;
  setCurrency: (currency: Currency) => void;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);
let bootstrapPromise: Promise<ProjectStateResponse> | null = null;

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const pathname = usePathname();
  const sessionEnabled = pathname?.startsWith("/studio") ?? false;
  const syncAttemptedRef = useRef<string | null>(null);
  const settingsQueueRef = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    const cached = readCache();
    if (cached) dispatch({ type: "hydrate", state: cached });
    else dispatch({ type: "hydrate", state: {} });
  }, []);

  useEffect(() => {
    if (!sessionEnabled) return;
    if (!bootstrapPromise) {
      bootstrapPromise = bootstrapSession().catch((error) => {
        bootstrapPromise = null;
        throw error;
      });
    }
    bootstrapPromise
      .then((data) => dispatch({ type: "load-project", data, cached: readCache() }))
      .catch((error) => {
        dispatch({
          type: "mark-offline",
          message: error instanceof ApiError ? error.message : "The project server could not be reached.",
        });
      });
  }, [sessionEnabled]);

  const persistedProject = useMemo(
    () => ({
      revision: state.revision,
      past: state.past,
      future: state.future,
      selectedOpeningId: state.selectedOpeningId,
      selectedWallId: state.selectedWallId,
      viewMode: state.viewMode,
      unit: state.unit,
      currency: state.currency,
      versions: state.versions,
      projectId: state.projectId,
      serverRevisionId: state.serverRevisionId,
    }),
    [
      state.revision,
      state.past,
      state.future,
      state.selectedOpeningId,
      state.selectedWallId,
      state.viewMode,
      state.unit,
      state.currency,
      state.versions,
      state.projectId,
      state.serverRevisionId,
    ],
  );

  useEffect(() => {
    if (!state.hydrated) return;
    const timer = window.setTimeout(() => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persistedProject));
      dispatch({ type: "mark-saved", savedAt: new Date().toISOString() });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [state.hydrated, persistedProject]);

  useEffect(() => {
    if (!sessionEnabled || !state.hydrated || !state.projectId || !state.serverRevisionId) return;
    if (state.revision.id === state.serverRevisionId) {
      if (state.syncStatus !== "synced") {
        dispatch({ type: "mark-synced", revisionId: state.serverRevisionId, savedAt: new Date().toISOString() });
      }
      return;
    }
    if (state.syncStatus === "conflict") return;
    if (syncAttemptedRef.current === state.revision.id && state.syncStatus !== "synced") return;

    const timer = window.setTimeout(() => {
      syncAttemptedRef.current = state.revision.id;
      dispatch({ type: "mark-syncing" });
      saveRevisionApi(state.projectId as string, {
        baseRevisionId: state.serverRevisionId as string,
        revision: state.revision,
      })
        .then(({ revision, savedAt }) => dispatch({ type: "mark-synced", revisionId: revision.id, savedAt }))
        .catch((error) => {
          if (error instanceof ApiError && error.status === 409) {
            dispatch({ type: "mark-conflict", message: error.message });
          } else {
            dispatch({
              type: "mark-offline",
              message: error instanceof Error ? error.message : "The latest change could not be saved to the server.",
            });
          }
        });
    }, 550);
    return () => window.clearTimeout(timer);
  }, [sessionEnabled, state.hydrated, state.projectId, state.serverRevisionId, state.revision, state.syncStatus]);

  const flushPending = async (): Promise<string | null> => {
    if (!state.projectId || !state.serverRevisionId) return null;
    if (state.revision.id === state.serverRevisionId) return state.serverRevisionId;
    try {
      const { revision, savedAt } = await saveRevisionApi(state.projectId, {
        baseRevisionId: state.serverRevisionId,
        revision: state.revision,
      });
      dispatch({ type: "mark-synced", revisionId: revision.id, savedAt });
      return revision.id;
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        dispatch({ type: "mark-conflict", message: error.message });
      } else {
        dispatch({
          type: "mark-offline",
          message: error instanceof Error ? error.message : "The latest change could not be saved to the server.",
        });
      }
      throw error;
    }
  };

  const saveVersion = async (name: string) => {
    const versionName = name.trim() || `Option ${state.versions.length + 1}`;
    const version: DesignVersion = {
      id: createRevisionId(),
      name: versionName,
      savedAt: new Date().toISOString(),
      revision: state.revision,
    };
    dispatch({ type: "add-version", version });

    if (!state.projectId || !state.serverRevisionId) return;
    const revisionId = (await flushPending()) ?? state.revision.id;
    await saveVersionApi(state.projectId, { name: versionName, revisionId });
  };

  const retrySync = async () => {
    if (!state.projectId || !state.serverRevisionId || state.revision.id === state.serverRevisionId) return;
    syncAttemptedRef.current = null;
    dispatch({ type: "mark-syncing" });
    try {
      const { revision, savedAt } = await saveRevisionApi(state.projectId, {
        baseRevisionId: state.serverRevisionId,
        revision: state.revision,
      });
      dispatch({ type: "mark-synced", revisionId: revision.id, savedAt });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        dispatch({ type: "mark-conflict", message: error.message });
      } else {
        dispatch({
          type: "mark-offline",
          message: error instanceof Error ? error.message : "The latest change could not be saved to the server.",
        });
      }
    }
  };

  const reloadProject = async () => {
    if (!state.projectId) return;
    const data = await fetchProject(state.projectId);
    syncAttemptedRef.current = null;
    dispatch({ type: "load-project", data, cached: null });
  };

  const switchProject = async (projectId: string) => {
    await flushPending();
    const data = await fetchProject(projectId);
    syncAttemptedRef.current = null;
    dispatch({ type: "load-project", data, cached: readCache() });
  };

  const createProject = async (name?: string) => {
    await flushPending();
    const data = await createProjectApi(name);
    syncAttemptedRef.current = null;
    dispatch({ type: "load-project", data, cached: null });
  };

  const renameProject = async (name: string) => {
    if (!state.projectId) return;
    await flushPending();
    const data = await renameProjectApi(state.projectId, name);
    syncAttemptedRef.current = null;
    dispatch({ type: "load-project", data, cached: null });
  };

  const syncPreference = (input: { unit?: UnitSystem; currency?: Currency }) => {
    const projectId = state.projectId;
    if (!projectId) return;
    settingsQueueRef.current = settingsQueueRef.current
      .then(() => updateProjectSettingsApi(projectId, input))
      .catch(() => {
        // The preference remains local; geometry and versions are unaffected.
      });
  };

  const setUnit = (unit: UnitSystem) => {
    dispatch({ type: "set-unit", unit });
    syncPreference({ unit });
  };

  const setCurrency = (currency: Currency) => {
    dispatch({ type: "set-currency", currency });
    syncPreference({ currency });
  };

  const value = useMemo(
    () => ({
      state,
      dispatch,
      flushPending,
      saveVersion,
      retrySync,
      reloadProject,
      switchProject,
      createProject,
      renameProject,
      setUnit,
      setCurrency,
    }),
    // The callbacks close over the current state by design; rebuild when state changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state],
  );

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProject() {
  const context = useContext(ProjectContext);
  if (!context) throw new Error("useProject must be used inside ProjectProvider");
  return context;
}
