export type OpeningKind = "window" | "door" | "sliding-door";
export type OpeningType =
  | "casement"
  | "double-hung"
  | "slider"
  | "fixed"
  | "awning"
  | "picture"
  | "bay"
  | "bow"
  | "entry"
  | "french"
  | "patio";

export type MeasurementSource = "plan" | "ai" | "user";
export type ReviewStatus = "confirmed" | "needs_review";
export type ViewMode = "plan" | "exterior" | "interior";
export type UnitSystem = "imperial" | "metric";
export type Currency = "CAD" | "USD";

export interface Wall {
  id: string;
  start: [number, number];
  end: [number, number];
  outward: [number, number];
  heightMm: number;
  thicknessMm: number;
  /** Height of this wall's floor above the ground floor. Omit for ground level. */
  baseHeightMm?: number;
}

export type RoofStyle = "gable" | "flat" | "none";
export type SlabKind = "floor" | "roof" | "terrace";

export interface Slab {
  id: string;
  /** Centre of the slab in plan coordinates, millimetres. */
  x: number;
  y: number;
  widthMm: number;
  depthMm: number;
  /** Height of the finished top surface above the ground floor. */
  elevationMm: number;
  thicknessMm: number;
  kind: SlabKind;
  /** Sides that receive a glass terrace railing. Omit for all four sides. */
  railSides?: Array<"north" | "east" | "south" | "west">;
}

export interface Opening {
  id: string;
  shortId: string;
  label: string;
  kind: OpeningKind;
  type: OpeningType;
  hostWallId: string;
  positionAlongWallMm: number;
  widthMm: number;
  heightMm: number;
  sillHeightMm: number;
  productId: string;
  exteriorFinish: string;
  interiorFinish: string;
  grid: string;
  glass: string;
  hardware: string;
  measurementSource: MeasurementSource;
  reviewStatus: ReviewStatus;
}

export type SceneImportSourceKind = "floor-plan" | "elevations" | "photos" | "mixed" | "unreadable";

export interface SceneImportMeta {
  source: "ai";
  model: string;
  provider: string | null;
  uploadId: string;
  filename: string;
  pages: number[];
  confidence: number;
  roofStyle: RoofStyle;
  notes: string[];
  createdAt: string;
  /** What the reader actually saw in the uploaded pages. Older revisions omit it. */
  sourceKind?: SceneImportSourceKind;
}

export interface SceneRevision {
  id: string;
  parentId: string | null;
  projectName: string;
  walls: Wall[];
  openings: Opening[];
  environment: {
    season: "summer" | "autumn" | "winter" | "spring";
    timeOfDay: "morning" | "daylight" | "golden-hour";
  };
  roofStyle?: RoofStyle;
  /** Explicit floors, roof planes, and terraces for multi-level houses. */
  slabs?: Slab[];
  /** Present when this revision was created by the AI plan reader. */
  importMeta?: SceneImportMeta;
}

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

export const MM_PER_INCH = 25.4;
export const MIN_WALL_LENGTH_MM = 500;
export const MIN_WALL_HEIGHT_MM = 2000;
export const MAX_WALL_HEIGHT_MM = 6000;
export const MIN_WALL_THICKNESS_MM = 50;
export const MAX_WALL_THICKNESS_MM = 600;
export const DEFAULT_WALL_HEIGHT_MM = 2800;
export const DEFAULT_WALL_THICKNESS_MM = 200;

const WINDOW_TYPES: OpeningType[] = ["casement", "double-hung", "slider", "fixed", "awning", "picture", "bay", "bow"];

export function wallLength(wall: Wall): number {
  return Math.hypot(wall.end[0] - wall.start[0], wall.end[1] - wall.start[1]);
}

export function wallBaseHeight(wall: Wall): number {
  return wall.baseHeightMm ?? 0;
}

export function wallTopHeight(wall: Wall): number {
  return wallBaseHeight(wall) + wall.heightMm;
}

export function wallFloor(wall: Wall): "ground" | "upper" {
  return wallBaseHeight(wall) >= 1_500 ? "upper" : "ground";
}

export function wallLabel(walls: Wall[], wallId: string): string {
  const index = walls.findIndex((wall) => wall.id === wallId);
  return index >= 0 ? `Wall ${index + 1}` : "Wall";
}

export function openingKindForType(type: OpeningType): OpeningKind {
  if (type === "patio") return "sliding-door";
  if (type === "entry" || type === "french") return "door";
  return "window";
}

