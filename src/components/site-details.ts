import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { LandscapeStyle, TimeOfDay } from "@/components/scene-environment";
import { openingWorldPosition, type Opening, type Wall } from "@/lib/scene";

export interface SiteMaterials {
  ground: THREE.Material;
  path: THREE.Material;
  gravel: THREE.Material;
  step: THREE.Material;
  shrub: THREE.Material;
  trunk: THREE.Material;
  mulch: THREE.Material;
  lamp: THREE.MeshStandardMaterial;
  blossom: THREE.Material;
}

export interface SiteFootprint {
  width: number;
  depth: number;
  centerX: number;
  centerZ: number;
}

export interface SiteEntry {
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
}

export interface SiteOptions {
  groundSize?: number;
  landscape?: LandscapeStyle;
  timeOfDay?: TimeOfDay;
  footprint?: SiteFootprint;
  entry?: SiteEntry | null;
  landscaping?: boolean;
}

interface TreeSpec {
  x: number;
  z: number;
  scale: number;
  kind: "deciduous" | "conifer";
  variant: number;
}

interface ShrubSpec {
  x: number;
  z: number;
  radius: number;
  variant: number;
}

interface TuftSpec {
  x: number;
  z: number;
  scale: number;
  variant: number;
}

interface SiteGeometry {
  trunk: THREE.BufferGeometry;
  branch: THREE.BufferGeometry;
  cone: THREE.BufferGeometry;
  canopy: THREE.BufferGeometry[];
  shrub: THREE.BufferGeometry[];
  tuft: THREE.BufferGeometry;
  flower: THREE.BufferGeometry;
  mulch: THREE.BufferGeometry;
  box: THREE.BufferGeometry;
  rock: THREE.BufferGeometry;
}

const DEFAULT_FOOTPRINT: SiteFootprint = { width: 8, depth: 6, centerX: 0, centerZ: 0 };

const GROUND_TINTS: Record<LandscapeStyle, [number, number, number]> = {
  courtyard: [1, 1.01, 0.98],
  woodland: [0.9, 0.97, 0.86],
  meadow: [0.9, 0.92, 0.8],
  minimal: [1, 1, 0.97],
};

export function siteFootprintFromWalls(walls: Wall[]): SiteFootprint {
  const xs = walls.flatMap((wall) => [wall.start[0], wall.end[0]]);
  const zs = walls.flatMap((wall) => [wall.start[1], wall.end[1]]);
  const minX = xs.length ? Math.min(...xs) : -4_000;
  const maxX = xs.length ? Math.max(...xs) : 4_000;
  const minZ = zs.length ? Math.min(...zs) : -3_000;
  const maxZ = zs.length ? Math.max(...zs) : 3_000;
  return {
    width: Math.max(4, (maxX - minX) / 1000),
    depth: Math.max(4, (maxZ - minZ) / 1000),
    centerX: (minX + maxX) / 2000,
    centerZ: (minZ + maxZ) / 2000,
  };
}

export function siteEntryFromOpenings(walls: Wall[], openings: Opening[]): SiteEntry | null {
  let bestScore = Number.NEGATIVE_INFINITY;
  let bestEntry: SiteEntry | null = null;
  openings.forEach((opening) => {
    if (opening.kind === "window") return;
    const wall = walls.find((candidate) => candidate.id === opening.hostWallId);
    if (!wall) return;
    const outLength = Math.hypot(wall.outward[0], wall.outward[1]) || 1;
    const dirX = wall.outward[0] / outLength;
    const dirZ = wall.outward[1] / outLength;
    if (Math.hypot(dirX, dirZ) < 0.3) return;
    const point = openingWorldPosition(wall, opening);
    const score = dirZ * 3.4 + dirX * 0.35 + (opening.type === "entry" ? 2.2 : opening.kind === "door" ? 1.2 : 0.4);
    if (score > bestScore) {
      bestScore = score;
      bestEntry = { x: point.x / 1000, z: point.z / 1000, dirX, dirZ };
    }
  });
  return bestEntry;
}

export function createLiveSiteMaterials(): SiteMaterials {
  return {
    ground: new THREE.MeshStandardMaterial({ color: "#97A488", roughness: 1, vertexColors: true }),
    path: new THREE.MeshStandardMaterial({ color: "#C4BCAC", roughness: 0.96 }),
    gravel: new THREE.MeshStandardMaterial({ color: "#A69E8C", roughness: 1 }),
    step: new THREE.MeshStandardMaterial({ color: "#B4AC9B", roughness: 0.94 }),
    shrub: new THREE.MeshStandardMaterial({ color: "#5C7351", roughness: 1 }),
    trunk: new THREE.MeshStandardMaterial({ color: "#76593D", roughness: 1 }),
    mulch: new THREE.MeshStandardMaterial({ color: "#4F3D2B", roughness: 1 }),
    lamp: new THREE.MeshStandardMaterial({
      color: "#2D332F",
      emissive: "#FFC27B",
      emissiveIntensity: 0.15,
      roughness: 0.6,
      metalness: 0.25,
    }),
    blossom: new THREE.MeshStandardMaterial({ color: "#E9D7A0", roughness: 0.85 }),
  };
}

