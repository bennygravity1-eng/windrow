"use client";

import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import { useProject } from "@/components/project-store";
import { createDefaultWall, openingWorldPosition, wallBaseHeight, wallFloor, wallLength, wallLabel } from "@/lib/scene";
import { wallAngle } from "@/lib/house-geometry";
import type { SceneRevision, Slab, Wall } from "@/lib/scene";

interface PlanCanvasProps {
  revision: SceneRevision;
  selectedOpeningId: string;
  selectedWallId: string;
  onSelectOpening: (openingId: string) => void;
  onSelectWall: (wallId: string) => void;
}

interface DragState {
  wallId: string;
  handle: "start" | "end";
  point: [number, number];
}

const SNAP_MM = 100;
const MIN_VIEW_SPAN_MM = 5_000;

function planBounds(walls: Wall[], slabs: Slab[]): { minX: number; maxX: number; minY: number; maxY: number } {
  if (walls.length === 0 && slabs.length === 0) return { minX: -4_000, maxX: 4_000, minY: -3_000, maxY: 3_000 };
  const xs = [
    ...walls.flatMap((wall) => [wall.start[0], wall.end[0]]),
    ...slabs.flatMap((slab) => [slab.x - slab.widthMm / 2, slab.x + slab.widthMm / 2]),
  ];
  const ys = [
    ...walls.flatMap((wall) => [wall.start[1], wall.end[1]]),
    ...slabs.flatMap((slab) => [slab.y - slab.depthMm / 2, slab.y + slab.depthMm / 2]),
  ];
  let minX = Math.min(...xs);
  let maxX = Math.max(...xs);
  let minY = Math.min(...ys);
  let maxY = Math.max(...ys);
  if (maxX - minX < MIN_VIEW_SPAN_MM) {
    const center = (minX + maxX) / 2;
    minX = center - MIN_VIEW_SPAN_MM / 2;
    maxX = center + MIN_VIEW_SPAN_MM / 2;
  }
  if (maxY - minY < MIN_VIEW_SPAN_MM * 0.75) {
    const center = (minY + maxY) / 2;
    minY = center - (MIN_VIEW_SPAN_MM * 0.75) / 2;
    maxY = center + (MIN_VIEW_SPAN_MM * 0.75) / 2;
  }
  return { minX, maxX, minY, maxY };
}

