import { newId } from "@/server/db";
import { ApiError } from "@/server/http";
import { sceneRevisionSchema } from "@/server/validation";
import type {
  Opening,
  OpeningKind,
  OpeningType,
  RoofStyle,
  SceneRevision,
  Slab,
  Wall,
} from "@/lib/scene";
import type { PlanLevelRead, PlanOpeningRead, PlanRead } from "@/server/ai/plan-schema";

export interface BuiltPlanScene {
  revision: SceneRevision;
  suggestedProjectName: string;
  stats: {
    levels: number;
    walls: number;
    openings: number;
    slabs: number;
    confidence: number;
    scaleMmPerUnit: number;
    sourceKind: PlanRead["sourceKind"];
  };
  warnings: string[];
}

interface RawWall {
  start: [number, number];
  end: [number, number];
  thicknessMm: number;
  exterior: boolean;
  length: number;
  sourceIndex: number;
}

interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

const SNAP_MM = 150;
const MIN_WALL_MM = 500;
const MIN_OPENING_MM = 300;
const OPENING_GAP_MM = 60;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function wallBounds(walls: Array<{ start: [number, number]; end: [number, number] }>): Bounds | null {
  if (walls.length === 0) return null;
  const xs = walls.flatMap((wall) => [wall.start[0], wall.end[0]]);
  const ys = walls.flatMap((wall) => [wall.start[1], wall.end[1]]);
  return {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  };
}

function planWallBounds(walls: PlanLevelRead["walls"]): Bounds | null {
  if (walls.length === 0) return null;
  const xs = walls.flatMap((wall) => [wall.startX, wall.endX]);
  const ys = walls.flatMap((wall) => [wall.startY, wall.endY]);
  return {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  };
}

function levelScale(level: PlanLevelRead, bounds: Bounds | null): { scale: number; reason: string } {
  if (!bounds) return { scale: 25, reason: "No wall extents were available." };
  const widthUnits = Math.max(1, bounds.maxX - bounds.minX);
  const depthUnits = Math.max(1, bounds.maxY - bounds.minY);
  const widthMm = level.overallWidthMm;
  const depthMm = level.overallDepthMm;

  if (widthMm >= 5_000 && widthUnits > 1) {
    let scale = widthMm / widthUnits;
    if (depthMm >= 5_000) {
      const depthAtWidthScale = depthUnits * scale;
      if (depthAtWidthScale < depthMm * 0.55 || depthAtWidthScale > depthMm * 1.8) {
        scale = (widthMm * widthUnits + depthMm * depthUnits) / (widthUnits * widthUnits + depthUnits * depthUnits);
      }
    }
    return {
      scale: clamp(scale, 5, 120),
      reason: "Scale derived from the printed overall width.",
    };
  }

  if (depthMm >= 5_000 && depthUnits > 1) {
    return {
      scale: clamp(depthMm / depthUnits, 5, 120),
      reason: "Scale derived from the printed overall depth.",
    };
  }

  if (level.mmPerPixel >= 5 && level.mmPerPixel <= 120) {
    return { scale: level.mmPerPixel, reason: "Scale estimated by the AI reader." };
  }

  return {
    scale: clamp(20_000 / Math.max(widthUnits, depthUnits, 1), 5, 120),
    reason: "No printed dimensions were readable; a typical house scale was assumed.",
  };
}

function rawWalls(level: PlanLevelRead, bounds: Bounds, scale: number): RawWall[] {
  const centerX = ((bounds.maxX - bounds.minX) * scale) / 2;
  const centerY = ((bounds.maxY - bounds.minY) * scale) / 2;
  const mapPoint = (x: number, y: number): [number, number] => [
    (x - bounds.minX) * scale - centerX,
    (y - bounds.minY) * scale - centerY,
  ];
  return level.walls
    .map((wall, index) => {
      const start = mapPoint(wall.startX, wall.startY);
      const end = mapPoint(wall.endX, wall.endY);
      const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
      return {
        start,
        end,
        thicknessMm: clamp(wall.thicknessMm || (wall.exterior ? 240 : 120), 50, 600),
        exterior: wall.exterior,
        length,
        sourceIndex: index,
      };
    })
    .filter((wall) => wall.length >= MIN_WALL_MM);
}