function shrubGeometry(radius: number, seed: number, detail = 32): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(radius, detail, Math.round(detail * 0.7));
  const position = geometry.getAttribute("position");
  const vertex = new THREE.Vector3();

  for (let index = 0; index < position.count; index += 1) {
    vertex.fromBufferAttribute(position, index);
    const direction = vertex.clone().normalize();
    const wobble =
      Math.sin(direction.x * 7.3 + seed) * Math.cos(direction.y * 6.1 - seed * 0.7) * 0.55
      + Math.sin(direction.z * 8.7 + direction.y * 4.3 + seed * 1.9) * 0.45;
    const scale = 1 + wobble * 0.16;
    vertex.copy(direction).multiplyScalar(radius * scale);
    position.setXYZ(index, vertex.x, vertex.y, vertex.z);
  }

  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function canopyGeometry(seed: number): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(1, 26, 20);
  const position = geometry.getAttribute("position");
  const vertex = new THREE.Vector3();

  for (let index = 0; index < position.count; index += 1) {
    vertex.fromBufferAttribute(position, index);
    const direction = vertex.clone().normalize();
    const wobble =
      Math.sin(direction.x * 5.1 + seed) * Math.cos(direction.y * 4.7 - seed) * 0.5
      + Math.sin(direction.z * 6.9 + direction.x * 3.3 + seed) * 0.34;
    const droop = Math.max(0, -direction.y) * 0.1;
    vertex.copy(direction).multiplyScalar(1 + wobble * 0.19 - droop);
    position.setXYZ(index, vertex.x, vertex.y, vertex.z);
  }

  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function transformGeometry(
  geometry: THREE.BufferGeometry,
  position: THREE.Vector3,
  scale: THREE.Vector3,
  rotation: THREE.Euler,
): THREE.BufferGeometry {
  const part = geometry.clone();
  const matrix = new THREE.Matrix4().compose(position, new THREE.Quaternion().setFromEuler(rotation), scale);
  part.applyMatrix4(matrix);
  return part;
}

function mergeParts(parts: THREE.BufferGeometry[], fallback: THREE.BufferGeometry): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  parts.forEach((part) => part.dispose());
  return merged ?? fallback;
}

function createCanopy(
  geometry: SiteGeometry,
  material: THREE.Material,
  variant: number,
  kind: "deciduous" | "conifer",
): THREE.Mesh {
  if (kind === "conifer") {
    const layers = [
      { y: 0.9, radius: 1.35, height: 1.15 },
      { y: 1.65, radius: 1.12, height: 1.05 },
      { y: 2.35, radius: 0.9, height: 0.95 },
      { y: 3.0, radius: 0.65, height: 0.8 },
      { y: 3.55, radius: 0.42, height: 0.65 },
      { y: 3.98, radius: 0.22, height: 0.45 },
    ];
    const parts = layers.map((layer, index) => transformGeometry(
      geometry.cone,
      new THREE.Vector3(0, layer.y, 0),
      new THREE.Vector3(layer.radius, layer.height, layer.radius),
      new THREE.Euler(0, (variant + index) * 0.79, 0),
    ));
    const crown = new THREE.Mesh(mergeParts(parts, geometry.cone.clone()), material);
    crown.castShadow = true;
    crown.receiveShadow = true;
    return crown;
  }

  const lobes = [
    { x: 0, y: 0.1, z: 0, scale: 1.3 },
    { x: -0.9, y: -0.05, z: 0.15, scale: 0.92 },
    { x: 0.88, y: 0, z: 0.2, scale: 0.95 },
    { x: 0.05, y: 0.02, z: 0.9, scale: 0.88 },
    { x: -0.1, y: 0.08, z: -0.88, scale: 0.9 },
    { x: -0.5, y: 0.7, z: -0.35, scale: 0.8 },
    { x: 0.5, y: 0.68, z: 0.38, scale: 0.78 },
    { x: 0.1, y: 0.92, z: -0.05, scale: 0.72 },
  ];
  const parts = lobes.map((lobe, index) => transformGeometry(
    geometry.canopy[(variant + index) % geometry.canopy.length],
    new THREE.Vector3(lobe.x, lobe.y, lobe.z),
    new THREE.Vector3(lobe.scale, lobe.scale * 0.9, lobe.scale),
    new THREE.Euler(0, (variant + index) * 1.21, 0),
  ));
  const crown = new THREE.Mesh(mergeParts(parts, geometry.canopy[0].clone()), material);
  crown.castShadow = true;
  crown.receiveShadow = true;
  return crown;
}

function addShrub(
  group: THREE.Group,
  materials: SiteMaterials,
  geometry: SiteGeometry,
  spec: ShrubSpec,
  xOffset: number,
  zOffset: number,
): void {
  const shrub = new THREE.Mesh(geometry.shrub[spec.variant % geometry.shrub.length], materials.shrub);
  shrub.position.set(spec.x + xOffset, -0.15 + spec.radius * 0.76, spec.z + zOffset);
  shrub.scale.set(spec.radius, spec.radius * 0.78, spec.radius);
  shrub.rotation.y = spec.variant * 1.37;
  shrub.castShadow = true;
  shrub.receiveShadow = true;
  group.add(shrub);
}

function addHedge(
  group: THREE.Group,
  materials: SiteMaterials,
  geometry: SiteGeometry,
  x: number,
  z: number,
  width: number,
  depth: number,
  height: number,
): void {
  const hedge = new THREE.Mesh(geometry.box, materials.shrub);
  hedge.position.set(x, -0.15 + height / 2, z);
  hedge.scale.set(width, height, depth);
  hedge.castShadow = true;
  hedge.receiveShadow = true;
  group.add(hedge);

  const bumps = Math.max(2, Math.round(width / 0.55));
  for (let index = 0; index < bumps; index += 1) {
    const bump = new THREE.Mesh(geometry.shrub[index % geometry.shrub.length], materials.shrub);
    const bumpRadius = Math.min(0.36, depth * 0.62);
    bump.position.set(
      x - width / 2 + (width * (index + 0.5)) / bumps,
      -0.15 + height - bumpRadius * 0.34,
      z,
    );
    bump.scale.set(bumpRadius, bumpRadius * 0.5, bumpRadius);
    bump.castShadow = true;
    bump.receiveShadow = true;
    group.add(bump);
  }
}

