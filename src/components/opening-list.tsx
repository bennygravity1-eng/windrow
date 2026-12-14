"use client";

import { useMemo, useState } from "react";
import { AlertCircle, AppWindow, Check, DoorOpen, Plus, Search, Square, X } from "lucide-react";
import { useProject } from "@/components/project-store";
import { addOpening as addOpeningToScene, createDefaultWall, formatDimension, formatOpeningSize, wallBaseHeight, wallLength } from "@/lib/scene";
import type { OpeningKind } from "@/lib/scene";

interface OpeningListProps {
  onSelect?: (openingId: string) => void;
  onSelectWall?: (wallId: string) => void;
}

const OPENING_KINDS: Array<{ id: OpeningKind; label: string }> = [
  { id: "window", label: "Window" },
  { id: "door", label: "Door" },
  { id: "sliding-door", label: "Patio door" },
];

const KIND_LABELS: Record<OpeningKind, string> = {
  window: "Window",
  door: "Door",
  "sliding-door": "Patio door",
};

export function OpeningList({ onSelect, onSelectWall }: OpeningListProps) {
  const { state, dispatch } = useProject();
  const [tab, setTab] = useState<"openings" | "walls">("openings");
  const [query, setQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [notice, setNotice] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [targetWallId, setTargetWallId] = useState("");
  const [kind, setKind] = useState<OpeningKind>("window");

  const openings = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return state.revision.openings;
    return state.revision.openings.filter((opening) =>
      `${opening.shortId} ${opening.label} ${opening.type}`.toLowerCase().includes(normalized),
    );
  }, [state.revision.openings, query]);

  const currentWallId = state.selectedWallId
    || state.revision.openings.find((opening) => opening.id === state.selectedOpeningId)?.hostWallId
    || state.revision.walls[0]?.id
    || "";

  const selectOpening = (openingId: string) => {
    if (onSelect) onSelect(openingId);
    else dispatch({ type: "select-opening", openingId });
  };

  const selectWall = (wallId: string) => {
    if (onSelectWall) onSelectWall(wallId);
    else dispatch({ type: "select-wall", wallId });
  };

  const toggleSearch = () => {
    if (showSearch) setQuery("");
    setShowSearch((value) => !value);
  };

  const changeTab = (next: "openings" | "walls") => {
    setTab(next);
    setAddOpen(false);
    setNotice("");
  };

  const openAdd = () => {
    if (state.revision.walls.length === 0) {
      setTab("walls");
      setNotice("Start by adding a wall. Then you can add windows and doors to it.");
      return;
    }
    setTargetWallId(currentWallId);
    setNotice("");
    setAddOpen(true);
  };

  const addOpening = () => {
    if (!targetWallId) {
      setNotice("Choose a wall for the new window or door.");
      return;
    }
    try {
      addOpeningToScene(state.revision, targetWallId, kind);
      dispatch({ type: "add-opening", wallId: targetWallId, kind });
      setAddOpen(false);
      setNotice("Added to your home.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "That window or door could not be added.");
    }
  };

  const addWall = () => {
    const anchor = state.revision.walls.find((wall) => wall.id === state.selectedWallId);
    const wall = createDefaultWall(state.revision, anchor ? wallBaseHeight(anchor) : 0);
    dispatch({ type: "add-wall", wall });
    selectWall(wall.id);
    setNotice("Wall added. Drag its ends in Plan, or type a length on the right.");
  };

  return (
    <aside className="opening-panel" aria-label="Your windows, doors, and walls">
      <div className="opening-panel__header">
        <div>
          <h2>Your home</h2>
          <p className="opening-panel__count">
            {tab === "openings"
              ? `${state.revision.openings.length} ${state.revision.openings.length === 1 ? "window or door" : "windows and doors"}`
              : `${state.revision.walls.length} ${state.revision.walls.length === 1 ? "wall" : "walls"}`}
          </p>
        </div>
        {tab === "openings" && (
          <button
            type="button"
            className={`find-button ${showSearch ? "is-active" : ""}`}
            onClick={toggleSearch}
            aria-expanded={showSearch}
            aria-label={showSearch ? "Close search" : "Find a window or door"}
            title={showSearch ? "Close search" : "Find a window or door"}
          >
            {showSearch ? <X size={20} /> : <Search size={20} />}
          </button>
        )}
      </div>

      <div className="segmented-control panel-tabs" aria-label="Choose windows and doors or walls">
        <button type="button" className={tab === "openings" ? "is-active" : ""} onClick={() => changeTab("openings")}>Windows &amp; doors</button>
        <button type="button" className={tab === "walls" ? "is-active" : ""} onClick={() => changeTab("walls")}>Walls</button>
      </div>

      {tab === "openings" && (
        <>
          {showSearch && (
            <label className="search-field search-field--compact">
              <Search size={18} aria-hidden="true" />
              <span className="sr-only">Search windows and doors</span>
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Room name, like Kitchen"
              />
            </label>
          )}
          <div className="opening-list">
            {openings.map((opening) => {
              const selected = opening.id === state.selectedOpeningId;
              const Icon = opening.kind === "window" ? AppWindow : DoorOpen;
              const host = state.revision.walls.find((wall) => wall.id === opening.hostWallId);
              return (
                <button
                  type="button"
                  key={opening.id}
                  className={`opening-row ${selected ? "is-selected" : ""}`}
                  onClick={() => selectOpening(opening.id)}
                  aria-pressed={selected}
                >
                  <span className="opening-row__icon"><Icon size={21} /></span>
                  <span className="opening-row__body">
                    <span className="opening-row__title"><strong>{opening.label}</strong><small>{opening.shortId}</small></span>
                    <span className="opening-row__meta">
                      {host && wallBaseHeight(host) > 0 ? "Upper floor · " : ""}
                      {KIND_LABELS[opening.kind]} · {formatOpeningSize(opening.widthMm, opening.heightMm, state.unit)}
                    </span>
                    {opening.reviewStatus === "needs_review" && (
                      <span className="opening-row__source needs-review"><AlertCircle size={14} /> Check the size</span>
                    )}
                  </span>
                </button>
              );
            })}
            {openings.length === 0 && (
              <div className="empty-state compact">
                <strong>{state.revision.walls.length === 0 ? "No walls yet" : "No matches"}</strong>
                <span>
                  {state.revision.walls.length === 0
                    ? "Add a wall first. Then place windows and doors on it."
                    : "Try another room name, or clear the search."}
                </span>
                {query && <button type="button" className="button button--text" onClick={() => setQuery("")}>Clear search</button>}
              </div>
            )}
          </div>
          {addOpen ? (
            <form className="opening-add" onSubmit={(event) => { event.preventDefault(); addOpening(); }}>
              <strong className="opening-add__title">Add a window or door</strong>
              <div className="opening-kind-grid" role="group" aria-label="Window or door type">
                {OPENING_KINDS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={`opening-kind ${kind === option.id ? "is-active" : ""}`}
                    aria-pressed={kind === option.id}
                    onClick={() => setKind(option.id)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <label className="select-field"><span>Which wall?</span><select value={targetWallId} onChange={(event) => setTargetWallId(event.target.value)}>
                {state.revision.walls.map((wall, index) => <option key={wall.id} value={wall.id}>{wallBaseHeight(wall) > 0 ? "Upper floor · " : ""}Wall {index + 1} · {formatDimension(wallLength(wall), state.unit)}</option>)}
              </select></label>
              <div className="opening-add__actions">
                <button type="submit" className="button button--primary">Add to home</button>
                <button type="button" className="button button--text" onClick={() => setAddOpen(false)}>Cancel</button>
              </div>
            </form>
          ) : (
            <button type="button" className="button button--primary button--full opening-panel__add" onClick={openAdd}><Plus size={20} /> Add a window or door</button>
          )}
        </>
      )}

      {tab === "walls" && (
        <>
          <p className="field-hint panel-hint">Choose a wall to change its size or position.</p>
          <div className="opening-list wall-list">
            {state.revision.walls.map((wall, index) => {
              const selected = wall.id === state.selectedWallId;
              const hosted = state.revision.openings.filter((opening) => opening.hostWallId === wall.id).length;
              return (
                <button
                  type="button"
                  key={wall.id}
                  className={`opening-row wall-row ${selected ? "is-selected" : ""}`}
                  onClick={() => selectWall(wall.id)}
                  aria-pressed={selected}
                >
                  <span className="opening-row__icon"><Square size={20} /></span>
                  <span className="opening-row__body">
                    <span className="opening-row__title"><strong>Wall {index + 1}</strong></span>
                    <span className="opening-row__meta">{wallBaseHeight(wall) > 0 ? "Upper floor · " : ""}{formatDimension(wallLength(wall), state.unit)} long · {formatDimension(wall.thicknessMm, state.unit)} thick</span>
                    <span className="opening-row__source"><Check size={14} />{hosted === 0 ? "No windows or doors yet" : `${hosted} ${hosted === 1 ? "window or door" : "windows or doors"}`}</span>
                  </span>
                </button>
              );
            })}
            {state.revision.walls.length === 0 && <div className="empty-state compact"><strong>No walls yet</strong><span>Add a wall to start shaping your home.</span></div>}
          </div>
          <button type="button" className="button button--primary button--full opening-panel__add" onClick={addWall}><Plus size={20} /> Add a wall</button>
        </>
      )}

      {notice && <p className="opening-panel__notice" role="status">{notice}</p>}
    </aside>
  );
}