function snapWalls(walls: RawWall[]): { walls: RawWall[]; snapped: number } {
  if (walls.length === 0) return { walls, snapped: 0 };
  const clusters: Array<{ x: number; y: number; count: number }> = [];
  const findCluster = (point: [number, number]): number => {
    for (let index = 0; index < clusters.length; index += 1) {
      const cluster = clusters[index];
      if (Math.hypot(cluster.x - point[0], cluster.y - point[1]) <= SNAP_MM) return index;
    }
    clusters.push({ x: point[0], y: point[1], count: 1 });
    return clusters.length - 1;
  };

  const startClusters: number[] = [];
  const endClusters: number[] = [];
  walls.forEach((wall) => {
    startClusters.push(findCluster(wall.start));
    endClusters.push(findCluster(wall.end));
  });

  let snapped = 0;
  const next = walls.map((wall, index) => {
    const startCluster = clusters[startClusters[index]];
    const endCluster = clusters[endClusters[index]];
    const start: [number, number] = [startCluster.x, startCluster.y];
    const end: [number, number] = [endCluster.x, endCluster.y];
    if (start[0] !== wall.start[0] || start[1] !== wall.start[1] || end[0] !== wall.end[0] || end[1] !== wall.end[1]) {
      snapped += 1;
    }
    return {
      ...wall,
      start,
      end,
      length: Math.hypot(end[0] - start[0], end[1] - start[1]),
    };
  });

  return { walls: next.filter((wall) => wall.length >= MIN_WALL_MM), snapped };
}

function pointLineDistance(point: [number, number], wall: RawWall): number {
  const dx = wall.end[0] - wall.start[0];
  const dy = wall.end[1] - wall.start[1];
  const length = Math.hypot(dx, dy);
  if (length < 1) return Number.POSITIVE_INFINITY;
  return Math.abs((point[0] - wall.start[0]) * dy - (point[1] - wall.start[1]) * dx) / length;
}

function areDuplicateWalls(candidate: RawWall, other: RawWall): boolean {
  const candidateLength = candidate.length;
  const otherLength = other.length;
  if (candidateLength < 1 || otherLength < 1) return false;
  const candidateDx = (candidate.end[0] - candidate.start[0]) / candidateLength;
  const candidateDy = (candidate.end[1] - candidate.start[1]) / candidateLength;
  const otherDx = (other.end[0] - other.start[0]) / otherLength;
  const otherDy = (other.end[1] - other.start[1]) / otherLength;
  const parallel = Math.abs(candidateDx * otherDx + candidateDy * otherDy);
  if (parallel < 0.992) return false;

  const distance = Math.max(pointLineDistance(candidate.start, other), pointLineDistance(candidate.end, other));
  const tolerance = Math.max(140, Math.max(candidate.thicknessMm, other.thicknessMm) * 1.6);
  if (distance > tolerance) return false;

  const project = (point: [number, number]): number =>
    (point[0] - other.start[0]) * otherDx + (point[1] - other.start[1]) * otherDy;
  const candidateStart = project(candidate.start);
  const candidateEnd = project(candidate.end);
  const overlap =
    Math.min(Math.max(candidateStart, candidateEnd), otherLength) -
    Math.max(Math.min(candidateStart, candidateEnd), 0);
  return overlap > Math.min(candidateLength, otherLength) * 0.5;
}

function dedupeWalls(walls: RawWall[]): RawWall[] {
  const sorted = [...walls].sort(
    (a, b) =>
      Number(b.exterior) - Number(a.exterior) ||
      b.length - a.length ||
      b.thicknessMm - a.thicknessMm ||
      a.sourceIndex - b.sourceIndex,
  );
  const kept: RawWall[] = [];
  for (const wall of sorted) {
    if (!kept.some((other) => areDuplicateWalls(wall, other))) kept.push(wall);
  }
  return kept;
}

