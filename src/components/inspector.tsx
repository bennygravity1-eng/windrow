"use client";

import { useState, type ReactNode } from "react";
import { AlertCircle, Check, ChevronDown, Eye, Info, Plus, Trash2 } from "lucide-react";
import { FINISHES, GRIDS, HARDWARE, eligibleProducts, getProduct } from "@/lib/catalog";
import { estimateOpening, formatRange } from "@/lib/pricing";
import {
  dimensionInputValue,
  dimensionToMm,
  formatDimension,
  formatOpeningSize,
  wallBaseHeight,
  wallLength,
} from "@/lib/scene";
import { wallAngle } from "@/lib/house-geometry";
import type { Opening, OpeningKind, OpeningType, Wall } from "@/lib/scene";
import { useProject } from "@/components/project-store";

interface DimensionFieldProps {
  label: string;
  valueMm: number;
  unit: "imperial" | "metric";
  minMm: number;
  maxMm: number;
  onCommit: (valueMm: number) => void;
}

function DimensionField({ label, valueMm: propsValueMm, unit, minMm, maxMm, onCommit }: DimensionFieldProps) {
  const [text, setText] = useState(dimensionInputValue(propsValueMm, unit));
  const [error, setError] = useState("");
  const suffix = unit === "imperial" ? "in" : "mm";

  const commit = () => {
    const value = Number(text);
    if (!Number.isFinite(value)) {
      setError("Enter a number, such as 60.");
      return;
    }
    const valueMm = dimensionToMm(value, unit);
    if (valueMm < minMm || valueMm > maxMm) {
      setError(`Allowed range: ${formatDimension(minMm, unit)}–${formatDimension(maxMm, unit)}.`);
      return;
    }
    setError("");
    onCommit(valueMm);
    setText(dimensionInputValue(propsValueMm, unit));
  };

  return (
    <label className={`dimension-field ${error ? "has-error" : ""}`}>
      <span>{label}</span>
      <span className="dimension-field__input">
        <input
          value={text}
          inputMode="decimal"
          onChange={(event) => setText(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
          aria-describedby={error ? `${label.replace(/\s/g, "-")}-error` : undefined}
        />
        <span>{suffix}</span>
      </span>
      {error && <small id={`${label.replace(/\s/g, "-")}-error`} role="alert">{error}</small>}
    </label>
  );
}

function AngleField({ value, onCommit }: { value: number; onCommit: (degrees: number) => void }) {
  const [text, setText] = useState(value.toFixed(1));
  const [error, setError] = useState("");
  const commit = () => {
    const next = Number(text);
    if (!Number.isFinite(next) || next < 0 || next >= 360) {
      setError("Use an angle from 0 to 359.9 degrees.");
      return;
    }
    setError("");
    onCommit(next);
    setText(value.toFixed(1));
  };
  return (
    <label className={`dimension-field ${error ? "has-error" : ""}`}>
      <span>Direction</span>
      <span className="dimension-field__input">
        <input value={text} inputMode="decimal" onChange={(event) => setText(event.target.value)} onBlur={commit} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />
        <span>°</span>
      </span>
      {error && <small role="alert">{error}</small>}
    </label>
  );
}

function GeometryNotice() {
  const { state, dispatch } = useProject();
  if (!state.geometryError) return null;
  return (
    <div className="inline-warning geometry-notice" role="alert">
      <AlertCircle size={17} />
      <span>{state.geometryError}</span>
      <button type="button" className="button button--text" onClick={() => dispatch({ type: "dismiss-geometry-error" })}>Dismiss</button>
    </div>
  );
}

function EditSection({
  title,
  summary,
  defaultOpen = false,
  children,
}: {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={`edit-section ${open ? "is-open" : ""}`}>
      <button
        type="button"
        className="edit-section__summary"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="edit-section__titles">
          <span className="edit-section__title">{title}</span>
          {summary && <small className="edit-section__hint">{summary}</small>}
        </span>
        <ChevronDown size={20} className="edit-section__chevron" aria-hidden="true" />
      </button>
      {open && <div className="edit-section__body">{children}</div>}
    </section>
  );
}

export function Inspector() {
  const { state } = useProject();
  const wall = state.revision.walls.find((candidate) => candidate.id === state.selectedWallId);
  if (wall) return <WallInspector wall={wall} />;
  return <OpeningInspector />;
}

function WallInspector({ wall }: { wall: Wall }) {
  const { state, dispatch } = useProject();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const index = state.revision.walls.findIndex((candidate) => candidate.id === wall.id);
  const length = wallLength(wall);
  const angle = ((wallAngle(wall) * 180) / Math.PI + 360) % 360;
  const hosted = state.revision.openings.filter((opening) => opening.hostWallId === wall.id);

  const edit = (changes: Partial<Wall>) => dispatch({ type: "edit-wall", wallId: wall.id, changes });
  const setStart = (x: number, y: number) => {
    const dx = x - wall.start[0];
    const dy = y - wall.start[1];
    edit({
      start: [x, y],
      end: [wall.end[0] + dx, wall.end[1] + dy],
    });
  };
  const setLength = (nextLength: number) => {
    const radians = wallAngle(wall);
    edit({
      end: [
        wall.start[0] + Math.cos(radians) * nextLength,
        wall.start[1] + Math.sin(radians) * nextLength,
      ],
    });
  };
  const setDirection = (degrees: number) => {
    const radians = (degrees * Math.PI) / 180;
    edit({
      end: [
        wall.start[0] + Math.cos(radians) * length,
        wall.start[1] + Math.sin(radians) * length,
      ],
    });
  };
  const addOpening = (kind: OpeningKind) => dispatch({ type: "add-opening", wallId: wall.id, kind });

  return (
    <aside className="inspector" aria-label={`Wall ${index + 1} details`}>
      <div className="inspector__heading">
        <div>
          <span className="inspector__eyebrow">Wall{wallBaseHeight(wall) > 0 ? " · Upper floor" : ""}</span>
          <h2>Wall {index + 1}</h2>
          <span className="inspector__sub">{hosted.length === 0 ? "No windows or doors" : `${hosted.length} ${hosted.length === 1 ? "window or door" : "windows or doors"}`}</span>
        </div>
      </div>
      <GeometryNotice />

      <EditSection title="Size" summary={`${formatDimension(length, state.unit)} long`} defaultOpen>
        <div className="dimension-grid">
          <DimensionField key={`${wall.id}-length-${length}-${state.unit}`} label="Length" valueMm={length} unit={state.unit} minMm={500} maxMm={100_000} onCommit={setLength} />
          <AngleField key={`${wall.id}-angle-${angle}`} value={angle} onCommit={setDirection} />
          <DimensionField key={`${wall.id}-height-${wall.heightMm}-${state.unit}`} label="Wall height" valueMm={wall.heightMm} unit={state.unit} minMm={2_000} maxMm={6_000} onCommit={(heightMm) => edit({ heightMm })} />
          <DimensionField key={`${wall.id}-thickness-${wall.thicknessMm}-${state.unit}`} label="Thickness" valueMm={wall.thicknessMm} unit={state.unit} minMm={50} maxMm={600} onCommit={(thicknessMm) => edit({ thicknessMm })} />
        </div>
      </EditSection>

      <EditSection title="Move this wall" summary="Corner position">
        <div className="dimension-grid">
          <DimensionField key={`${wall.id}-x-${wall.start[0]}-${state.unit}`} label="Left to right" valueMm={wall.start[0]} unit={state.unit} minMm={-200_000} maxMm={200_000} onCommit={(x) => setStart(x, wall.start[1])} />
          <DimensionField key={`${wall.id}-y-${wall.start[1]}-${state.unit}`} label="Front to back" valueMm={wall.start[1]} unit={state.unit} minMm={-200_000} maxMm={200_000} onCommit={(y) => setStart(wall.start[0], y)} />
        </div>
      </EditSection>

      <EditSection title="Windows and doors" summary={`${hosted.length}`}>
        <div className="wall-actions">
          <button type="button" className="button button--secondary" onClick={() => addOpening("window")}><Plus size={18} /> Window</button>
          <button type="button" className="button button--secondary" onClick={() => addOpening("door")}><Plus size={18} /> Door</button>
          <button type="button" className="button button--secondary" onClick={() => addOpening("sliding-door")}><Plus size={18} /> Patio</button>
        </div>
        {hosted.length > 0 && (
          <div className="wall-openings">
            {hosted.map((opening) => (
              <button
                type="button"
                key={opening.id}
                className="wall-opening-row"
                onClick={() => dispatch({ type: "select-opening", openingId: opening.id })}
              >
                <strong>{opening.shortId}</strong>
                <span>{opening.label}</span>
                <span>{formatDimension(opening.widthMm, state.unit)}</span>
              </button>
            ))}
          </div>
        )}
      </EditSection>

      <EditSection title="Remove this wall" summary="You can undo">
        <p className="field-hint">
          {hosted.length === 0
            ? "This wall has no windows or doors."
            : `Removing this wall also removes the ${hosted.length === 1 ? "window or door" : `${hosted.length} windows and doors`} on it.`}
          {" "}You can undo if you change your mind.
        </p>
        {confirmDelete ? (
          <div className="delete-confirm">
            <span>Remove Wall {index + 1}?</span>
            <div>
              <button
                type="button"
                className="button button--danger"
                onClick={() => dispatch({ type: "delete-wall", wallId: wall.id })}
              >
                Remove wall
              </button>
              <button type="button" className="button button--text" onClick={() => setConfirmDelete(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <button type="button" className="button button--secondary button--full inspector-delete" onClick={() => setConfirmDelete(true)}><Trash2 size={18} /> Remove this wall</button>
        )}
      </EditSection>
    </aside>
  );
}

function OpeningInspector() {
  const { state, dispatch } = useProject();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const opening = state.revision.openings.find((candidate) => candidate.id === state.selectedOpeningId);

  if (!opening) {
    const noWalls = state.revision.walls.length === 0;
    return (
      <aside className="inspector" aria-label="Details">
        <GeometryNotice />
        <div className="empty-state">
          <strong>{noWalls ? "This home has no walls yet" : "Nothing selected"}</strong>
          <span>
            {noWalls
              ? "Add a wall in Plan view, or choose Add a wall on the left. Then you can add windows and doors."
              : "Choose a window, door, or wall on the picture. You can also pick one from the list on the left."}
          </span>
        </div>
      </aside>
    );
  }

  const currentProduct = getProduct(opening.productId);
  const eligible = eligibleProducts(opening);
  const estimate = estimateOpening(opening, state.currency);
  const hostWall = state.revision.walls.find((wall) => wall.id === opening.hostWallId);
  const hostLength = hostWall ? wallLength(hostWall) : 0;
  const edit = (changes: Partial<Opening>) => {
    dispatch({ type: "edit-opening", openingId: opening.id, changes });
  };
  const kindLabel = opening.kind === "window" ? "Window" : opening.kind === "sliding-door" ? "Patio door" : "Door";
  const sizeLabel = formatOpeningSize(opening.widthMm, opening.heightMm, state.unit);

  return (
    <aside className="inspector" aria-label={`${opening.label} details`}>
      <div className="inspector__heading">
        <div>
          <span className="inspector__eyebrow">{kindLabel} {opening.shortId}{hostWall && wallBaseHeight(hostWall) > 0 ? " · Upper floor" : ""}</span>
          <h2>{opening.label}</h2>
          <span className="inspector__sub">{sizeLabel}</span>
        </div>
        <button type="button" className="button button--secondary inspector__inside" onClick={() => dispatch({ type: "set-view", viewMode: "interior" })}><Eye size={18} /> See inside</button>
      </div>
      <GeometryNotice />

      <div className="inspector-price" aria-live="polite" aria-atomic="true">
        <span>Estimated price for this {opening.kind === "window" ? "window" : "door"}</span>
        <strong>{estimate ? formatRange(estimate, state.currency) : "Price unavailable"}</strong>
        <span>Product only · demo price</span>
      </div>

      {opening.reviewStatus === "needs_review" && (
        <div className="inspector-review">
          <span className="badge badge--warning"><AlertCircle size={15} /> Check the size</span>
          <button type="button" className="button button--primary button--full" onClick={() => edit({ reviewStatus: "confirmed" })}><Check size={18} /> Size looks right</button>
        </div>
      )}

      <EditSection title="Size and position" summary={state.unit === "imperial" ? "Inches" : "Millimetres"} defaultOpen>
        <label className="select-field"><span>Wall</span>
          <select value={opening.hostWallId} onChange={(event) => dispatch({ type: "move-opening", openingId: opening.id, wallId: event.target.value })}>
            {state.revision.walls.map((wall, index) => <option key={wall.id} value={wall.id}>{wallBaseHeight(wall) > 0 ? "Upper floor · " : ""}Wall {index + 1} · {formatDimension(wallLength(wall), state.unit)}</option>)}
          </select>
        </label>
        <div className="dimension-grid">
          <DimensionField
            key={`${opening.id}-position-${opening.positionAlongWallMm}-${state.unit}`}
            label="Position on wall"
            valueMm={opening.positionAlongWallMm}
            unit={state.unit}
            minMm={opening.widthMm / 2}
            maxMm={Math.max(opening.widthMm / 2, hostLength - opening.widthMm / 2)}
            onCommit={(positionAlongWallMm) => edit({ positionAlongWallMm })}
          />
          <DimensionField key={`${opening.id}-width-${opening.widthMm}-${state.unit}`} label="Width" valueMm={opening.widthMm} unit={state.unit} minMm={300} maxMm={5000} onCommit={(widthMm) => edit({ widthMm })} />
          <DimensionField key={`${opening.id}-height-${opening.heightMm}-${state.unit}`} label="Height" valueMm={opening.heightMm} unit={state.unit} minMm={300} maxMm={3000} onCommit={(heightMm) => edit({ heightMm })} />
          {opening.kind === "window" && (
            <DimensionField key={`${opening.id}-sill-${opening.sillHeightMm}-${state.unit}`} label="Height above floor" valueMm={opening.sillHeightMm} unit={state.unit} minMm={0} maxMm={2400} onCommit={(sillHeightMm) => edit({ sillHeightMm })} />
          )}
        </div>
      </EditSection>

      <EditSection title="Style and price" summary={currentProduct?.series ?? "Choose a style"}>
        <label className="select-field"><span>Type</span>
          <select value={opening.type} onChange={(event) => dispatch({ type: "reclassify-opening", openingId: opening.id, openingType: event.target.value as OpeningType })}>
            <optgroup label="Windows">
              {(["casement", "double-hung", "slider", "fixed", "awning", "picture", "bay"] as const).map((type) => <option key={type} value={type}>{TYPE_LABELS[type]}</option>)}
            </optgroup>
            <optgroup label="Doors">
              {(["entry", "french", "patio"] as const).map((type) => <option key={type} value={type}>{TYPE_LABELS[type]}</option>)}
            </optgroup>
          </select>
        </label>
        <p className="field-hint">Changing the type keeps the current size. If it no longer fits, choose another style below.</p>

        <h4 className="edit-subtitle">Choose a style</h4>
        {eligible.length === 0 && <div className="inline-warning"><AlertCircle size={17} /><span>No styles fit this size. Change the width or height to see options.</span></div>}
        <div className="product-options">
          {eligible.map((product) => (
            <button
              type="button"
              key={product.id}
              className={`product-option ${opening.productId === product.id ? "is-selected" : ""}`}
              onClick={() => edit({ productId: product.id })}
              aria-pressed={opening.productId === product.id}
            >
              <span className="product-option__top"><strong>{product.series}</strong>{opening.productId === product.id && <Check size={18} />}</span>
              <span>{product.description}</span>
              <small>{formatRange(product.prices[state.currency], state.currency)}</small>
            </button>
          ))}
        </div>
        {currentProduct && !estimate && <div className="inline-warning"><Info size={17} /><span>{currentProduct.name} does not fit the current size and cannot be priced.</span></div>}

        <h4 className="edit-subtitle">Frame color</h4>
        <FinishGroup label="Outside color" value={opening.exteriorFinish} onChange={(exteriorFinish) => edit({ exteriorFinish })} />
        <FinishGroup label="Inside color" value={opening.interiorFinish} onChange={(interiorFinish) => edit({ interiorFinish })} />

        {opening.kind === "window" && (
          <>
            <h4 className="edit-subtitle">Panes</h4>
            <div className="segmented-control segmented-control--wrap" aria-label="Pane pattern">
              {GRIDS.map((grid) => <button key={grid.id} type="button" className={opening.grid === grid.id ? "is-active" : ""} onClick={() => edit({ grid: grid.id })}>{grid.name}</button>)}
            </div>
            <label className="select-field"><span>Glass</span><select value={opening.glass} onChange={(event) => edit({ glass: event.target.value })}><option value="clear">Clear glass</option><option value="low-e">Low-E energy glass</option><option value="laminated">Laminated safety glass</option></select></label>
          </>
        )}

        <label className="select-field"><span>Handle</span><select value={opening.hardware} onChange={(event) => edit({ hardware: event.target.value })}>{HARDWARE.map((hardware) => <option key={hardware.id} value={hardware.id}>{hardware.name}</option>)}</select></label>
      </EditSection>

      <EditSection title={`Remove this ${opening.kind === "window" ? "window" : "door"}`} summary="You can undo">
        {confirmDelete ? (
          <div className="delete-confirm">
            <span>Remove {opening.label}?</span>
            <div>
              <button type="button" className="button button--danger" onClick={() => dispatch({ type: "delete-opening", openingId: opening.id })}>Remove {kindLabel.toLowerCase()}</button>
              <button type="button" className="button button--text" onClick={() => setConfirmDelete(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <button type="button" className="button button--secondary button--full inspector-delete" onClick={() => setConfirmDelete(true)}><Trash2 size={18} /> Remove this {opening.kind === "window" ? "window" : "door"}</button>
        )}
      </EditSection>
    </aside>
  );
}

const TYPE_LABELS: Record<OpeningType, string> = {
  casement: "Casement window",
  "double-hung": "Double-hung window",
  slider: "Slider window",
  fixed: "Fixed window",
  awning: "Awning window",
  picture: "Picture window",
  bay: "Bay window",
  bow: "Bow window",
  entry: "Entry door",
  french: "French door",
  patio: "Sliding patio door",
};

function FinishGroup({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="finish-group">
      <span>{label}</span>
      <div className="finish-swatches">
        {FINISHES.map((finish) => (
          <button
            type="button"
            key={finish.id}
            className={`finish-swatch ${value === finish.id ? "is-selected" : ""}`}
            onClick={() => onChange(finish.id)}
            aria-label={`${label}: ${finish.name}`}
            aria-pressed={value === finish.id}
            title={finish.name}
          >
            <span style={{ backgroundColor: finish.hex }} />
            {value === finish.id && <Check size={15} />}
          </button>
        ))}
      </div>
      <small>{FINISHES.find((finish) => finish.id === value)?.name}</small>
    </div>
  );
}