function addTuft(
  group: THREE.Group,
  material: THREE.Material,
  geometry: SiteGeometry,
  spec: TuftSpec,
  xOffset: number,
  zOffset: number,
): void {
  const tuft = new THREE.Mesh(geometry.tuft, material);
  tuft.position.set(spec.x + xOffset, -0.15, spec.z + zOffset);
  tuft.scale.set(spec.scale * 0.9, spec.scale, spec.scale * 0.9);
  tuft.rotation.y = spec.variant * 1.71;
  tuft.castShadow = true;
  tuft.receiveShadow = true;
  group.add(tuft);
}

function createTree(
  materials: SiteMaterials,
  geometry: SiteGeometry,
  canopyMaterials: THREE.Material[],
  spec: TreeSpec,
  xOffset: number,
  zOffset: number,
  mulched: boolean,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(spec.x + xOffset, -0.15, spec.z + zOffset);
  group.scale.setScalar(spec.scale);
  group.rotation.y = spec.variant * 0.83;

  const conifer = spec.kind === "conifer";
  const trunkHeight = conifer ? 1.1 : 2.35;
  const trunk = new THREE.Mesh(geometry.trunk, materials.trunk);
  trunk.scale.set(conifer ? 0.8 : 1.05, trunkHeight, conifer ? 0.8 : 1.05);
  trunk.position.y = trunkHeight / 2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  if (!conifer) {
    [0.5, 2.4, 4.3].forEach((angle, index) => {
      const branch = new THREE.Mesh(geometry.branch, materials.trunk);
      branch.position.set(Math.cos(angle) * 0.26, trunkHeight - 0.5 - index * 0.12, Math.sin(angle) * 0.26);
      branch.rotation.set(Math.sin(angle) * 0.62, angle, -Math.cos(angle) * 0.62);
      branch.scale.set(1, 1.6, 1);
      branch.castShadow = true;
      branch.receiveShadow = true;
      group.add(branch);
    });
  }

  const crown = createCanopy(geometry, canopyMaterials[spec.variant % canopyMaterials.length], spec.variant, spec.kind);
  crown.position.y = conifer ? 0.62 : trunkHeight + 1.02;
  group.add(crown);

  if (mulched) {
    const mulch = new THREE.Mesh(geometry.mulch, materials.mulch);
    mulch.rotation.x = -Math.PI / 2;
    mulch.position.y = -0.008;
    mulch.scale.setScalar(conifer ? 0.7 : 0.92);
    mulch.receiveShadow = true;
    group.add(mulch);
  }

  return group;
}

function courtyardLayout(halfWidth: number, halfDepth: number): { trees: TreeSpec[]; shrubs: ShrubSpec[] } {
  return {
    trees: [
      { x: -halfWidth - 4.4, z: halfDepth + 2.4, scale: 1.34, kind: "deciduous", variant: 1 },
      { x: -halfWidth - 4.6, z: -halfDepth - 3.2, scale: 1.4, kind: "deciduous", variant: 4 },
      { x: halfWidth + 4.4, z: -halfDepth - 3.6, scale: 1.28, kind: "conifer", variant: 2 },
      { x: halfWidth + 1.0, z: -halfDepth - 4.6, scale: 1.2, kind: "deciduous", variant: 7 },
    ],
    shrubs: [
      { x: -halfWidth - 0.85, z: halfDepth + 0.35, radius: 0.44, variant: 1 },
      { x: -halfWidth - 0.65, z: -halfDepth - 0.5, radius: 0.36, variant: 2 },
      { x: halfWidth + 0.8, z: -halfDepth - 0.35, radius: 0.42, variant: 3 },
      { x: halfWidth + 0.75, z: halfDepth + 0.65, radius: 0.36, variant: 1 },
      { x: -2.9, z: halfDepth + 0.85, radius: 0.34, variant: 2 },
      { x: 4.85, z: halfDepth + 2.3, radius: 0.3, variant: 3 },
    ],
  };
}

function woodlandLayout(halfWidth: number, halfDepth: number): { trees: TreeSpec[]; shrubs: ShrubSpec[] } {
  const trees: TreeSpec[] = [
    { x: -halfWidth - 2.9, z: halfDepth + 2.1, scale: 1.32, kind: "deciduous", variant: 1 },
    { x: halfWidth + 3.5, z: -halfDepth - 2.0, scale: 1.1, kind: "deciduous", variant: 5 },
  ];
  for (let index = 0; index < 7; index += 1) {
    const x = -halfWidth - 3.6 + ((halfWidth * 2 + 7.2) * index) / 6;
    const z = -halfDepth - 4.4 - (index % 3) * 1.6;
    trees.push({
      x,
      z,
      scale: 1.18 + (index % 3) * 0.12,
      kind: index % 2 === 0 ? "deciduous" : "conifer",
      variant: index + 12,
    });
  }
  const baseRadius = Math.max(halfWidth, halfDepth);
  for (let index = 0; index < 18; index += 1) {
    const angle = index * 2.399963 + 0.55;
    const radius = baseRadius + 8.6 + (index % 5) * 2.2;
    const x = Math.cos(angle) * (radius + halfWidth * 0.22);
    const z = Math.sin(angle) * (radius + halfDepth * 0.24);
    if (z > halfDepth + 3.6 && x > halfWidth - 0.5) continue;
    trees.push({
      x,
      z,
      scale: 0.96 + ((index * 5) % 9) * 0.06,
      kind: index % 3 === 0 ? "deciduous" : "conifer",
      variant: index + 2,
    });
  }
  const shrubs: ShrubSpec[] = [];
  for (let index = 0; index < 20; index += 1) {
    const angle = index * 2.1 + 1.4;
    const radius = baseRadius + 2.2 + (index % 4) * 1.2;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (z > halfDepth + 0.8 && x > 0.4) continue;
    shrubs.push({ x, z, radius: 0.34 + (index % 4) * 0.08, variant: index });
  }
  return { trees, shrubs };
}

