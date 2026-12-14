"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { FINISHES } from "@/lib/catalog";
import { openingIntervals, wallAngle } from "@/lib/house-geometry";
import { getWall, openingWorldPosition, wallBaseHeight } from "@/lib/scene";
import { createLiveSiteMaterials, createSiteDetails, disposeSiteDetails, siteEntryFromOpenings, siteFootprintFromWalls, type SiteMaterials } from "@/components/site-details";
import {
  ENHANCED_CAMERA_FAR,
  ENHANCED_GROUND_SIZE,
  createRenderEnvironment,
  createRenderMaterials,
  disposeRenderEnvironment,
  disposeRenderMaterials,
  renderSunDirection,
  type RenderEnvironment,
  type RenderMaterials,
} from "@/components/render-materials";
import { DEFAULT_SCENE_ENVIRONMENT, TIME_PRESETS, type SceneEnvironment, type TimeOfDay } from "@/components/scene-environment";
import type { Opening, SceneRevision } from "@/lib/scene";

export type CameraPreset = "iso" | "front" | "rear" | "left" | "right" | "opening";

export interface CameraView {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  aspect: number;
}

export interface HouseCanvasProps {
  revision: SceneRevision;
  selectedOpeningId: string;
  onSelect: (openingId: string) => void;
  interior: boolean;
  cameraPreset: CameraPreset;
  cameraResetNonce?: number;
  onViewChange?: (view: CameraView) => void;
  enhanced?: boolean;
  environment?: SceneEnvironment;
  initialView?: CameraView | null;
  className?: string;
}

interface Engine {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  ambient: THREE.AmbientLight;
  hemisphere: THREE.HemisphereLight;
  sun: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  model: THREE.Group | null;
  selection: THREE.Box3Helper | null;
  site: THREE.Group | null;
  siteMaterials: SiteMaterials;
  renderMaterials: RenderMaterials | null;
  environment: RenderEnvironment | null;
  skyTime: TimeOfDay | null;
  initialViewApplied: boolean;
  frameId: number;
}

const WALL_COLOR = "#E6E1D7";
const CAMERA_FOV = 38;

const EXTERIOR_DIRECTIONS: Record<Exclude<CameraPreset, "opening">, [number, number, number]> = {
  iso: [10, 3.6, 10.5],
  front: [0, 3, 13],
  rear: [0, 3, -13],
  left: [-13, 3, 0],
  right: [13, 3, 0],
};

export function frameHouse(
  box: THREE.Box3,
  preset: Exclude<CameraPreset, "opening">,
  camera: THREE.PerspectiveCamera,
  target: THREE.Vector3,
  fov = CAMERA_FOV,
) {
  const center = box.getCenter(new THREE.Vector3());
  const direction = new THREE.Vector3(...EXTERIOR_DIRECTIONS[preset]).normalize();
  const forward = direction.clone().negate();
  const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, forward).normalize();
  const tanVertical = Math.tan(THREE.MathUtils.degToRad(fov / 2)) * 0.94;
  const tanHorizontal = tanVertical * (camera.aspect || 1);
  const corners: THREE.Vector3[] = [];
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z));
    }
  }

  let distance = 6;
  const maxDistance = Math.max(31, box.getSize(new THREE.Vector3()).length() * 4);
  for (; distance <= maxDistance; distance += Math.max(0.25, maxDistance / 600)) {
    const position = center.clone().addScaledVector(direction, distance);
    const fits = corners.every((corner) => {
      const relative = corner.clone().sub(position);
      const depth = relative.dot(forward);
      return depth > 0.2
        && Math.abs(relative.dot(right)) <= depth * tanHorizontal
        && Math.abs(relative.dot(up)) <= depth * tanVertical;
    });
    if (fits) break;
  }

  camera.fov = fov;
  camera.position.copy(center).addScaledVector(direction, distance);
  target.copy(center);

  // Give the default three-quarter view breathing room and sky above the roof.
  if (preset === "iso") {
    camera.position.addScaledVector(direction, distance * 0.2);
    camera.position.y += 0.4;
    target.y += 2.35;
  }

  return camera.position.distanceTo(target);
}

function finishHex(id: string): string {
  return FINISHES.find((finish) => finish.id === id)?.hex ?? FINISHES[0].hex;
}

function fitSceneFog(scene: THREE.Scene, distance: number, radius: number) {
  if (!(scene.fog instanceof THREE.Fog)) return;
  scene.fog.near = Math.max(18, distance - radius * 0.75);
  scene.fog.far = Math.max(48, distance + radius * 4);
}

function boundsOf(walls: SceneRevision["walls"]): { minX: number; maxX: number; minZ: number; maxZ: number } {
  if (walls.length === 0) return { minX: -4_000, maxX: 4_000, minZ: -3_000, maxZ: 3_000 };
  return {
    minX: Math.min(...walls.flatMap((wall) => [wall.start[0], wall.end[0]])),
    maxX: Math.max(...walls.flatMap((wall) => [wall.start[0], wall.end[0]])),
    minZ: Math.min(...walls.flatMap((wall) => [wall.start[1], wall.end[1]])),
    maxZ: Math.max(...walls.flatMap((wall) => [wall.start[1], wall.end[1]])),
  };
}