function outwardFor(wall: RawWall, center: [number, number]): [number, number] {
  const dx = wall.end[0] - wall.start[0];
  const dy = wall.end[1] - wall.start[1];
  const length = Math.hypot(dx, dy);
  if (length < 1) return [0, 1];
  let normal: [number, number] = [-dy / length, dx / length];
  const midpoint: [number, number] = [
    (wall.start[0] + wall.end[0]) / 2,
    (wall.start[1] + wall.end[1]) / 2,
  ];
  if (normal[0] * (midpoint[0] - center[0]) + normal[1] * (midpoint[1] - center[1]) < 0) {
    normal = [-normal[0], -normal[1]];
  }
  return [Number(normal[0].toFixed(5)), Number(normal[1].toFixed(5))];
}

function makeWalls(walls: RawWall[]): Wall[] {
  const lengths = walls.map((wall) => wall.length);
  const totalLength = lengths.reduce((total, length) => total + length, 0);
  const center: [number, number] = [
    walls.reduce((total, wall) => {
      const weight = wall.length / Math.max(totalLength, 1);
      return total + ((wall.start[0] + wall.end[0]) / 2) * weight;
    }, 0),
    walls.reduce((total, wall) => {
      const weight = wall.length / Math.max(totalLength, 1);
      return total + ((wall.start[1] + wall.end[1]) / 2) * weight;
    }, 0),
  ];
  return walls.map((wall) => ({
    id: newId(),
    start: [Math.round(wall.start[0]), Math.round(wall.start[1])],
    end: [Math.round(wall.end[0]), Math.round(wall.end[1])],
    outward: outwardFor(wall, center),
    heightMm: 2_800,
    thicknessMm: Math.round(wall.thicknessMm),
  }));
}

function nearestWall(
  point: [number, number],
  walls: Wall[],
  maximumDistance: number,
): { wall: Wall; distance: number; position: number; length: number } | null {
  let best: { wall: Wall; distance: number; position: number; length: number } | null = null;
  for (const wall of walls) {
    const dx = wall.end[0] - wall.start[0];
    const dy = wall.end[1] - wall.start[1];
    const length = Math.hypot(dx, dy);
    if (length < 1) continue;
    const ux = dx / length;
    const uy = dy / length;
    const t = (point[0] - wall.start[0]) * ux + (point[1] - wall.start[1]) * uy;
    const clamped = clamp(t, 0, length);
    const closestX = wall.start[0] + ux * clamped;
    const closestY = wall.start[1] + uy * clamped;
    const distance = Math.hypot(point[0] - closestX, point[1] - closestY);
    if (distance > maximumDistance) continue;
    if (!best || distance < best.distance) {
      best = { wall, distance, position: clamped, length };
    }
  }
  return best;
}

function normalizeOpeningType(opening: PlanOpeningRead): { kind: OpeningKind; type: OpeningType } {
  const type = opening.type === "bow" ? "bay" : opening.type;
  if (opening.kind === "sliding-door") {
    return { kind: "sliding-door", type: type === "patio" ? "patio" : "patio" };
  }
  if (opening.kind === "door") {
    const doorType: OpeningType =
      type === "french" || type === "patio" || type === "entry" ? type : "entry";
    return { kind: doorType === "patio" ? "sliding-door" : "door", type: doorType };
  }
  const windowType: OpeningType = type === "entry" || type === "french" || type === "patio" ? "casement" : type;
  return { kind: "window", type: windowType };
}

function openingDimensions(
  opening: PlanOpeningRead,
  kind: OpeningKind,
  wallHeightMm: number,
): { widthMm: number; heightMm: number; sillHeightMm: number } | null {
  if (wallHeightMm < 350) return null;
  let widthMm = clamp(opening.widthMm, MIN_OPENING_MM, 5_000);
  let heightMm = clamp(opening.heightMm, MIN_OPENING_MM, 3_000);
  let sillHeightMm = clamp(opening.sillHeightMm, 0, 2_400);

  if (kind === "window") {
    sillHeightMm = clamp(sillHeightMm, 0, Math.max(0, wallHeightMm - MIN_OPENING_MM));
    heightMm = clamp(heightMm, MIN_OPENING_MM, Math.min(3_000, wallHeightMm - sillHeightMm));
  } else {
    sillHeightMm = 0;
    heightMm = clamp(heightMm, MIN_OPENING_MM, Math.min(3_000, wallHeightMm - 50));
  }
  if (widthMm < MIN_OPENING_MM || heightMm < MIN_OPENING_MM) return null;
  return { widthMm, heightMm, sillHeightMm };
}