function meadowLayout(halfWidth: number, halfDepth: number): { trees: TreeSpec[]; shrubs: ShrubSpec[] } {
  const trees: TreeSpec[] = [
    { x: -halfWidth - 3.6, z: halfDepth + 2.6, scale: 1.28, kind: "deciduous", variant: 3 },
    { x: halfWidth + 3.8, z: -halfDepth - 2.5, scale: 1.05, kind: "deciduous", variant: 5 },
    { x: -halfWidth - 1.2, z: -halfDepth - 4.2, scale: 1.32, kind: "deciduous", variant: 6 },
    { x: halfWidth + 1.8, z: -halfDepth - 5.0, scale: 1.16, kind: "deciduous", variant: 1 },
    { x: halfWidth - 2.2, z: -halfDepth - 3.6, scale: 1.0, kind: "conifer", variant: 6 },
    { x: -halfWidth - 6, z: -halfDepth - 6.2, scale: 1.22, kind: "deciduous", variant: 8 },
  ];
  const baseRadius = Math.max(halfWidth, halfDepth);
  for (let index = 0; index < 8; index += 1) {
    const angle = index * 2.399963 + 0.35;
    const radius = baseRadius + 12 + (index % 4) * 2.6;
    const x = Math.cos(angle) * (radius + halfWidth * 0.16);
    const z = Math.sin(angle) * (radius + halfDepth * 0.18);
    if (z > halfDepth + 2.6 && x > halfWidth + 0.4) continue;
    trees.push({
      x,
      z,
      scale: 0.9 + ((index * 3) % 8) * 0.055,
      kind: index % 5 === 0 ? "conifer" : "deciduous",
      variant: index + 2,
    });
  }
  return {
    trees,
    shrubs: [
      { x: -halfWidth - 1.4, z: halfDepth + 1.2, radius: 0.34, variant: 2 },
      { x: halfWidth + 1.6, z: -halfDepth - 1.3, radius: 0.3, variant: 4 },
      { x: -halfWidth - 2.2, z: -halfDepth - 1.5, radius: 0.38, variant: 1 },
      { x: halfWidth + 2.4, z: halfDepth + 1.5, radius: 0.28, variant: 5 },
    ],
  };
}

function minimalLayout(halfWidth: number, halfDepth: number): { trees: TreeSpec[]; shrubs: ShrubSpec[] } {
  return {
    trees: [
      { x: -halfWidth - 4.2, z: halfDepth + 2.6, scale: 1.18, kind: "deciduous", variant: 2 },
      { x: -halfWidth - 3.4, z: -halfDepth - 2.4, scale: 1.3, kind: "deciduous", variant: 5 },
      { x: halfWidth + 4.0, z: -halfDepth - 3.0, scale: 1.16, kind: "deciduous", variant: 8 },
    ],
    shrubs: [
      { x: -halfWidth - 1.2, z: halfDepth + 0.55, radius: 0.36, variant: 1 },
      { x: halfWidth + 1.25, z: halfDepth + 0.55, radius: 0.36, variant: 2 },
      { x: -halfWidth - 1.0, z: -halfDepth - 0.8, radius: 0.3, variant: 3 },
    ],
  };
}

function layoutFor(landscape: LandscapeStyle, halfWidth: number, halfDepth: number) {
  switch (landscape) {
    case "woodland":
      return woodlandLayout(halfWidth, halfDepth);
    case "meadow":
      return meadowLayout(halfWidth, halfDepth);
    case "minimal":
      return minimalLayout(halfWidth, halfDepth);
    default:
      return courtyardLayout(halfWidth, halfDepth);
  }
}