function box(
  width: number,
  height: number,
  depth: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

type RailSide = "north" | "east" | "south" | "west";

function addTerraceRailing(
  model: THREE.Group,
  slab: { x: number; y: number; widthMm: number; depthMm: number; elevationMm: number; railSides?: RailSide[] },
  trim: THREE.Material,
  glass: THREE.Material,
): void {
  const sides = new Set<RailSide>(slab.railSides ?? ["north", "east", "south", "west"]);
  if (sides.size === 0) return;
  const top = slab.elevationMm / 1000;
  const width = slab.widthMm / 1000;
  const depth = slab.depthMm / 1000;
  const x = slab.x / 1000;
  const z = slab.y / 1000;
  const height = 0.92;
  const inset = 0.035;
  const panels: THREE.Mesh[] = [];
  const rails: THREE.Mesh[] = [];
  if (sides.has("north")) {
    panels.push(box(width - inset * 2, height, 0.025, glass, x, top + height / 2, z - depth / 2 + inset));
    rails.push(box(width, 0.05, 0.05, trim, x, top + height + 0.025, z - depth / 2 + inset));
  }
  if (sides.has("south")) {
    panels.push(box(width - inset * 2, height, 0.025, glass, x, top + height / 2, z + depth / 2 - inset));
    rails.push(box(width, 0.05, 0.05, trim, x, top + height + 0.025, z + depth / 2 - inset));
  }
  if (sides.has("west")) {
    panels.push(box(0.025, height, depth - inset * 2, glass, x - width / 2 + inset, top + height / 2, z));
    rails.push(box(0.05, 0.05, depth, trim, x - width / 2 + inset, top + height + 0.025, z));
  }
  if (sides.has("east")) {
    panels.push(box(0.025, height, depth - inset * 2, glass, x + width / 2 - inset, top + height / 2, z));
    rails.push(box(0.05, 0.05, depth, trim, x + width / 2 - inset, top + height + 0.025, z));
  }
  panels.forEach((panel) => {
    panel.castShadow = false;
    panel.receiveShadow = false;
  });
  model.add(...panels, ...rails);
}

function createProduct(opening: Opening, enhanced = false, interior = false, timeOfDay: TimeOfDay = "golden"): THREE.Group {
  const group = new THREE.Group();
  group.userData.openingId = opening.id;
  const preset = TIME_PRESETS[timeOfDay];
  const nightGlow = preset.night && !interior;

  const width = opening.widthMm / 1000;
  const height = opening.heightMm / 1000;
  const frame = Math.min(0.075, width * 0.07);
  const exterior = new THREE.MeshStandardMaterial({
    color: finishHex(opening.exteriorFinish),
    roughness: enhanced ? 0.4 : 0.48,
    metalness: enhanced ? 0.12 : 0.08,
    envMapIntensity: enhanced ? 1.25 : 1,
  });
  const interiorMaterial = new THREE.MeshStandardMaterial({
    color: finishHex(opening.interiorFinish),
    roughness: enhanced ? 0.46 : 0.58,
    envMapIntensity: enhanced ? 1.1 : 1,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: nightGlow ? "#F7D2A2" : enhanced ? "#E4F0F2" : "#D8E8EA",
    roughness: nightGlow ? 0.06 : enhanced ? 0.03 : 0.07,
    metalness: 0,
    transparent: true,
    opacity: nightGlow ? 0.12 : enhanced ? 0.1 : 0.14,
    clearcoat: enhanced ? 1 : 0.5,
    clearcoatRoughness: 0.04,
    emissive: nightGlow ? "#FFB45E" : "#000000",
    emissiveIntensity: nightGlow ? 0.16 : 0,
    envMapIntensity: nightGlow ? 0.8 : enhanced ? 0.9 : 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const panelMaterial = opening.type === "entry" ? exterior : glass;
  group.add(box(width - frame * 1.4, height - frame * 1.4, 0.035, panelMaterial, 0, 0, 0));

  const addFrame = (material: THREE.Material, z: number) => {
    group.add(box(width + frame, frame, 0.095, material, 0, height / 2, z));
    group.add(box(width + frame, frame, 0.095, material, 0, -height / 2, z));
    group.add(box(frame, height, 0.095, material, -width / 2, 0, z));
    group.add(box(frame, height, 0.095, material, width / 2, 0, z));
  };
  addFrame(exterior, 0.075);
  addFrame(interiorMaterial, -0.075);

  if (["slider", "patio", "french", "double-hung"].includes(opening.type)) {
    const mullion = opening.type === "double-hung"
      ? box(width - frame, frame * 0.7, 0.085, exterior, 0, 0, 0.07)
      : box(frame * 0.7, height - frame, 0.085, exterior, 0, 0, 0.07);
    group.add(mullion);
  }

  if (opening.grid !== "none" && opening.kind === "window") {
    const gridMaterial = exterior;
    if (opening.grid === "colonial") {
      group.add(box(frame * 0.35, height - frame * 2, 0.04, gridMaterial, -width / 6, 0, 0.11));
      group.add(box(frame * 0.35, height - frame * 2, 0.04, gridMaterial, width / 6, 0, 0.11));
      group.add(box(width - frame * 2, frame * 0.35, 0.04, gridMaterial, 0, 0, 0.11));
    } else {
      group.add(box(frame * 0.35, height - frame * 2, 0.04, gridMaterial, -width / 2 + frame * 2, 0, 0.11));
      group.add(box(frame * 0.35, height - frame * 2, 0.04, gridMaterial, width / 2 - frame * 2, 0, 0.11));
      group.add(box(width - frame * 2, frame * 0.35, 0.04, gridMaterial, 0, height / 2 - frame * 2, 0.11));
    }
  }

  if (opening.type === "entry") {
    group.add(box(frame * 0.45, height * 0.55, 0.055, exterior, width / 2 - frame * 2, -height * 0.08, 0.14));
    group.add(box(width * 0.65, 0.025, 0.025, exterior, 0, height * 0.15, 0.13));
  } else {
    group.add(box(frame * 0.35, height * 0.22, 0.04, exterior, width / 2 - frame * 1.3, 0, 0.13));
  }

  group.traverse((child) => {
    child.userData.openingId = opening.id;
  });
  return group;
}

export function createHouse(revision: SceneRevision, interior: boolean, renderMaterials?: RenderMaterials, timeOfDay: TimeOfDay = "golden"): {
  model: THREE.Group;
  products: Map<string, THREE.Group>;
  shellBox: THREE.Box3;
} {
  const model = new THREE.Group();
  const products = new Map<string, THREE.Group>();
  const enhanced = Boolean(renderMaterials);
  const wallMaterial = renderMaterials ? renderMaterials.wall.clone() : new THREE.MeshStandardMaterial({ color: WALL_COLOR, roughness: 0.88, side: THREE.DoubleSide });
  const trimMaterial = renderMaterials ? renderMaterials.trim.clone() : new THREE.MeshStandardMaterial({ color: "#F3F0E9", roughness: 0.72 });
  const roofMaterial = renderMaterials ? renderMaterials.roof.clone() : new THREE.MeshStandardMaterial({ color: "#424A46", roughness: 0.8 });
  const flatRoofMaterial = new THREE.MeshStandardMaterial({ color: "#CFC9BC", roughness: 0.92 });
  const floorMaterial = renderMaterials ? renderMaterials.floor.clone() : new THREE.MeshStandardMaterial({ color: "#C8BBA7", roughness: 0.9 });
  const slabMaterial = renderMaterials ? renderMaterials.slab.clone() : floorMaterial;
  const ceilingMaterial = renderMaterials ? renderMaterials.ceiling.clone() : new THREE.MeshBasicMaterial({ color: "#F4F0E8" });
  const railingMaterial = new THREE.MeshStandardMaterial({
    color: "#DCE6E1",
    transparent: true,
    opacity: 0.34,
    roughness: 0.16,
    metalness: 0.06,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const walls = revision.walls;
  const slabs = revision.slabs ?? [];
  const explicitSlabs = slabs.length > 0;
  const hasRoofSlab = slabs.some((slab) => slab.kind === "roof");
  const xs = walls.flatMap((wall) => [wall.start[0], wall.end[0]]);
  const zs = walls.flatMap((wall) => [wall.start[1], wall.end[1]]);
  const minX = xs.length ? Math.min(...xs) : -4_000;
  const maxX = xs.length ? Math.max(...xs) : 4_000;
  const minZ = zs.length ? Math.min(...zs) : -3_000;
  const maxZ = zs.length ? Math.max(...zs) : 3_000;
  const widthM = Math.max(1, (maxX - minX) / 1000);
  const depthM = Math.max(1, (maxZ - minZ) / 1000);
  const centerX = (minX + maxX) / 2000;
  const centerZ = (minZ + maxZ) / 2000;
  const maxWallHeight = walls.length ? Math.max(...walls.map((wall) => wallBaseHeight(wall) + wall.heightMm)) / 1000 : 2.8;
  const wallTops = walls.map((wall) => wallBaseHeight(wall));
  const maxBaseHeight = wallTops.length ? Math.max(...wallTops) : 0;
  const topWalls = walls.filter((wall) => wallBaseHeight(wall) === maxBaseHeight);
  const topBounds = boundsOf(topWalls.length ? topWalls : walls);
  const topWidth = Math.max(1, (topBounds.maxX - topBounds.minX) / 1000);
  const topDepth = Math.max(1, (topBounds.maxZ - topBounds.minZ) / 1000);
  const topCenterX = (topBounds.minX + topBounds.maxX) / 2000;
  const topCenterZ = (topBounds.minZ + topBounds.maxZ) / 2000;

  if (!interior && walls.length > 0) {
    const preset = TIME_PRESETS[timeOfDay];
    const levels = [...new Set(walls.map((wall) => wallBaseHeight(wall)))].sort((a, b) => a - b);
    for (const level of levels) {
      const levelWalls = walls.filter((wall) => wallBaseHeight(wall) === level);
      const levelBounds = boundsOf(levelWalls);
      const roomLight = new THREE.PointLight(
        preset.night ? "#FFB86B" : "#FFE7C4",
        preset.roomLight,
        Math.max((levelBounds.maxX - levelBounds.minX) / 1000, (levelBounds.maxZ - levelBounds.minZ) / 1000) * 1.8,
        2,
      );
      roomLight.position.set(
        (levelBounds.minX + levelBounds.maxX) / 2000,
        level / 1000 + 1.55,
        (levelBounds.minZ + levelBounds.maxZ) / 2000,
      );
      model.add(roomLight);
    }
  }

  if (walls.length > 0) {
    model.add(box(widthM + 0.15, 0.14, depthM + 0.15, slabMaterial, centerX, -0.08, centerZ));
  }

  for (const slab of slabs) {
    const material = slab.kind === "roof" ? flatRoofMaterial : slabMaterial;
    const mesh = box(
      slab.widthMm / 1000,
      slab.thicknessMm / 1000,
      slab.depthMm / 1000,
      material,
      slab.x / 1000,
      slab.elevationMm / 1000 - slab.thicknessMm / 2000,
      slab.y / 1000,
    );
    model.add(mesh);

    if (slab.kind === "terrace" && slab.elevationMm > 0) {
      addTerraceRailing(model, slab, trimMaterial, railingMaterial);
    }
  }

  if (!explicitSlabs) {
    const floorLevels = [...new Set(walls.map((wall) => wallBaseHeight(wall)))].filter((height) => height > 0).sort((a, b) => a - b);
    for (const level of floorLevels) {
      const below = walls.filter((wall) => wallBaseHeight(wall) < level);
      if (below.length === 0) continue;
      const slabBounds = boundsOf(below);
      const slabWidth = (slabBounds.maxX - slabBounds.minX) / 1000 + 0.3;
      const slabDepth = (slabBounds.maxZ - slabBounds.minZ) / 1000 + 0.3;
      model.add(box(
        slabWidth,
        0.24,
        slabDepth,
        slabMaterial,
        (slabBounds.minX + slabBounds.maxX) / 2000,
        level / 1000 - 0.12,
        (slabBounds.minZ + slabBounds.maxZ) / 2000,
      ));

      const railHeight = 0.32;
      const rail = 0.12;
      const railY = level / 1000 + railHeight / 2;
      const slabCenterX = (slabBounds.minX + slabBounds.maxX) / 2000;
      const slabCenterZ = (slabBounds.minZ + slabBounds.maxZ) / 2000;
      model.add(box(slabWidth, railHeight, rail, trimMaterial, slabCenterX, railY, slabBounds.minZ / 1000 - 0.05));
      model.add(box(slabWidth, railHeight, rail, trimMaterial, slabCenterX, railY, slabBounds.maxZ / 1000 + 0.05));
      model.add(box(rail, railHeight, slabDepth, trimMaterial, slabBounds.minX / 1000 - 0.05, railY, slabCenterZ));
      model.add(box(rail, railHeight, slabDepth, trimMaterial, slabBounds.maxX / 1000 + 0.05, railY, slabCenterZ));
    }
  }

  for (const wall of walls) {
    const group = new THREE.Group();
    const dx = wall.end[0] - wall.start[0];
    const dz = wall.end[1] - wall.start[1];
    const length = Math.hypot(dx, dz) / 1000;
    const height = wall.heightMm / 1000;
    const thickness = wall.thicknessMm / 1000;
    const openings = revision.openings.filter((opening) => opening.hostWallId === wall.id);

    for (const [start, end] of openingIntervals(wall, revision.openings)) {
      const segmentLength = (end - start) / 1000;
      const center = (start + end) / 2000;
      group.add(box(segmentLength, height, thickness, wallMaterial, center, height / 2, 0));
    }

    for (const opening of openings) {
      const center = opening.positionAlongWallMm / 1000;
      const openingWidth = opening.widthMm / 1000;
      const openingHeight = opening.heightMm / 1000;
      const sill = opening.sillHeightMm / 1000;
      if (sill > 0) {
        group.add(box(openingWidth, sill, thickness, wallMaterial, center, sill / 2, 0));
      }
      const lintelHeight = height - sill - openingHeight;
      if (lintelHeight > 0.001) {
        group.add(box(openingWidth, lintelHeight, thickness, wallMaterial, center, sill + openingHeight + lintelHeight / 2, 0));
      }

      const product = createProduct(opening, enhanced, interior, timeOfDay);
      product.position.set(center, sill + openingHeight / 2, 0);
      group.add(product);
      products.set(opening.id, product);
    }

    group.add(box(length + 0.08, 0.08, thickness + 0.08, trimMaterial, length / 2, height + 0.02, 0));
    group.position.set(wall.start[0] / 1000, wallBaseHeight(wall) / 1000, wall.start[1] / 1000);
    group.rotation.y = -wallAngle(wall);
    model.add(group);
  }

  if (walls.length > 0) {
    if (revision.roofStyle === "none" || hasRoofSlab) {
      // Explicit roof slabs carry the roof.
    } else if (revision.roofStyle === "flat") {
      const roof = box(topWidth + 0.5, 0.18, topDepth + 0.5, roofMaterial, topCenterX, maxWallHeight + 0.09, topCenterZ);
      model.add(roof);

      const parapetHeight = 0.38;
      const parapet = 0.16;
      const parapetY = maxWallHeight + 0.18 + parapetHeight / 2;
      model.add(box(topWidth + 0.5, parapetHeight, parapet, trimMaterial, topCenterX, parapetY, topBounds.minZ / 1000 - 0.17));
      model.add(box(topWidth + 0.5, parapetHeight, parapet, trimMaterial, topCenterX, parapetY, topBounds.maxZ / 1000 + 0.17));
      model.add(box(parapet, parapetHeight, topDepth + 0.5, trimMaterial, topBounds.minX / 1000 - 0.17, parapetY, topCenterZ));
      model.add(box(parapet, parapetHeight, topDepth + 0.5, trimMaterial, topBounds.maxX / 1000 + 0.17, parapetY, topCenterZ));
    } else {
      const overhang = 0.3;
      const rise = Math.min(1.3, topDepth * 0.22);
      const slopeRun = topDepth / 2 + overhang;
      const slope = Math.atan2(rise, slopeRun);
      const panelDepth = Math.hypot(slopeRun, rise);
      const roofLeft = box(topWidth + 0.7, 0.16, panelDepth, roofMaterial, topCenterX, maxWallHeight + rise / 2, topCenterZ + slopeRun / 2);
      roofLeft.rotation.x = slope;
      const roofRight = box(topWidth + 0.7, 0.16, panelDepth, roofMaterial, topCenterX, maxWallHeight + rise / 2, topCenterZ - slopeRun / 2);
      roofRight.rotation.x = -slope;
      model.add(roofLeft, roofRight);
      model.add(box(topWidth + 0.75, 0.1, 0.24, roofMaterial, topCenterX, maxWallHeight + rise + 0.05, topCenterZ));

      const gableMaterial = wallMaterial.clone();
      gableMaterial.side = THREE.DoubleSide;
      for (const side of [-1, 1]) {
        const gableGeometry = new THREE.BufferGeometry();
        gableGeometry.setAttribute("position", new THREE.Float32BufferAttribute([
          topCenterX + side * (topWidth / 2 + 0.01), maxWallHeight, topCenterZ - topDepth / 2,
          topCenterX + side * (topWidth / 2 + 0.01), maxWallHeight, topCenterZ + topDepth / 2,
          topCenterX + side * (topWidth / 2 + 0.01), maxWallHeight + rise, topCenterZ,
        ], 3));
        gableGeometry.computeVertexNormals();
        const gable = new THREE.Mesh(gableGeometry, gableMaterial);
        gable.castShadow = true;
        gable.receiveShadow = true;
        model.add(gable);
      }
    }

    if (!explicitSlabs) {
      const ceiling = box(topWidth - 0.04, 0.03, topDepth - 0.04, ceilingMaterial, topCenterX, maxWallHeight - 0.015, topCenterZ);
      ceiling.visible = interior;
      model.add(ceiling);
    }
  }

  const shellBox = new THREE.Box3().setFromObject(model);

  return { model, products, shellBox };
}

export function disposeObject(object: THREE.Object3D) {
  object.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.forEach((material) => material.dispose());
    }
  });
}

function applyEnhancedEnvironment(engine: Engine, environment: SceneEnvironment): void {
  const preset = TIME_PRESETS[environment.timeOfDay];
  engine.renderer.toneMappingExposure = preset.exposure;
  engine.hemisphere.color.set(preset.hemisphere.sky);
  engine.hemisphere.groundColor.set(preset.hemisphere.ground);
  engine.hemisphere.intensity = preset.hemisphere.intensity;
  engine.fill.color.set(preset.fill.color);
  engine.fill.intensity = preset.fill.intensity;
  engine.ambient.color.set(preset.ambient.color);
  engine.sun.color.set(preset.sun.color);
  engine.sun.intensity = preset.sun.intensity;
  engine.scene.environmentIntensity = preset.environmentIntensity;
  engine.scene.fog = new THREE.Fog(preset.fog.color, preset.fog.near, preset.fog.far);

  if (!engine.environment || engine.skyTime !== environment.timeOfDay) {
    const next = createRenderEnvironment(engine.renderer, environment.timeOfDay);
    engine.scene.background = null;
    engine.scene.add(next.skyDome);
    engine.scene.environment = next.environmentTarget.texture;
    const previous = engine.environment;
    engine.environment = next;
    engine.skyTime = environment.timeOfDay;
    if (previous) {
      engine.scene.remove(previous.skyDome);
      disposeRenderEnvironment(previous);
    }
  }
}

export default function HouseCanvas({
  revision,
  selectedOpeningId,
  onSelect,
  interior,
  cameraPreset,
  cameraResetNonce = 0,
  onViewChange,
  enhanced = false,
  environment = DEFAULT_SCENE_ENVIRONMENT,
  initialView = null,
  className = "",
}: HouseCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const selectRef = useRef(onSelect);
  const viewChangeRef = useRef(onViewChange);
  const initialViewRef = useRef(initialView);
  const cameraKeyRef = useRef("");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    selectRef.current = onSelect;
    viewChangeRef.current = onViewChange;
  }, [onSelect, onViewChange]);

  useEffect(() => {
    initialViewRef.current = initialView;
  }, [initialView]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let cancelled = false;
    try {
      const camera = new THREE.PerspectiveCamera(
        38,
        (mount.clientWidth || 1) / (mount.clientHeight || 1),
        0.05,
        enhanced ? ENHANCED_CAMERA_FAR : 120,
      );
      camera.position.set(10, 6.5, 10);

      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
      renderer.setSize(mount.clientWidth || 1, mount.clientHeight || 1);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = enhanced ? 0.9 : 1.05;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = enhanced ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
      renderer.domElement.setAttribute("aria-label", "Interactive 3D house model");
      renderer.domElement.setAttribute("role", "img");
      mount.appendChild(renderer.domElement);

      const renderMaterials = enhanced ? createRenderMaterials() : null;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(enhanced ? "#DCE0D6" : "#E7EBE4");
      if (!enhanced) {
        scene.fog = new THREE.Fog("#E7EBE4", 18, 48);
      }

      const controls = new OrbitControls(camera, renderer.domElement);
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      controls.enableDamping = !reducedMotion;
      controls.dampingFactor = reducedMotion ? 1 : 0.08;
      controls.target.set(0, 1.25, 0);
      controls.minDistance = 1.2;
      controls.maxDistance = 32;
      controls.maxPolarAngle = Math.PI / 2 - 0.02;

      const hemisphere = new THREE.HemisphereLight(
        enhanced ? "#C9DDEE" : "#F7F4EA",
        enhanced ? "#67715A" : "#75806D",
        enhanced ? 0.22 : 2.1,
      );
      scene.add(hemisphere);
      const ambient = new THREE.AmbientLight("#FFF5E6", 0);
      scene.add(ambient);
      const sun = new THREE.DirectionalLight(
        enhanced ? TIME_PRESETS.golden.sun.color : "#FFF0D6",
        enhanced ? TIME_PRESETS.golden.sun.intensity : 3.2,
      );
      sun.position.set(-6, 10, 7);
      sun.castShadow = true;
      sun.shadow.mapSize.set(enhanced ? 4_096 : 2_048, enhanced ? 4_096 : 2_048);
      sun.shadow.camera.left = -12;
      sun.shadow.camera.right = 12;
      sun.shadow.camera.top = 12;
      sun.shadow.camera.bottom = -12;
      sun.shadow.radius = enhanced ? 5 : 1;
      sun.shadow.normalBias = enhanced ? 0.03 : 0;
      scene.add(sun);
      scene.add(sun.target);
      const fill = new THREE.DirectionalLight(enhanced ? "#C8D9E8" : "#C7D8E8", enhanced ? 0.16 : 0.8);
      fill.position.set(7, 4, -8);
      scene.add(fill);

      const siteMaterials = renderMaterials ?? createLiveSiteMaterials();
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;

      const emitView = () => {
        if (cancelled || !viewChangeRef.current) return;
        viewChangeRef.current({
          position: [camera.position.x, camera.position.y, camera.position.z],
          target: [controls.target.x, controls.target.y, controls.target.z],
          fov: camera.fov,
          aspect: mount.clientWidth && mount.clientHeight ? mount.clientWidth / mount.clientHeight : camera.aspect,
        });
      };
      controls.addEventListener("end", emitView);

      const engine: Engine = {
        renderer,
        scene,
        camera,
        controls,
        ambient,
        hemisphere,
        sun,
        fill,
        model: null,
        selection: null,
        site: null,
        siteMaterials,
        renderMaterials,
        environment: null,
        skyTime: null,
        initialViewApplied: false,
        frameId: 0,
      };
      engineRef.current = engine;
      cameraKeyRef.current = "";

      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let pointerStart = { x: 0, y: 0 };
      const onPointerDown = (event: PointerEvent) => {
        pointerStart = { x: event.clientX, y: event.clientY };
      };
      const onPointerUp = (event: PointerEvent) => {
        if (!engine.model || Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 5) return;
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
        raycaster.setFromCamera(pointer, camera);
        const hit = raycaster.intersectObject(engine.model, true)[0];
        if (!hit) return;
        let current: THREE.Object3D | null = hit.object;
        while (current && !current.userData.openingId) current = current.parent;
        if (current?.userData.openingId) selectRef.current(current.userData.openingId as string);
      };
      renderer.domElement.addEventListener("pointerdown", onPointerDown);
      renderer.domElement.addEventListener("pointerup", onPointerUp);

      const resizeObserver = new ResizeObserver(() => {
        if (!mount.clientWidth || !mount.clientHeight) return;
        camera.aspect = mount.clientWidth / mount.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(mount.clientWidth || 1, mount.clientHeight || 1);
        emitView();
      });
      resizeObserver.observe(mount);

      let announcedReady = false;
      const animate = () => {
        if (cancelled) return;
        engine.frameId = requestAnimationFrame(animate);
        if (controls.update()) emitView();
        renderer.render(scene, camera);
        if (!announcedReady) {
          announcedReady = true;
          setStatus("ready");
          emitView();
        }
      };
      animate();

      const onContextLost = (event: Event) => {
        event.preventDefault();
        setStatus("error");
      };
      renderer.domElement.addEventListener("webglcontextlost", onContextLost);

      return () => {
        cancelled = true;
        cancelAnimationFrame(engine.frameId);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener("pointerdown", onPointerDown);
        renderer.domElement.removeEventListener("pointerup", onPointerUp);
        renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
        controls.removeEventListener("end", emitView);
        controls.dispose();
        disposeObject(scene);
        if (engine.renderMaterials) disposeRenderMaterials(engine.renderMaterials);
        if (engine.environment) disposeRenderEnvironment(engine.environment);
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
        engineRef.current = null;
      };
    } catch {
      queueMicrotask(() => setStatus("error"));
    }
  }, [attempt, enhanced]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    if (engine.model) {
      engine.scene.remove(engine.model);
      disposeObject(engine.model);
    }
    if (engine.selection) {
      engine.scene.remove(engine.selection);
      engine.selection.geometry.dispose();
      (engine.selection.material as THREE.Material).dispose();
      engine.selection = null;
    }

    const settings = environment ?? DEFAULT_SCENE_ENVIRONMENT;
    const timeOfDay = enhanced ? settings.timeOfDay : "golden";
    const preset = TIME_PRESETS[timeOfDay];
    const { model, products, shellBox } = createHouse(revision, interior, engine.renderMaterials ?? undefined, timeOfDay);
    engine.model = model;
    engine.scene.add(model);
    engine.ambient.intensity = interior ? (enhanced ? preset.ambient.interior : 0.9) : 0;
    if (enhanced) engine.ambient.color.set(preset.ambient.color);
    model.updateMatrixWorld(true);

    if (engine.site) {
      engine.scene.remove(engine.site);
      disposeSiteDetails(engine.site);
    }
    const site = createSiteDetails(engine.siteMaterials, {
      groundSize: enhanced ? ENHANCED_GROUND_SIZE : undefined,
      landscape: enhanced ? settings.landscape : "courtyard",
      timeOfDay,
      footprint: siteFootprintFromWalls(revision.walls),
      entry: siteEntryFromOpenings(revision.walls, revision.openings),
      landscaping: enhanced,
    });
    engine.site = site;
    engine.scene.add(site);

    if (engine.renderMaterials) {
      applyEnhancedEnvironment(engine, settings);
    }

    if (engine.renderMaterials && !shellBox.isEmpty()) {
      const size = shellBox.getSize(new THREE.Vector3());
      const center = shellBox.getCenter(new THREE.Vector3());
      const radius = Math.max(4, size.length() / 2);
      const direction = renderSunDirection(timeOfDay);
      engine.sun.position.copy(center).addScaledVector(direction, radius * 4 + 18);
      engine.sun.target.position.copy(center);
      engine.sun.target.updateMatrixWorld();
      const shadowRadius = Math.max(9, radius * 2.4);
      const shadowCamera = engine.sun.shadow.camera;
      shadowCamera.left = -shadowRadius;
      shadowCamera.right = shadowRadius;
      shadowCamera.top = shadowRadius;
      shadowCamera.bottom = -shadowRadius;
      shadowCamera.near = 0.5;
      shadowCamera.far = radius * 9 + 50;
      shadowCamera.updateProjectionMatrix();
      engine.sun.shadow.bias = -0.00015;
      engine.sun.shadow.normalBias = 0.03;
      engine.sun.shadow.radius = 5;
      engine.fill.position.copy(center).add(new THREE.Vector3(-10, 6, -12));
      engine.fill.target.position.copy(center);
      engine.fill.target.updateMatrixWorld();
    }
    engine.renderer.shadowMap.needsUpdate = true;

    const selected = products.get(selectedOpeningId);
    if (selected) {
      const helper = new THREE.Box3Helper(new THREE.Box3().setFromObject(selected), new THREE.Color("#0F6257"));
      helper.renderOrder = 20;
      (helper.material as THREE.LineBasicMaterial).depthTest = true;
      engine.selection = helper;
      engine.scene.add(helper);
    }

    const focusOpening = revision.openings.find((candidate) => candidate.id === selectedOpeningId)
      ?? (interior ? revision.openings[0] : undefined);
    const focusKey = focusOpening ? `${focusOpening.widthMm}-${focusOpening.heightMm}-${focusOpening.sillHeightMm}` : "";
    const fitEnvironmentToCamera = () => {
      if (shellBox.isEmpty()) return;
      const radius = shellBox.getSize(new THREE.Vector3()).length() / 2;
      const distance = engine.camera.position.distanceTo(engine.controls.target);
      fitSceneFog(engine.scene, distance, radius);
      const neededFar = distance + radius * 4;
      if (engine.camera.far < neededFar) engine.camera.far = neededFar;
    };
    const cameraKey = interior
      ? `interior-${selectedOpeningId}-${focusKey}-${cameraResetNonce}`
      : `exterior-${cameraPreset}-${cameraResetNonce}`;
    let cameraChanged = false;
    if (!engine.initialViewApplied) {
      engine.initialViewApplied = true;
      const startView = initialViewRef.current;
      if (startView) {
        engine.camera.fov = startView.fov;
        engine.camera.position.fromArray(startView.position);
        engine.controls.target.fromArray(startView.target);
        engine.controls.maxDistance = Math.max(32, engine.camera.position.distanceTo(engine.controls.target) * 1.5);
        fitEnvironmentToCamera();
        cameraKeyRef.current = cameraKey;
        cameraChanged = true;
      }
    }
    if (cameraKeyRef.current !== cameraKey) {
      cameraKeyRef.current = cameraKey;
      const opening = focusOpening;
      if (interior && opening) {
        const wall = getWall(revision.walls, opening.hostWallId);
        const wallBase = wallBaseHeight(wall) / 1000;
        const target = openingWorldPosition(wall, opening);
        const targetVector = new THREE.Vector3(target.x / 1000, 0, target.z / 1000);
        targetVector.y = wallBase + Math.min(target.y / 1000, 1.2);
        const outward = new THREE.Vector3(wall.outward[0], 0, wall.outward[1]);
        const tangent = new THREE.Vector3(-wall.outward[1], 0, wall.outward[0]);
        const tanVertical = Math.tan(THREE.MathUtils.degToRad(46 / 2));
        const tanHorizontal = tanVertical * (engine.camera.aspect || 1);
        const fitDistance = ((opening.widthMm / 1000) * 0.61) / tanHorizontal;
        const distance = Math.min(5.1, Math.max(3.6, fitDistance));
        const position = targetVector.clone()
          .addScaledVector(outward, -distance)
          .addScaledVector(tangent, 0.55);
        position.y = wallBase + 1.6;
        engine.camera.fov = 46;
        engine.camera.position.copy(position);
        engine.controls.target.copy(targetVector);
        engine.controls.maxDistance = 32;
      } else {
        const preset = cameraPreset === "opening" ? "iso" : cameraPreset;
        if (!shellBox.isEmpty()) {
          const distance = frameHouse(shellBox, preset, engine.camera, engine.controls.target);
          engine.controls.maxDistance = Math.max(32, distance * 1.5);
          fitEnvironmentToCamera();
        }
      }
      cameraChanged = true;
    }
    if (cameraChanged) {
      engine.camera.updateProjectionMatrix();
      engine.camera.lookAt(engine.controls.target);
      engine.controls.update();
      viewChangeRef.current?.({
        position: [engine.camera.position.x, engine.camera.position.y, engine.camera.position.z],
        target: [engine.controls.target.x, engine.controls.target.y, engine.controls.target.z],
        fov: engine.camera.fov,
        aspect: engine.camera.aspect,
      });
    }
  }, [revision, selectedOpeningId, interior, cameraPreset, cameraResetNonce, enhanced, environment, attempt]);

  return (
    <div className={`house-canvas ${className}`}>
      <div ref={mountRef} className="house-canvas__mount" />
      {status === "ready" && revision.walls.length === 0 && (
        <div className="canvas-status canvas-status--empty" role="status">
          <strong>No walls yet</strong>
          <span>Add a wall in Plan view or the Walls list to start the 3D model.</span>
        </div>
      )}
      {status === "loading" && <div className="canvas-status">Preparing your 3D model…</div>}
      {status === "error" && (
        <div className="canvas-status canvas-status--error" role="alert">
          <strong>3D preview could not start</strong>
          <span>Your design and measurements are safe. Try the preview again or keep editing with the plan and opening list.</span>
          <button type="button" className="button button--secondary" onClick={() => { setStatus("loading"); setAttempt((value) => value + 1); }}>
            Retry 3D preview
          </button>
        </div>
      )}
    </div>
  );
}