export function updateOpening(
  revision: SceneRevision,
  openingId: string,
  changes: Partial<Opening>,
): SceneRevision {
  const current = revision.openings.find((opening) => opening.id === openingId);
  if (!current) throw new Error("That opening could not be found.");

  const next = { ...current, ...changes, id: current.id };
  const wall = revision.walls.find((candidate) => candidate.id === next.hostWallId);
  if (!wall) throw new Error("Choose a wall for this opening.");

  assertOpeningDimensions(next);
  assertOpeningFitsWall(next, wall, revision.openings.filter((opening) => opening.id !== openingId));

  const measurementChanged =
    changes.widthMm !== undefined ||
    changes.heightMm !== undefined ||
    changes.sillHeightMm !== undefined ||
    changes.positionAlongWallMm !== undefined ||
    changes.hostWallId !== undefined;

  const openings = revision.openings.map<Opening>((opening) => {
    if (opening.id !== openingId) return opening;
    return {
      ...next,
      measurementSource: measurementChanged ? "user" : next.measurementSource,
      reviewStatus: "confirmed",
    };
  });

  return createRevision(revision, openings);
}

export function updateWall(
  revision: SceneRevision,
  wallId: string,
  changes: Partial<Wall>,
): SceneRevision {
  const current = revision.walls.find((wall) => wall.id === wallId);
  if (!current) throw new Error("That wall could not be found.");

  const next: Wall = { ...current, ...changes, id: current.id };
  if (changes.start || changes.end) {
    next.outward = alignedOutward(next, changes.outward ?? current.outward);
  }
  assertWallGeometry(next);
  assertWallFitsOpenings(next, revision.openings);

  return createRevision(
    revision,
    revision.openings,
    revision.walls.map((wall) => (wall.id === wallId ? next : wall)),
  );
}

export function addWall(revision: SceneRevision, wall: Wall = createDefaultWall(revision)): SceneRevision {
  assertWallGeometry(wall);
  if (revision.walls.some((candidate) => candidate.id === wall.id)) {
    throw new Error("That wall already exists.");
  }
  return createRevision(revision, revision.openings, [...revision.walls, wall]);
}

export function deleteWall(revision: SceneRevision, wallId: string): SceneRevision {
  if (!revision.walls.some((wall) => wall.id === wallId)) {
    throw new Error("That wall could not be found.");
  }
  return createRevision(
    revision,
    revision.openings.filter((opening) => opening.hostWallId !== wallId),
    revision.walls.filter((wall) => wall.id !== wallId),
  );
}

export function addOpening(
  revision: SceneRevision,
  wallId: string,
  kind: OpeningKind = "window",
): { revision: SceneRevision; opening: Opening } {
  const wall = revision.walls.find((candidate) => candidate.id === wallId);
  if (!wall) throw new Error("Choose a wall before adding an opening.");

  const opening = createOpeningForWall(revision, wall, kind);
  assertOpeningFitsWall(opening, wall, revision.openings.filter((candidate) => candidate.hostWallId === wall.id));

  return {
    revision: createRevision(revision, [...revision.openings, opening]),
    opening,
  };
}

export function deleteOpening(revision: SceneRevision, openingId: string): SceneRevision {
  if (!revision.openings.some((opening) => opening.id === openingId)) {
    throw new Error("That opening could not be found.");
  }
  return createRevision(
    revision,
    revision.openings.filter((opening) => opening.id !== openingId),
  );
}

export function reclassifyOpening(
  revision: SceneRevision,
  openingId: string,
  type: OpeningType,
): SceneRevision {
  const opening = revision.openings.find((candidate) => candidate.id === openingId);
  if (!opening) throw new Error("That opening could not be found.");
  const wall = revision.walls.find((candidate) => candidate.id === opening.hostWallId);
  if (!wall) throw new Error("Choose a wall for this opening.");

  const kind = openingKindForType(type);
  const sillHeightMm = kind === "window" ? Math.min(opening.sillHeightMm, Math.max(0, wall.heightMm - opening.heightMm)) : 0;
  return updateOpening(revision, openingId, {
    kind,
    type,
    productId: `${type}-studio`,
    sillHeightMm,
  });
}

export function moveOpeningToWall(
  revision: SceneRevision,
  openingId: string,
  wallId: string,
): SceneRevision {
  const opening = revision.openings.find((candidate) => candidate.id === openingId);
  if (!opening) throw new Error("That opening could not be found.");
  const wall = revision.walls.find((candidate) => candidate.id === wallId);
  if (!wall) throw new Error("Choose a wall for this opening.");
  const length = wallLength(wall);
  if (opening.widthMm > length) {
    throw new Error("This opening is wider than the chosen wall.");
  }
  const positionAlongWallMm = Math.min(
    length - opening.widthMm / 2,
    Math.max(opening.widthMm / 2, opening.positionAlongWallMm),
  );
  return updateOpening(revision, openingId, { hostWallId: wallId, positionAlongWallMm });
}