function addDistantTreeline(
  group: THREE.Group,
  materials: SiteMaterials,
  geometry: SiteGeometry,
  landscape: LandscapeStyle,
  centerX: number,
  centerZ: number,
): void {
  const treeCount = landscape === "woodland" ? 190 : landscape === "meadow" ? 150 : landscape === "minimal" ? 90 : 130;
  const underCount = landscape === "woodland" ? 150 : landscape === "meadow" ? 120 : landscape === "minimal" ? 70 : 110;
  const coniferShare = landscape === "woodland" ? 0.55 : landscape === "minimal" ? 0.22 : 0.32;
  const random = seededRandom(7723);
  const leafParts: THREE.BufferGeometry[] = [];
  const coniferParts: THREE.BufferGeometry[] = [];
  const trunkParts: THREE.BufferGeometry[] = [];
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const place = (
    source: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rotation: number,
    bucket: THREE.BufferGeometry[],
  ) => {
    const part = source.clone();
    euler.set(0, rotation, 0);
    quaternion.setFromEuler(euler);
    matrix.compose(position.set(x, y, z), quaternion, scale.set(sx, sy, sz));
    part.applyMatrix4(matrix);
    bucket.push(part);
  };

  // A continuous low understory hides the ground line behind the lawn.
  for (let index = 0; index < underCount; index += 1) {
    const angle = (index / underCount) * Math.PI * 2 + (random() - 0.5) * 0.05;
    const radius = 58 + random() * 28;
    const size = 1.4 + random() * 2.4;
    place(
      geometry.shrub[index % geometry.shrub.length],
      centerX + Math.cos(angle) * radius,
      -0.15 + size * 0.34,
      centerZ + Math.sin(angle) * radius,
      size,
      size * 0.72,
      size,
      random() * Math.PI * 2,
      leafParts,
    );
  }

  // Overlapping tree bands form a forest edge instead of separate toy trees.
  for (let index = 0; index < treeCount; index += 1) {
    const angle = (index / treeCount) * Math.PI * 2 + (random() - 0.5) * 0.04;
    const radius = 74 + random() * 54;
    const height = 6 + random() * 8;
    const conifer = random() < coniferShare;
    const trunkHeight = conifer ? height * 0.24 : height * 0.34;
    const trunkWidth = conifer ? 0.16 + height * 0.012 : 0.2 + height * 0.018;
    const x = centerX + Math.cos(angle) * radius;
    const z = centerZ + Math.sin(angle) * radius;
    place(geometry.trunk, x, -0.15 + trunkHeight / 2, z, trunkWidth, trunkHeight, trunkWidth, 0, trunkParts);
    if (conifer) {
      [
        { y: 0.28, radius: 0.27, height: 0.54 },
        { y: 0.5, radius: 0.2, height: 0.44 },
        { y: 0.72, radius: 0.12, height: 0.36 },
      ].forEach((layer) => {
        place(
          geometry.cone,
          x,
          -0.15 + height * layer.y,
          z,
          height * layer.radius,
          height * layer.height,
          height * layer.radius,
          random() * Math.PI * 2,
          coniferParts,
        );
      });
    } else {
      const crown = geometry.canopy[index % geometry.canopy.length];
      place(
        crown,
        x,
        -0.15 + trunkHeight + height * 0.19,
        z,
        height * 0.34,
        height * 0.3,
        height * 0.34,
        random() * Math.PI * 2,
        leafParts,
      );
    }
  }

  const addMerged = (parts: THREE.BufferGeometry[], material: THREE.Material) => {
    if (parts.length === 0) return;
    const merged = mergeParts(parts, new THREE.BufferGeometry());
    if (merged.getAttribute("position")) {
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      group.add(mesh);
    } else {
      merged.dispose();
    }
  };
  addMerged(leafParts, materials.shrub);
  addMerged(coniferParts, materials.shrub);
  addMerged(trunkParts, materials.trunk);
}

function createTuftGeometry(): THREE.BufferGeometry {
  const blade = new THREE.ConeGeometry(0.022, 1, 4);
  const random = seededRandom(901);
  const parts: THREE.BufferGeometry[] = [];
  for (let index = 0; index < 30; index += 1) {
    const angle = (index / 30) * Math.PI * 2 + random() * 0.35;
    const radius = 0.05 + random() * 0.19;
    const lean = 0.1 + random() * 0.34;
    const height = 0.34 + random() * 0.62;
    parts.push(transformGeometry(
      blade,
      new THREE.Vector3(Math.cos(angle) * radius, height * 0.5, Math.sin(angle) * radius),
      new THREE.Vector3(0.75 + random() * 0.5, height, 0.75 + random() * 0.5),
      new THREE.Euler(Math.sin(angle) * lean, angle, Math.cos(angle) * lean),
    ));
  }
  blade.dispose();
  const merged = mergeGeometries(parts, false);
  parts.forEach((part) => part.dispose());
  return merged ?? new THREE.ConeGeometry(0.05, 0.6, 4);
}

function createFlowerGeometry(): THREE.BufferGeometry {
  const petal = new THREE.IcosahedronGeometry(0.055, 0);
  const parts = [
    transformGeometry(petal, new THREE.Vector3(0, 0.28, 0), new THREE.Vector3(1, 0.75, 1), new THREE.Euler(0, 0, 0)),
    transformGeometry(petal, new THREE.Vector3(0.05, 0.24, 0.03), new THREE.Vector3(0.7, 0.55, 0.7), new THREE.Euler(0, 0.7, 0)),
    transformGeometry(petal, new THREE.Vector3(-0.04, 0.23, -0.03), new THREE.Vector3(0.66, 0.5, 0.66), new THREE.Euler(0, 1.3, 0)),
  ];
  petal.dispose();
  return mergeParts(parts, new THREE.IcosahedronGeometry(0.055, 0));
}

function addPlantingBed(
  group: THREE.Group,
  materials: SiteMaterials,
  geometry: SiteGeometry,
  centerX: number,
  z: number,
  width: number,
  depth: number,
): void {
  if (width < 0.4) return;
  const bed = new THREE.Mesh(geometry.box, materials.mulch);
  bed.position.set(centerX, -0.159, z);
  bed.scale.set(width, 0.03, depth);
  bed.receiveShadow = true;
  group.add(bed);
}