export function PlanCanvas({
  revision,
  selectedOpeningId,
  selectedWallId,
  onSelectOpening,
  onSelectWall,
}: PlanCanvasProps) {
  const { state, dispatch } = useProject();
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [floorState, setFloorState] = useState<{ floor: "ground" | "upper"; selectionKey: string }>({
    floor: "ground",
    selectionKey: "",
  });
  const selectedOpening = revision.openings.find((opening) => opening.id === selectedOpeningId);
  const selectedWall = revision.walls.find((wall) => wall.id === selectedWallId);
  const hasUpper = revision.walls.some((wall) => wallBaseHeight(wall) > 0);
  const upperBase = Math.max(0, ...revision.walls.map((wall) => wallBaseHeight(wall)));
  const selected = selectedWall ?? (selectedOpening
    ? revision.walls.find((wall) => wall.id === selectedOpening.hostWallId)
    : undefined);
  const selectionKey = selected?.id ?? "";
  if (selectionKey && selectionKey !== floorState.selectionKey) {
    setFloorState({ floor: wallFloor(selected!), selectionKey });
  }
  const floor = floorState.floor;
  const setFloor = (next: "ground" | "upper") => setFloorState({ floor: next, selectionKey });

  const walls = revision.walls
    .filter((wall) => !hasUpper || wallFloor(wall) === floor)
    .map((wall) => {
      if (drag?.wallId !== wall.id) return wall;
      return { ...wall, [drag.handle]: drag.point } as Wall;
    });
  const ghostWalls = hasUpper && floor === "upper"
    ? revision.walls.filter((wall) => wallFloor(wall) === "ground")
    : [];
  const visibleSlabs = (revision.slabs ?? []).filter((slab) => {
    if (slab.kind === "roof") return false;
    return (slab.elevationMm >= 1_500) === (floor === "upper");
  });
  const bounds = planBounds(revision.walls, revision.slabs ?? []);
  const padding = Math.max(900, Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) * 0.16);
  const minX = bounds.minX - padding;
  const minY = bounds.minY - padding;
  const width = bounds.maxX - bounds.minX + padding * 2;
  const height = bounds.maxY - bounds.minY + padding * 2;

  const toPlanPoint = (event: React.PointerEvent): [number, number] => {
    const svg = svgRef.current;
    if (!svg) return [0, 0];
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const matrix = svg.getScreenCTM();
    if (!matrix) return [0, 0];
    const local = point.matrixTransform(matrix.inverse());
    return [Math.round(local.x / SNAP_MM) * SNAP_MM, Math.round(local.y / SNAP_MM) * SNAP_MM];
  };

  const beginDrag = (event: React.PointerEvent<SVGCircleElement>, wallId: string, handle: "start" | "end") => {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ wallId, handle, point: toPlanPoint(event) });
  };

  const moveDrag = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!drag) return;
    event.preventDefault();
    setDrag({ ...drag, point: toPlanPoint(event) });
  };

  const endDrag = () => {
    if (!drag) return;
    const wall = revision.walls.find((candidate) => candidate.id === drag.wallId);
    setDrag(null);
    if (!wall) return;
    const current = wall[drag.handle];
    if (current[0] === drag.point[0] && current[1] === drag.point[1]) return;
    dispatch({
      type: "edit-wall",
      wallId: drag.wallId,
      changes: drag.handle === "start" ? { start: drag.point } : { end: drag.point },
    });
    onSelectWall(drag.wallId);
  };

  const addWall = () => {
    const wall = createDefaultWall(revision, floor === "upper" ? upperBase : 0);
    dispatch({ type: "add-wall", wall });
    onSelectWall(wall.id);
  };

  const openingsFor = (wall: Wall) => revision.openings.filter((opening) => opening.hostWallId === wall.id);

  return (
    <div className="plan-canvas" aria-label="Top-down floor plan">
      <div className="plan-canvas__meta">
        <span className="plan-canvas__title">Floor plan</span>
        {hasUpper ? (
          <div className="segmented-control plan-canvas__floors" role="group" aria-label="Floor">
            <button type="button" className={floor === "ground" ? "is-active" : ""} aria-pressed={floor === "ground"} onClick={() => setFloor("ground")}>Ground</button>
            <button type="button" className={floor === "upper" ? "is-active" : ""} aria-pressed={floor === "upper"} onClick={() => setFloor("upper")}>Upper</button>
          </div>
        ) : (
          <span>
            {revision.walls.length === 0
              ? "Add a wall to begin"
              : `${((bounds.maxX - bounds.minX) / 1000).toFixed(1)} × ${((bounds.maxY - bounds.minY) / 1000).toFixed(1)} m`}
          </span>
        )}
      </div>
      <svg
        ref={svgRef}
        viewBox={`${minX} ${minY} ${width} ${height}`}
        role="group"
        aria-label="House plan with selectable walls, windows, and doors"
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <defs>
          <pattern id="plan-grid" width="500" height="500" patternUnits="userSpaceOnUse">
            <path d="M 500 0 L 0 0 0 500" fill="none" stroke="#DDE2DC" strokeWidth="18" />
          </pattern>
        </defs>
        <rect x={minX} y={minY} width={width} height={height} fill="url(#plan-grid)" />
        {revision.walls.length > 0 && (
          <rect
            x={bounds.minX}
            y={bounds.minY}
            width={Math.max(0, bounds.maxX - bounds.minX)}
            height={Math.max(0, bounds.maxY - bounds.minY)}
            fill="#F0F1EC"
            stroke="#D5DAD5"
            strokeWidth="30"
          />
        )}
        {visibleSlabs.map((slab) => (
          <rect
            key={slab.id}
            x={slab.x - slab.widthMm / 2}
            y={slab.y - slab.depthMm / 2}
            width={slab.widthMm}
            height={slab.depthMm}
            rx={60}
            fill={slab.kind === "terrace" ? "#E7E0D2" : "#F0EBE1"}
            stroke="#A9A294"
            strokeWidth={45}
            strokeDasharray="180 140"
            pointerEvents="none"
            aria-hidden="true"
          />
        ))}
        {ghostWalls.map((wall) => (
          <line
            key={`ghost-${wall.id}`}
            x1={wall.start[0]}
            y1={wall.start[1]}
            x2={wall.end[0]}
            y2={wall.end[1]}
            stroke="#9AA39E"
            strokeOpacity="0.28"
            strokeWidth={wall.thicknessMm}
            strokeLinecap="square"
            pointerEvents="none"
            aria-hidden="true"
          />
        ))}
        {walls.map((wall) => {
          const index = revision.walls.findIndex((candidate) => candidate.id === wall.id);
          const isSelected = wall.id === selectedWallId;
          const length = wallLength(wall);
          const hosted = openingsFor(wall);
          const angle = wallAngle(wall);
          const midpointX = (wall.start[0] + wall.end[0]) / 2;
          const midpointY = (wall.start[1] + wall.end[1]) / 2;
          return (
            <g
              key={wall.id}
              className={`plan-wall ${isSelected ? "is-selected" : ""}`}
              role="button"
              tabIndex={0}
              aria-label={`${hasUpper ? `${floor === "upper" ? "Upper" : "Ground"} floor, ` : ""}Wall ${index + 1}, ${Math.round(length)} millimetres long, ${hosted.length} windows or doors`}
              onClick={() => onSelectWall(wall.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelectWall(wall.id);
                }
              }}
            >
              {isSelected && (
                <line
                  x1={wall.start[0]}
                  y1={wall.start[1]}
                  x2={wall.end[0]}
                  y2={wall.end[1]}
                  stroke="#0F6257"
                  strokeOpacity="0.22"
                  strokeWidth={wall.thicknessMm + 260}
                  strokeLinecap="square"
                  pointerEvents="none"
                />
              )}
              <line
                x1={wall.start[0]}
                y1={wall.start[1]}
                x2={wall.end[0]}
                y2={wall.end[1]}
                stroke={isSelected ? "#0F6257" : "#27322E"}
                strokeWidth={wall.thicknessMm}
                strokeLinecap="square"
              />
              <line
                x1={wall.start[0]}
                y1={wall.start[1]}
                x2={wall.end[0]}
                y2={wall.end[1]}
                stroke="transparent"
                strokeWidth={Math.max(360, wall.thicknessMm + 300)}
                strokeLinecap="square"
              />
              <text
                x={midpointX + Math.cos(angle - Math.PI / 2) * 320}
                y={midpointY + Math.sin(angle - Math.PI / 2) * 320}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={isSelected ? "#0F6257" : "#52605B"}
                fontSize="190"
                fontWeight="600"
                pointerEvents="none"
              >
                {wallLabel(revision.walls, wall.id)}
              </text>
            </g>
          );
        })}
        {walls.flatMap((wall) =>
          revision.openings
            .filter((opening) => opening.hostWallId === wall.id)
            .map((opening) => {
              const center = openingWorldPosition(wall, opening);
              const angle = (wallAngle(wall) * 180) / Math.PI;
              const isSelected = opening.id === selectedOpeningId;
              return (
                <g key={opening.id}>
                  <g
                    transform={`translate(${center.x} ${center.z}) rotate(${angle})`}
                    className={`plan-opening ${isSelected ? "is-selected" : ""}`}
                    onClick={() => onSelectOpening(opening.id)}
                    role="button"
                    tabIndex={0}
                    aria-label={`${opening.shortId}, ${opening.label}, ${Math.round(opening.widthMm)} by ${Math.round(opening.heightMm)} millimetres`}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelectOpening(opening.id);
                      }
                    }}
                  >
                    <rect
                      x={-opening.widthMm / 2}
                      y={-150}
                      width={opening.widthMm}
                      height={300}
                      fill={isSelected ? "#0F6257" : opening.kind === "window" ? "#245E8A" : "#7A4300"}
                      stroke="#FFFFFF"
                      strokeWidth={isSelected ? 60 : 20}
                    />
                    <rect x={-opening.widthMm / 2} y={150} width={opening.widthMm} height={400} fill="transparent" />
                  </g>
                  <text
                    x={center.x + wall.outward[0] * 430}
                    y={center.z + wall.outward[1] * 430}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={isSelected ? "#0F6257" : "#52605B"}
                    fontSize="190"
                    fontWeight="600"
                    aria-hidden="true"
                    pointerEvents="none"
                  >
                    {opening.shortId}
                  </text>
                </g>
              );
            }),
        )}
        {drag && <WallHandles wall={walls.find((wall) => wall.id === drag.wallId)!} beginDrag={beginDrag} />}
        {!drag && selectedWall && (!hasUpper || wallFloor(selectedWall) === floor) && (
          <WallHandles wall={selectedWall} beginDrag={beginDrag} />
        )}
        <g transform={`translate(${bounds.maxX + 900} ${bounds.maxY + 900})`}>
          <path d="M0 0V-500M0-500L-90-350M0-500L90-350" stroke="#52605B" strokeWidth="35" />
          <text x="0" y="-620" textAnchor="middle" fill="#52605B" fontSize="180">N</text>
        </g>
      </svg>
      {revision.walls.length === 0 && (
        <div className="plan-canvas__empty">
          <strong>Start with a wall</strong>
          <span>Every home begins with one wall. You can drag its ends to change the size.</span>
          <button type="button" className="button button--primary plan-canvas__add" onClick={addWall}><Plus size={18} /> Add a wall</button>
        </div>
      )}
      {state.geometryError && (
        <p className="plan-canvas__error" role="status">{state.geometryError}</p>
      )}
    </div>
  );
}

function WallHandles({
  wall,
  beginDrag,
}: {
  wall: Wall;
  beginDrag: (event: React.PointerEvent<SVGCircleElement>, wallId: string, handle: "start" | "end") => void;
}) {
  return (
    <g className="plan-wall__handles">
      {(["start", "end"] as const).map((handle) => {
        const point = wall[handle];
        return (
          <g key={handle}>
            <circle cx={point[0]} cy={point[1]} r="430" fill="transparent" />
            <circle
              cx={point[0]}
              cy={point[1]}
              r="230"
              fill="#FFFFFF"
              stroke="#0F6257"
              strokeWidth="70"
              onPointerDown={(event) => beginDrag(event, wall.id, handle)}
            />
          </g>
        );
      })}
    </g>
  );
}