export function createRevision(
  parent: SceneRevision,
  openings: Opening[],
  walls: Wall[] = parent.walls,
): SceneRevision {
  return {
    ...parent,
    id: createRevisionId(),
    parentId: parent.id,
    walls,
    openings,
  };
}

export function createRevisionId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `revision-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createWallId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `wall-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function getOpening(
  revision: SceneRevision,
  openingId: string,
): Opening | undefined {
  return revision.openings.find((opening) => opening.id === openingId);
}

export function getWall(walls: Wall[], wallId: string): Wall {
  const wall = walls.find((candidate) => candidate.id === wallId);
  if (!wall) throw new Error(`Unknown wall: ${wallId}`);
  return wall;
}

export function openingWorldPosition(wall: Wall, opening: Opening): Point3 {
  const dx = wall.end[0] - wall.start[0];
  const dz = wall.end[1] - wall.start[1];
  const length = Math.hypot(dx, dz);
  const ratio = opening.positionAlongWallMm / length;

  return {
    x: wall.start[0] + dx * ratio,
    y: opening.sillHeightMm + opening.heightMm / 2,
    z: wall.start[1] + dz * ratio,
  };
}

export function formatOpeningSize(widthMm: number, heightMm: number, unit: UnitSystem): string {
  const suffix = unit === "imperial" ? " in" : " mm";
  const width = formatDimension(widthMm, unit).replace(suffix, "");
  const height = formatDimension(heightMm, unit).replace(suffix, "");
  return `${width} × ${height}${suffix}`;
}

export function formatDimension(valueMm: number, unit: UnitSystem): string {
  if (unit === "imperial") {
    const inches = valueMm / MM_PER_INCH;
    return `${Number(inches.toFixed(1)).toLocaleString("en-US")} in`;
  }
  return `${Math.round(valueMm).toLocaleString("en-CA")} mm`;
}

export function dimensionInputValue(valueMm: number, unit: UnitSystem): string {
  return unit === "imperial"
    ? String(Number((valueMm / MM_PER_INCH).toFixed(1)))
    : String(Math.round(valueMm));
}

export function dimensionToMm(value: number, unit: UnitSystem): number {
  return unit === "imperial" ? value * MM_PER_INCH : value;
}

export function normalizeRevision(revision: SceneRevision, fallbackWalls: Wall[]): SceneRevision {
  const candidate = revision as SceneRevision & { walls?: Wall[] };
  if (Array.isArray(candidate.walls)) return candidate;
  return {
    ...candidate,
    walls: fallbackWalls.map((wall) => ({ ...wall, start: [...wall.start], end: [...wall.end], outward: [...wall.outward] })),
  };
}

export function createDefaultWall(revision: SceneRevision, baseHeightMm = 0): Wall {
  const walls = revision.walls;
  const start: [number, number] = walls.length === 0
    ? [-4000, 0]
    : [Math.max(...walls.flatMap((wall) => [wall.start[0], wall.end[0]])), Math.min(...walls.flatMap((wall) => [wall.start[1], wall.end[1]]))];
  const end: [number, number] = [start[0] + 4000, start[1]];
  return {
    id: createWallId(),
    start,
    end,
    outward: walls.length === 0 ? [0, 1] : [0, -1],
    heightMm: DEFAULT_WALL_HEIGHT_MM,
    thicknessMm: DEFAULT_WALL_THICKNESS_MM,
    baseHeightMm,
  };
}

function createOpeningForWall(revision: SceneRevision, wall: Wall, kind: OpeningKind): Opening {
  const length = wallLength(wall);
  const isDoor = kind === "door" || kind === "sliding-door";
  const widthMm = Math.min(
    kind === "window" ? 1200 : kind === "door" ? 1000 : 2400,
    Math.max(300, length - 200),
  );
  const sillHeightMm = isDoor ? 0 : Math.min(900, Math.max(0, wall.heightMm - 900));
  const heightMm = Math.min(
    kind === "window" ? 1200 : 2100,
    Math.max(300, wall.heightMm - sillHeightMm),
  );

  if (widthMm < 300 || heightMm < 300) {
    throw new Error("This wall is too small for another opening. Make it longer or taller.");
  }

  const positionAlongWallMm = findOpeningPosition(revision.openings, wall, widthMm);
  const type: OpeningType = kind === "window" ? "casement" : kind === "door" ? "entry" : "patio";
  const prefix = kind === "window" ? "W" : "D";

  return {
    id: createRevisionId(),
    shortId: nextShortId(revision.openings, prefix),
    label: kind === "window" ? "New window" : kind === "door" ? "New door" : "New patio door",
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
    measurementSource: "user",
    reviewStatus: "confirmed",
  };
}