export function createSiteDetails(materials: SiteMaterials, options: SiteOptions = {}): THREE.Group {
  const group = new THREE.Group();
  group.name = "site-details";
  const ownedMaterials: THREE.Material[] = [];
  group.userData.ownedMaterials = ownedMaterials;

  const groundSize = options.groundSize ?? 80;
  const landscape = options.landscape ?? "courtyard";
  const night = options.timeOfDay === "night";
  const footprint = options.footprint ?? DEFAULT_FOOTPRINT;
  const halfWidth = Math.max(2, footprint.width / 2);
  const halfDepth = Math.max(2, footprint.depth / 2);
  const entry = options.entry ?? { x: footprint.centerX + 2.5, z: footprint.centerZ + halfDepth, dirX: 0, dirZ: 1 };
  const entryLength = Math.max(0.001, Math.hypot(entry.dirX, entry.dirZ));
  const dirX = entry.dirX / entryLength;
  const dirZ = entry.dirZ / entryLength;
  const tangentX = -dirZ;
  const tangentZ = dirX;
  const gravelWalk = landscape === "woodland" || landscape === "meadow";
  const pathWidth = landscape === "minimal" ? 1.25 : landscape === "meadow" ? 1.05 : landscape === "woodland" ? 1.15 : 1.35;
  const pathLength = 7.4;
  group.userData.landscape = landscape;
  group.userData.timeOfDay = options.timeOfDay ?? "golden";

  const groundMap = materials.ground instanceof THREE.MeshStandardMaterial ? materials.ground.map : null;
  if (groundMap) {
    const repeat = Math.max(8, groundSize / 7.2);
    groundMap.repeat.set(repeat, repeat);
    groundMap.needsUpdate = true;
  }
  const groundBump = materials.ground instanceof THREE.MeshStandardMaterial ? materials.ground.bumpMap : null;
  if (groundBump) {
    const repeat = Math.max(6, groundSize / 2.8);
    groundBump.repeat.set(repeat, repeat);
    groundBump.needsUpdate = true;
  }

  const groundGeometry = new THREE.PlaneGeometry(groundSize, groundSize, 96, 96);
  const groundPositions = groundGeometry.getAttribute("position");
  const groundColors = new Float32Array(groundPositions.count * 3);
  const tint = GROUND_TINTS[landscape];
  const meadowTint = new THREE.Color(0.99, 0.95, 0.8);
  const forestTint = new THREE.Color(0.82, 0.88, 0.76);
  const stoneTint = new THREE.Color(0.98, 0.98, 0.94);
  const lawnRadius = Math.max(halfWidth, halfDepth) + 4.2;
  const blended = new THREE.Color();
  for (let index = 0; index < groundPositions.count; index += 1) {
    const x = groundPositions.getX(index);
    const z = -groundPositions.getY(index);
    const relativeX = x - footprint.centerX;
    const relativeZ = z - footprint.centerZ;
    const distance = Math.hypot(relativeX * 0.92, relativeZ);
    const broad = Math.sin(x * 0.083 + 1.7) * Math.cos(z * 0.071 - 0.4) + Math.sin((x + z) * 0.037) * 0.8;
    const mid = Math.sin(x * 0.29 - z * 0.21) * 0.4 + Math.cos(x * 0.17 + z * 0.26) * 0.35;
    const fine = Math.sin(x * 1.37 + z * 0.91) * 0.5 + Math.cos(x * 2.11 - z * 1.63) * 0.5;
    const mow = landscape === "meadow" ? 0 : Math.sin((x + z) * 0.72) * 0.016;
    const value = 1 + broad * 0.04 + mid * 0.03 + fine * 0.012 + mow;
    const yard = Math.max(0, Math.min(1, (distance - (lawnRadius - 5)) / 8));
    blended.setRGB(tint[0], tint[1], tint[2]);
    if (landscape === "meadow") {
      blended.lerp(meadowTint, yard * 0.7);
    } else if (landscape === "woodland") {
      blended.lerp(forestTint, yard * 0.55);
    } else if (landscape === "minimal") {
      blended.lerp(stoneTint, yard * 0.35);
    }
    groundColors[index * 3] = value * blended.r;
    groundColors[index * 3 + 1] = value * blended.g;
    groundColors[index * 3 + 2] = value * blended.b;
  }
  groundGeometry.setAttribute("color", new THREE.BufferAttribute(groundColors, 3));

  const ground = new THREE.Mesh(groundGeometry, materials.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.17;
  ground.receiveShadow = true;
  group.add(ground);

  const angleToPath = Math.atan2(dirX, dirZ);
  const landing = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.05, 1.0), materials.step);
  landing.position.set(entry.x + dirX * 0.5, -0.14, entry.z + dirZ * 0.5);
  landing.rotation.y = angleToPath;
  landing.receiveShadow = true;
  landing.castShadow = true;
  group.add(landing);

  if (options.landscaping === false) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.04, 5.6), materials.path);
    walk.position.set(entry.x + dirX * (1.0 + 2.8), -0.145, entry.z + dirZ * (1.0 + 2.8));
    walk.rotation.y = angleToPath;
    walk.receiveShadow = true;
    group.add(walk);
    return group;
  }

  if (gravelWalk) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(pathWidth, 0.04, pathLength), materials.gravel);
    walk.position.set(entry.x + dirX * (1.0 + pathLength / 2), -0.145, entry.z + dirZ * (1.0 + pathLength / 2));
    walk.rotation.y = angleToPath;
    walk.receiveShadow = true;
    walk.castShadow = true;
    group.add(walk);
    [-1, 1].forEach((side) => {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, pathLength), materials.step);
      edge.position.set(
        entry.x + dirX * (1.0 + pathLength / 2) + tangentX * side * (pathWidth / 2 + 0.05),
        -0.143,
        entry.z + dirZ * (1.0 + pathLength / 2) + tangentZ * side * (pathWidth / 2 + 0.05),
      );
      edge.rotation.y = angleToPath;
      edge.receiveShadow = true;
      group.add(edge);
    });
  } else {
    const paverMaterials = [materials.path, materials.path, materials.path].map((material, index) => {
      if (index === 0) return material;
      const clone = material.clone();
      if (clone instanceof THREE.MeshStandardMaterial) {
        clone.color.set(index === 1 ? "#F4F0E6" : "#E7E1D4");
      }
      ownedMaterials.push(clone);
      return clone;
    });
    const paverDepth = 0.72;
    const gap = 0.16;
    for (let index = 0; index < 7; index += 1) {
      const along = 1.0 + paverDepth / 2 + index * (paverDepth + gap);
      const paver = new THREE.Mesh(new THREE.BoxGeometry(pathWidth, 0.045, paverDepth), paverMaterials[index % paverMaterials.length]);
      paver.position.set(entry.x + dirX * along, -0.142, entry.z + dirZ * along);
      paver.rotation.y = angleToPath;
      paver.receiveShadow = true;
      paver.castShadow = true;
      group.add(paver);
    }
  }

  const geometry: SiteGeometry = {
    trunk: new THREE.CylinderGeometry(0.11, 0.22, 1, 10),
    branch: new THREE.CylinderGeometry(0.04, 0.075, 1, 6),
    cone: new THREE.ConeGeometry(1, 1, 16),
    canopy: [canopyGeometry(1.3), canopyGeometry(4.7), canopyGeometry(8.1), canopyGeometry(11.4), canopyGeometry(15.7)],
    shrub: [shrubGeometry(1, 1.7), shrubGeometry(1, 4.9), shrubGeometry(1, 8.3), shrubGeometry(1, 12.1)],
    tuft: createTuftGeometry(),
    flower: createFlowerGeometry(),
    mulch: new THREE.CircleGeometry(1, 30),
    box: new THREE.BoxGeometry(1, 1, 1),
    rock: new THREE.IcosahedronGeometry(1, 0),
  };

  const canopyMaterials = ["#F4F8EC", "#E2ECD7", "#F6F1DC"].map((tintColor) => {
    const material = materials.shrub.clone();
    if (material instanceof THREE.MeshStandardMaterial) material.color.set(tintColor);
    ownedMaterials.push(material);
    return material;
  });
  const grassMaterials = ["#93A65F", "#A7B46D"].map((tintColor) => {
    const material = materials.shrub.clone();
    if (material instanceof THREE.MeshStandardMaterial) {
      material.color.set(tintColor);
      material.map = null;
      material.bumpMap = null;
      material.roughness = 0.95;
    }
    ownedMaterials.push(material);
    return material;
  });
  const flowerMaterials = ["#F4E7B3", "#F7F3E6", "#D9C6E5"].map((tintColor) => {
    const material = materials.blossom.clone();
    if (material instanceof THREE.MeshStandardMaterial) material.color.set(tintColor);
    ownedMaterials.push(material);
    return material;
  });

  const layout = layoutFor(landscape, halfWidth, halfDepth);
  layout.shrubs.forEach((spec) => addShrub(group, materials, geometry, spec, footprint.centerX, footprint.centerZ));
  const mulched = landscape === "courtyard" || landscape === "minimal";
  layout.trees.forEach((spec) => {
    group.add(createTree(materials, geometry, canopyMaterials, spec, footprint.centerX, footprint.centerZ, mulched));
  });
  addDistantTreeline(group, materials, geometry, landscape, footprint.centerX, footprint.centerZ);

  if ((landscape === "courtyard" || landscape === "minimal") && dirZ > 0.5 && Math.abs(dirX) < 0.6) {
    const frontZ = footprint.centerZ + halfDepth + 0.92;
    const leftEdge = footprint.centerX - halfWidth - 0.55;
    const rightEdge = footprint.centerX + halfWidth + 0.55;
    const gapLeft = entry.x - pathWidth / 2 - 0.32;
    const gapRight = entry.x + pathWidth / 2 + 0.32;
    const leftWidth = gapLeft - leftEdge;
    const rightWidth = rightEdge - gapRight;
    addPlantingBed(group, materials, geometry, (leftEdge + gapLeft) / 2, frontZ, leftWidth, 1.25);
    addPlantingBed(group, materials, geometry, (gapRight + rightEdge) / 2, frontZ, rightWidth, 1.25);

    const plantingZ = frontZ + 0.05;
    const random = seededRandom(4127);
    const leftCount = Math.max(1, Math.round(leftWidth / 1.05));
    for (let index = 0; index < leftCount; index += 1) {
      const x = leftEdge + 0.5 + Math.max(0.2, leftWidth - 1.0) * ((index + 0.5) / leftCount);
      addShrub(group, materials, geometry, {
        x,
        z: plantingZ + (random() - 0.5) * 0.3,
        radius: 0.24 + random() * 0.14,
        variant: index + 1,
      }, 0, 0);
    }
    const rightCount = Math.max(1, Math.round(rightWidth / 1.05));
    for (let index = 0; index < rightCount; index += 1) {
      const x = gapRight + 0.5 + Math.max(0.2, rightWidth - 1.0) * ((index + 0.5) / rightCount);
      addShrub(group, materials, geometry, {
        x,
        z: plantingZ + (random() - 0.5) * 0.3,
        radius: 0.24 + random() * 0.14,
        variant: index + 4,
      }, 0, 0);
    }
  }

  if (landscape === "courtyard" || landscape === "minimal") {
    const hedgeZ = footprint.centerZ + halfDepth + 0.82;
    const hedgeX = pathWidth / 2 + 1.55;
    addHedge(group, materials, geometry, entry.x - hedgeX, hedgeZ, 1.9, 0.5, 0.44);
    addHedge(group, materials, geometry, entry.x + hedgeX, hedgeZ, 1.9, 0.5, 0.44);
  }

  if (landscape === "minimal") {
    [-1.45, 1.45].forEach((offset, index) => {
      const planter = new THREE.Mesh(geometry.box, materials.step);
      planter.position.set(entry.x + offset, -0.08, footprint.centerZ + halfDepth + 0.62);
      planter.scale.set(0.66, 0.2, 0.66);
      planter.castShadow = true;
      planter.receiveShadow = true;
      group.add(planter);
      addTuft(group, grassMaterials[index % grassMaterials.length], geometry, {
        x: entry.x + offset,
        z: footprint.centerZ + halfDepth + 0.62,
        scale: 0.55,
        variant: index + 5,
      }, 0, 0);
    });
  }

  if (landscape === "woodland") {
    const random = seededRandom(2377);
    for (let index = 0; index < 12; index += 1) {
      const angle = index * 2.4 + 0.8;
      const radius = Math.max(halfWidth, halfDepth) + 2.0 + index * 0.48;
      const rock = new THREE.Mesh(geometry.rock, materials.gravel);
      rock.position.set(
        footprint.centerX + Math.cos(angle) * radius,
        -0.135,
        footprint.centerZ + Math.sin(angle) * radius,
      );
      rock.scale.set(0.26 + random() * 0.3, 0.14 + random() * 0.15, 0.26 + random() * 0.3);
      rock.rotation.set(random() * 0.5, random() * Math.PI, random() * 0.4);
      rock.castShadow = true;
      rock.receiveShadow = true;
      group.add(rock);
    }
  }

  if (landscape === "meadow") {
    const random = seededRandom(1041);
    const spanX = halfWidth * 2 + 26;
    const spanZ = halfDepth * 2 + 24;
    const insidePath = (x: number, z: number) => {
      const along = (x - entry.x) * dirX + (z - entry.z) * dirZ;
      const across = (x - entry.x) * tangentX + (z - entry.z) * tangentZ;
      return along > -0.8 && along < pathLength && Math.abs(across) < pathWidth / 2 + 0.5;
    };
    const insideHouse = (x: number, z: number) =>
      Math.abs(x - footprint.centerX) < halfWidth + 0.9 && Math.abs(z - footprint.centerZ) < halfDepth + 0.9;
    for (let index = 0; index < 420; index += 1) {
      const x = footprint.centerX + (random() - 0.5) * spanX;
      const z = footprint.centerZ + (random() - 0.5) * spanZ;
      if (insideHouse(x, z) || insidePath(x, z)) continue;
      addTuft(group, grassMaterials[index % grassMaterials.length], geometry, {
        x,
        z,
        scale: 0.62 + random() * 0.58,
        variant: index,
      }, 0, 0);
    }
    for (let index = 0; index < 96; index += 1) {
      const x = footprint.centerX + (random() - 0.5) * spanX;
      const z = footprint.centerZ + (random() - 0.5) * spanZ;
      if (insideHouse(x, z) || insidePath(x, z)) continue;
      const flower = new THREE.Mesh(geometry.flower, flowerMaterials[index % flowerMaterials.length]);
      flower.position.set(x, -0.15, z);
      flower.scale.setScalar(1 + random() * 0.8);
      flower.rotation.y = random() * Math.PI;
      flower.castShadow = true;
      group.add(flower);
    }
  }

  const lampOffset = pathWidth / 2 + 0.34;
  materials.lamp.emissiveIntensity = night ? 0.55 : 0.15;
  for (let index = 0; index < 3; index += 1) {
    const along = 1.8 + index * 2.1;
    const side = index % 2 === 0 ? -1 : 1;
    const x = entry.x + dirX * along + tangentX * side * lampOffset;
    const z = entry.z + dirZ * along + tangentZ * side * lampOffset;
    const post = new THREE.Mesh(geometry.box, materials.lamp);
    post.position.set(x, -0.15 + 0.4, z);
    post.scale.set(0.06, 0.8, 0.06);
    post.castShadow = true;
    group.add(post);
    const cap = new THREE.Mesh(geometry.box, materials.lamp);
    cap.position.set(x, -0.15 + 0.78, z);
    cap.scale.set(0.15, 0.1, 0.15);
    group.add(cap);
    if (night) {
      const light = new THREE.PointLight("#FFC284", 2.2, 5.4, 2);
      light.position.set(x, -0.15 + 0.82, z);
      group.add(light);
    }
  }

  const sconceX = entry.x + tangentX * 1.0 + dirX * 0.12;
  const sconceZ = entry.z + tangentZ * 1.0 + dirZ * 0.12;
  const sconce = new THREE.Mesh(geometry.box, materials.lamp);
  sconce.position.set(sconceX, 2.16, sconceZ);
  sconce.scale.set(0.12, 0.2, 0.1);
  sconce.castShadow = true;
  group.add(sconce);
  if (night) {
    const entryLight = new THREE.PointLight("#FFC98C", 3.0, 6.5, 2);
    entryLight.position.set(sconceX + dirX * 0.5, 2.0, sconceZ + dirZ * 0.5);
    group.add(entryLight);
  }

  return group;
}

export function disposeSiteDetails(group: THREE.Group): void {
  const geometries = new Set<THREE.BufferGeometry>();
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) geometries.add(child.geometry);
  });
  geometries.forEach((geometry) => geometry.dispose());
  const owned = group.userData.ownedMaterials;
  if (Array.isArray(owned)) {
    owned.forEach((material) => {
      if (material instanceof THREE.Material) material.dispose();
    });
  }
}