function makeOpenings(
  level: PlanLevelRead,
  walls: Wall[],
  bounds: Bounds,
  scale: number,
  warnings: string[],
): Opening[] {
  const centerX = ((bounds.maxX - bounds.minX) * scale) / 2;
  const centerY = ((bounds.maxY - bounds.minY) * scale) / 2;
  const candidates: Array<Omit<Opening, "id" | "shortId"> & { order: number }> = [];
  let dropped = 0;

  level.openings.forEach((opening, index) => {
    const point: [number, number] = [
      (opening.centerX - bounds.minX) * scale - centerX,
      (opening.centerY - bounds.minY) * scale - centerY,
    ];
    const nearest = nearestWall(point, walls, 1_200);
    if (!nearest) {
      dropped += 1;
      return;
    }
    const { wall, position, length } = nearest;
    const { kind, type } = normalizeOpeningType(opening);
    const dimensions = openingDimensions(opening, kind, wall.heightMm);
    if (!dimensions) {
      dropped += 1;
      return;
    }
    let { widthMm, heightMm, sillHeightMm } = dimensions;
    if (widthMm > length - 100) {
      widthMm = length - 100;
      if (widthMm < MIN_OPENING_MM) {
        dropped += 1;
        return;
      }
      heightMm = clamp(heightMm, MIN_OPENING_MM, Math.min(3_000, wall.heightMm - sillHeightMm));
    }
    const positionAlongWallMm = clamp(position, widthMm / 2, length - widthMm / 2);
    candidates.push({
      label: opening.label.trim() || (kind === "window" ? "Window" : kind === "sliding-door" ? "Patio door" : "Door"),
      kind,
      type,
      hostWallId: wall.id,
      positionAlongWallMm,
      widthMm,
      heightMm,
      sillHeightMm,
      productId: `${type}-studio`,
      exteriorFinish: "ink",
      interiorFinish: "chalk",
      grid: "none",
      glass: "low-e",
      hardware: "standard",
      measurementSource: "ai",
      reviewStatus: "needs_review",
      order: index,
    });
  });

  const byWall = new Map<string, typeof candidates>();
  for (const candidate of candidates) {
    const hosted = byWall.get(candidate.hostWallId) ?? [];
    hosted.push(candidate);
    byWall.set(candidate.hostWallId, hosted);
  }

  const placed: typeof candidates = [];
  for (const hosted of byWall.values()) {
    const wall = walls.find((candidate) => candidate.id === hosted[0].hostWallId);
    if (!wall) continue;
    const length = Math.hypot(wall.end[0] - wall.start[0], wall.end[1] - wall.start[1]);
    hosted.sort((a, b) => a.positionAlongWallMm - b.positionAlongWallMm);
    let cursor = 0;
    for (const opening of hosted) {
      let width = opening.widthMm;
      let start = opening.positionAlongWallMm - width / 2;
      let end = opening.positionAlongWallMm + width / 2;

      if (start < cursor + OPENING_GAP_MM) {
        start = cursor + OPENING_GAP_MM;
        end = start + width;
      }
      if (end > length - OPENING_GAP_MM) {
        const availableEnd = length - OPENING_GAP_MM;
        const availableStart = Math.max(cursor + OPENING_GAP_MM, availableEnd - width);
        if (availableStart < cursor + OPENING_GAP_MM) {
          const available = availableEnd - (cursor + OPENING_GAP_MM);
          if (available < MIN_OPENING_MM) {
            dropped += 1;
            continue;
          }
          width = available;
          start = cursor + OPENING_GAP_MM;
          end = availableEnd;
        } else {
          start = availableStart;
          end = availableEnd;
        }
      }
      if (start < 0 || end > length || width < MIN_OPENING_MM) {
        dropped += 1;
        continue;
      }
      const height = clamp(
        opening.heightMm,
        MIN_OPENING_MM,
        Math.min(3_000, wall.heightMm - opening.sillHeightMm),
      );
      if (height < MIN_OPENING_MM) {
        dropped += 1;
        continue;
      }
      placed.push({
        ...opening,
        widthMm: width,
        heightMm: height,
        positionAlongWallMm: start + width / 2,
      });
      cursor = end;
    }
  }

  placed.sort((a, b) => {
    const wallA = walls.findIndex((wall) => wall.id === a.hostWallId);
    const wallB = walls.findIndex((wall) => wall.id === b.hostWallId);
    return wallA - wallB || a.positionAlongWallMm - b.positionAlongWallMm || a.order - b.order;
  });

  let windowIndex = 0;
  let doorIndex = 0;
  const openings: Opening[] = placed.slice(0, 500).map((candidate) => {
    const prefix = candidate.kind === "window" ? "W" : "D";
    const number = candidate.kind === "window" ? ++windowIndex : ++doorIndex;
    return {
      id: newId(),
      shortId: `${prefix}-${String(number).padStart(2, "0")}`,
      label: candidate.label,
      kind: candidate.kind,
      type: candidate.type,
      hostWallId: candidate.hostWallId,
      positionAlongWallMm: Math.round(candidate.positionAlongWallMm),
      widthMm: Math.round(candidate.widthMm),
      heightMm: Math.round(candidate.heightMm),
      sillHeightMm: Math.round(candidate.sillHeightMm),
      productId: candidate.productId,
      exteriorFinish: candidate.exteriorFinish,
      interiorFinish: candidate.interiorFinish,
      grid: candidate.grid,
      glass: candidate.glass,
      hardware: candidate.hardware,
      measurementSource: "ai",
      reviewStatus: "needs_review",
    };
  });

  if (dropped > 0) {
    warnings.push(
      `${dropped} opening${dropped === 1 ? "" : "s"} could not be placed on a wall and ${dropped === 1 ? "was" : "were"} left out of the draft.`,
    );
  }
  return openings;
}