function findOpeningPosition(openings: Opening[], wall: Wall, widthMm: number): number {
  const length = wallLength(wall);
  const occupied = openings
    .filter((opening) => opening.hostWallId === wall.id)
    .map((opening) => [
      opening.positionAlongWallMm - opening.widthMm / 2,
      opening.positionAlongWallMm + opening.widthMm / 2,
    ] as [number, number])
    .sort((a, b) => a[0] - b[0]);

  const gaps: Array<[number, number]> = [];
  let cursor = 0;
  for (const [start, end] of occupied) {
    if (start - cursor >= widthMm + 100) gaps.push([cursor, start]);
    cursor = Math.max(cursor, end);
  }
  if (length - cursor >= widthMm + 100) gaps.push([cursor, length]);
  if (gaps.length === 0) {
    throw new Error("No room on this wall. Widen the wall or remove an opening first.");
  }

  const [start, end] = gaps.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0];
  return start + (end - start) / 2;
}

function nextShortId(openings: Opening[], prefix: string): string {
  const numbers = openings
    .map((opening) => opening.shortId.match(new RegExp(`^${prefix}-(\\d+)$`)))
    .filter((match): match is RegExpMatchArray => Boolean(match))
    .map((match) => Number(match[1]));
  const next = (numbers.length ? Math.max(...numbers) : 0) + 1;
  return `${prefix}-${String(next).padStart(2, "0")}`;
}

function assertWallGeometry(wall: Wall): void {
  const length = wallLength(wall);
  if (!Number.isFinite(length) || length < MIN_WALL_LENGTH_MM) {
    throw new Error(`Walls must be at least ${MIN_WALL_LENGTH_MM} mm long.`);
  }
  if (wall.heightMm < MIN_WALL_HEIGHT_MM || wall.heightMm > MAX_WALL_HEIGHT_MM) {
    throw new Error(`Wall height must be between ${MIN_WALL_HEIGHT_MM} and ${MAX_WALL_HEIGHT_MM} mm.`);
  }
  if (wall.thicknessMm < MIN_WALL_THICKNESS_MM || wall.thicknessMm > MAX_WALL_THICKNESS_MM) {
    throw new Error(`Wall thickness must be between ${MIN_WALL_THICKNESS_MM} and ${MAX_WALL_THICKNESS_MM} mm.`);
  }
  if (wallBaseHeight(wall) < 0 || wallTopHeight(wall) > 12_000) {
    throw new Error("Walls must sit within three storeys (12,000 mm).");
  }
}

function assertOpeningDimensions(opening: Opening): void {
  if (opening.widthMm < 300 || opening.widthMm > 5000) {
    throw new Error("Width must be between 300 and 5,000 mm.");
  }
  if (opening.heightMm < 300 || opening.heightMm > 3000) {
    throw new Error("Height must be between 300 and 3,000 mm.");
  }
  if (opening.sillHeightMm < 0 || opening.sillHeightMm > 2400) {
    throw new Error("Sill height must be between 0 and 2,400 mm.");
  }
}

function assertOpeningFitsWall(opening: Opening, wall: Wall, others: Opening[]): void {
  const length = wallLength(wall);
  if (opening.positionAlongWallMm - opening.widthMm / 2 < -0.5 || opening.positionAlongWallMm + opening.widthMm / 2 > length + 0.5) {
    throw new Error("This opening extends beyond its wall. Move it or make the wall longer.");
  }
  if (opening.sillHeightMm + opening.heightMm > wall.heightMm + 0.5) {
    throw new Error("This opening is taller than its wall. Raise the wall or reduce the opening.");
  }

  const start = opening.positionAlongWallMm - opening.widthMm / 2;
  const end = opening.positionAlongWallMm + opening.widthMm / 2;
  for (const other of others) {
    if (other.hostWallId !== wall.id || other.id === opening.id) continue;
    const otherStart = other.positionAlongWallMm - other.widthMm / 2;
    const otherEnd = other.positionAlongWallMm + other.widthMm / 2;
    if (start < otherEnd - 0.5 && end > otherStart + 0.5) {
      throw new Error(`This opening overlaps ${other.shortId}. Move it or remove the other opening.`);
    }
  }
}

function assertWallFitsOpenings(wall: Wall, openings: Opening[]): void {
  const hosted = openings.filter((opening) => opening.hostWallId === wall.id);
  for (const opening of hosted) {
    assertOpeningFitsWall(opening, wall, hosted);
  }
}

function alignedOutward(wall: Wall, previous: [number, number]): [number, number] {
  const dx = wall.end[0] - wall.start[0];
  const dz = wall.end[1] - wall.start[1];
  const length = Math.hypot(dx, dz);
  if (length < 1) return previous;
  let normal: [number, number] = [-dz / length, dx / length];
  if (normal[0] * previous[0] + normal[1] * previous[1] < 0) {
    normal = [-normal[0], -normal[1]];
  }
  return normal;
}