function slabFromBounds(
  bounds: Bounds,
  scale: number,
  pageBounds: Bounds,
  elevationMm: number,
  thicknessMm: number,
  kind: Slab["kind"],
  overhangUnits = 0,
): Slab | null {
  const widthMm = (bounds.maxX - bounds.minX + overhangUnits * 2) * scale;
  const depthMm = (bounds.maxY - bounds.minY + overhangUnits * 2) * scale;
  if (widthMm < 500 || depthMm < 500) return null;
  const centerX = ((pageBounds.maxX - pageBounds.minX) * scale) / 2;
  const centerY = ((pageBounds.maxY - pageBounds.minY) * scale) / 2;
  const x = ((bounds.minX + bounds.maxX) / 2 - pageBounds.minX) * scale - centerX;
  const y = ((bounds.minY + bounds.maxY) / 2 - pageBounds.minY) * scale - centerY;
  return {
    id: newId(),
    x: Math.round(x),
    y: Math.round(y),
    widthMm: Math.round(Math.min(widthMm, 50_000)),
    depthMm: Math.round(Math.min(depthMm, 50_000)),
    elevationMm: Math.round(elevationMm),
    thicknessMm: Math.round(thicknessMm),
    kind,
  };
}

function makeSlabs(
  level: PlanLevelRead,
  bounds: Bounds,
  scale: number,
  elevationMm: number,
  warnings: string[],
): Slab[] {
  const footprint = planWallBounds(level.walls);
  const slabs: Slab[] = [];
  if (footprint) {
    const floor = slabFromBounds(
      footprint,
      scale,
      bounds,
      elevationMm + (elevationMm === 0 ? 200 : 0),
      200,
      "floor",
    );
    if (floor) slabs.push(floor);
  }

  level.outdoor.forEach((area) => {
    const widthMm = area.widthPx * scale;
    const depthMm = area.depthPx * scale;
    if (widthMm < 500 || depthMm < 500) return;
    const centerX = ((bounds.maxX - bounds.minX) * scale) / 2;
    const centerY = ((bounds.maxY - bounds.minY) * scale) / 2;
    const x = (area.x + area.widthPx / 2 - bounds.minX) * scale - centerX;
    const y = (area.y + area.depthPx / 2 - bounds.minY) * scale - centerY;
    if (Math.hypot(x, y) > 80_000) return;
    slabs.push({
      id: newId(),
      x: Math.round(x),
      y: Math.round(y),
      widthMm: Math.round(Math.min(widthMm, 50_000)),
      depthMm: Math.round(Math.min(depthMm, 50_000)),
      elevationMm: Math.round(elevationMm + 200),
      thicknessMm: 200,
      kind: "terrace",
    });
  });

  if (slabs.length > 20) {
    warnings.push("Only the first 20 floor and outdoor areas were kept.");
  }
  return slabs.slice(0, 20);
}

function cleanProjectName(title: string, filename: string): string {
  const planNumber = title.match(/\b([A-Z]{2,}[-\s]?\d{3,})\b/i);
  if (planNumber) return planNumber[1].replace(/\s+/g, "-").toUpperCase().slice(0, 80);
  const cleaned = title
    .replace(/\b(floor plan|wall model|draft|ground floor|first floor|second floor|upper floor|plan)\b/gi, " ")
    .replace(/[#–—-]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s:,.]+|[\s:,.]+$/g, "")
    .trim();
  if (cleaned.length >= 2) return cleaned.slice(0, 80);
  const stem = filename.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
  return (stem || "Imported house").slice(0, 80);
}

export function buildSceneFromPlanRead(input: {
  read: PlanRead;
  uploadId: string;
  filename: string;
  model: string;
  provider: string | null;
  revisionId: string;
  parentId: string | null;
  projectName: string;
  createdAt: string;
}): BuiltPlanScene {
  const warnings: string[] = [];
  if (input.read.sourceKind === "elevations" || input.read.sourceKind === "photos") {
    const views = input.read.sourceKind === "elevations" ? "exterior elevations" : "exterior photographs";
    warnings.push(
      `No floor plan was visible; the footprint, walls, and openings are estimated from the ${views}. Check the footprint and every opening before pricing.`,
    );
  }
  const levels = [...input.read.levels].sort(
    (a, b) => a.elevationMm - b.elevationMm || a.page - b.page,
  );
  levels[0].elevationMm = 0;
  for (let index = 1; index < levels.length; index += 1) {
    const previous = levels[index - 1];
    const minimum = previous.elevationMm + Math.max(2_000, previous.wallHeightMm);
    if (levels[index].elevationMm < minimum) {
      levels[index].elevationMm = Math.min(12_000 - levels[index].wallHeightMm, minimum);
      warnings.push(`${levels[index].name} was moved above ${previous.name} so the storeys do not overlap.`);
    }
  }

  const allWalls: Wall[] = [];
  const allOpenings: Opening[] = [];
  const allSlabs: Slab[] = [];
  let reportScale = 0;

  levels.forEach((level, levelIndex) => {
    const bounds = planWallBounds(level.walls);
    if (!bounds) {
      warnings.push(`${level.name} had no walls and was left out.`);
      return;
    }
    const { scale, reason } = levelScale(level, bounds);
    if (reportScale === 0) reportScale = scale;
    if (levelIndex === 0 && reason.includes("typical")) warnings.push(reason);

    const converted = rawWalls(level, bounds, scale);
    if (converted.length === 0) {
      warnings.push(`${level.name} had no walls long enough to model.`);
      return;
    }
    const snapped = snapWalls(converted);
    const deduped = dedupeWalls(snapped.walls);
    const walls = makeWalls(deduped).slice(0, 200);
    walls.forEach((wall) => {
      wall.heightMm = Math.round(clamp(level.wallHeightMm, 2_000, 6_000));
      wall.baseHeightMm = Math.round(clamp(level.elevationMm, 0, 12_000));
    });

    const openings = makeOpenings(level, walls, bounds, scale, warnings);
    const slabs = makeSlabs(level, bounds, scale, level.elevationMm, warnings);

    allWalls.push(...walls);
    allOpenings.push(...openings);
    allSlabs.push(...slabs);

    if (snapped.snapped > 0) {
      warnings.push(`${snapped.snapped} wall corner${snapped.snapped === 1 ? " was" : "s were"} snapped together on ${level.name.toLowerCase()}.`);
    }
  });

  if (allWalls.length === 0) {
    throw new ApiError(
      422,
      "ai_no_walls",
      "The plan reader could not build usable walls from this file. Try a clearer floor plan page.",
    );
  }

  let roofStyle: RoofStyle = input.read.roofStyle;
  if (roofStyle === "flat") {
    const topBase = Math.max(...allWalls.map((wall) => wall.baseHeightMm ?? 0));
    const topWalls = allWalls.filter((wall) => (wall.baseHeightMm ?? 0) === topBase);
    const footprint = wallBounds(topWalls);
    const maximumTop = Math.max(...topWalls.map((wall) => (wall.baseHeightMm ?? 0) + wall.heightMm));
    if (footprint) {
      allSlabs.push({
        id: newId(),
        x: Math.round((footprint.minX + footprint.maxX) / 2),
        y: Math.round((footprint.minY + footprint.maxY) / 2),
        widthMm: Math.round(Math.min(footprint.maxX - footprint.minX + 600, 50_000)),
        depthMm: Math.round(Math.min(footprint.maxY - footprint.minY + 600, 50_000)),
        elevationMm: Math.round(maximumTop + 150),
        thicknessMm: 250,
        kind: "roof",
      });
    }
    roofStyle = "none";
  }

  const uniqueSlabs = allSlabs.slice(0, 80);
  if (allSlabs.length > 80) warnings.push("Only the first 80 floor, roof, and terrace areas were kept.");

  const suggestedProjectName = cleanProjectName(input.read.title, input.filename);
  const notes = [...new Set([...input.read.notes, ...warnings])].slice(0, 20);
  const revision: SceneRevision = {
    id: input.revisionId,
    parentId: input.parentId,
    projectName: input.projectName || suggestedProjectName,
    environment: { season: "summer", timeOfDay: "daylight" },
    walls: allWalls.slice(0, 200),
    openings: allOpenings.slice(0, 500),
    slabs: uniqueSlabs,
    roofStyle,
    importMeta: {
      source: "ai",
      model: input.model,
      provider: input.provider,
      uploadId: input.uploadId,
      filename: input.filename,
      pages: [...new Set(levels.map((level) => level.page))].slice(0, 8),
      confidence: clamp(input.read.confidence, 0, 1),
      roofStyle,
      notes,
      createdAt: input.createdAt,
      sourceKind: input.read.sourceKind,
    },
  };

  const parsed = sceneRevisionSchema.safeParse(revision);
  if (!parsed.success) {
    const withoutOpenings = { ...revision, openings: [] };
    if (sceneRevisionSchema.safeParse(withoutOpenings).success) {
      warnings.push("Some openings were removed because they did not fit the imported walls.");
      revision.openings = [];
    } else {
      throw new ApiError(
        502,
        "ai_invalid_scene",
        "The plan reader built a design that could not be checked. Your file is saved; try again.",
        { issues: parsed.error.issues.slice(0, 12) },
      );
    }
  }

  return {
    revision,
    suggestedProjectName,
    stats: {
      levels: levels.length,
      walls: revision.walls.length,
      openings: revision.openings.length,
      slabs: revision.slabs?.length ?? 0,
      confidence: revision.importMeta?.confidence ?? 0,
      scaleMmPerUnit: Math.round((reportScale || 25) * 10) / 10,
      sourceKind: input.read.sourceKind,
    },
    warnings,
  };
}
