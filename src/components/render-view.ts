import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { createHouse, disposeObject, frameHouse, type CameraPreset, type CameraView } from "@/components/house-canvas";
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
import { createSiteDetails, siteEntryFromOpenings, siteFootprintFromWalls } from "@/components/site-details";
import { DEFAULT_SCENE_ENVIRONMENT, TIME_PRESETS, type SceneEnvironment } from "@/components/scene-environment";
import type { SceneRevision } from "@/lib/scene";

export type RenderStage = "preparing" | "lighting" | "rendering" | "encoding";

export interface RenderViewOptions {
  revision: SceneRevision;
  view: CameraView | null;
  preset: Exclude<CameraPreset, "opening">;
  width: number;
  height: number;
  environment?: SceneEnvironment;
  onStage?: (stage: RenderStage) => void;
}

export interface RenderViewResult {
  blob: Blob;
  width: number;
  height: number;
}

export function renderImageSize(viewportWidth: number, aspect = 1.5): { width: number; height: number } {
  const width = viewportWidth < 700 ? 2_000 : 3_000;
  const safeAspect = Math.min(2.2, Math.max(0.72, Number.isFinite(aspect) && aspect > 0 ? aspect : 1.5));
  const height = Math.min(3_600, Math.max(1_000, Math.round(width / safeAspect)));
  return { width, height };
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The renderer could not encode the image."));
    }, "image/png");
  });
}

/**
 * Downscale the high-resolution render to a compact JPEG data URL for the
 * server-side image model. The original PNG remains the downloadable master.
 */
export async function createReferenceImage(
  blob: Blob,
  maxEdge = 2_048,
): Promise<{ dataUrl: string; width: number; height: number }> {
  const bitmap = await createImageBitmap(blob);
  try {
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not prepare the picture.");
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, width, height);
    return { dataUrl: canvas.toDataURL("image/jpeg", 0.92), width, height };
  } finally {
    bitmap.close();
  }
}

export async function renderCurrentView({
  revision,
  view,
  preset,
  width,
  height,
  environment = DEFAULT_SCENE_ENVIRONMENT,
  onStage,
}: RenderViewOptions): Promise<RenderViewResult> {
  if (revision.walls.length === 0) {
    throw new Error("Add a wall before creating a render.");
  }

  const settings = environment;
  const timePreset = TIME_PRESETS[settings.timeOfDay];

  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let materials: RenderMaterials | null = null;
  let renderEnvironment: RenderEnvironment | null = null;
  let composer: EffectComposer | null = null;
  let gtaoPass: GTAOPass | null = null;
  let gradePass: ShaderPass | null = null;
  let renderPass: RenderPass | null = null;
  let outputPass: OutputPass | null = null;

  try {
    onStage?.("preparing");
    await nextFrame();

    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = timePreset.exposure;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    renderEnvironment = createRenderEnvironment(renderer, settings.timeOfDay);
    scene.background = null;
    scene.add(renderEnvironment.skyDome);
    scene.environment = renderEnvironment.environmentTarget.texture;
    scene.environmentIntensity = timePreset.environmentIntensity;
    scene.fog = new THREE.Fog(timePreset.fog.color, timePreset.fog.near, timePreset.fog.far);

    materials = createRenderMaterials();
    const { model, shellBox } = createHouse(revision, false, materials, settings.timeOfDay);
    scene.add(model);
    scene.add(createSiteDetails(materials, {
      groundSize: ENHANCED_GROUND_SIZE,
      landscape: settings.landscape,
      timeOfDay: settings.timeOfDay,
      footprint: siteFootprintFromWalls(revision.walls),
      entry: siteEntryFromOpenings(revision.walls, revision.openings),
    }));
    model.updateMatrixWorld(true);

    const shellSize = shellBox.getSize(new THREE.Vector3());
    const center = shellBox.getCenter(new THREE.Vector3());
    const radius = Math.max(4, shellSize.length() / 2);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, ENHANCED_CAMERA_FAR);
    if (view) {
      camera.fov = view.fov;
      camera.position.fromArray(view.position);
      const target = new THREE.Vector3().fromArray(view.target);
      camera.updateProjectionMatrix();
      camera.lookAt(target);
    } else {
      const target = new THREE.Vector3();
      frameHouse(shellBox.clone().expandByScalar(0.15), preset, camera, target, 38);
      camera.lookAt(target);
    }
    camera.updateMatrixWorld(true);

    onStage?.("lighting");
    await nextFrame();

    const sunDirection = renderSunDirection(settings.timeOfDay);
    const sun = new THREE.DirectionalLight(timePreset.sun.color, timePreset.sun.intensity);
    sun.position.copy(center).addScaledVector(sunDirection, radius * 4 + 18);
    sun.target.position.copy(center);
    sun.target.updateMatrixWorld();
    sun.castShadow = true;
    sun.shadow.mapSize.set(4_096, 4_096);
    const shadowRadius = Math.max(9, radius * 2.4);
    sun.shadow.camera.left = -shadowRadius;
    sun.shadow.camera.right = shadowRadius;
    sun.shadow.camera.top = shadowRadius;
    sun.shadow.camera.bottom = -shadowRadius;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = radius * 9 + 50;
    sun.shadow.bias = -0.00015;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 5;
    sun.shadow.camera.updateProjectionMatrix();
    scene.add(sun);
    scene.add(sun.target);

    const hemisphere = new THREE.HemisphereLight(
      timePreset.hemisphere.sky,
      timePreset.hemisphere.ground,
      timePreset.hemisphere.intensity,
    );
    scene.add(hemisphere);
    const fill = new THREE.DirectionalLight(timePreset.fill.color, timePreset.fill.intensity);
    fill.position.copy(center).add(new THREE.Vector3(-10, 6, -12));
    scene.add(fill);
    if (timePreset.night) {
      scene.add(new THREE.AmbientLight(timePreset.ambient.color, 0.12));
    }

    onStage?.("rendering");
    await nextFrame();

    const renderTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    composer = new EffectComposer(renderer, renderTarget);
    composer.setPixelRatio(1);
    composer.setSize(width, height);

    renderPass = new RenderPass(scene, camera);
    gtaoPass = new GTAOPass(scene, camera, width, height);
    gtaoPass.output = GTAOPass.OUTPUT.Default;
    gtaoPass.blendIntensity = 0.72;
    gtaoPass.updateGtaoMaterial({
      radius: 1.1,
      distanceExponent: 1.7,
      thickness: 0.6,
      scale: 1,
      samples: 24,
      screenSpaceRadius: false,
    });
    gtaoPass.updatePdMaterial({
      lumaPhi: 10,
      depthPhi: 2.4,
      normalPhi: 3.2,
      radius: 6,
      rings: 2,
      samples: 16,
    });

    outputPass = new OutputPass();
    gradePass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        varying vec2 vUv;
        void main() {
          vec3 color = texture2D(tDiffuse, vUv).rgb;
          vec2 centered = vUv - 0.5;
          float vignette = smoothstep(0.88, 0.26, length(centered * vec2(1.16, 1.0)));
          color *= mix(0.82, 1.0, vignette);
          float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
          vec3 cool = color * vec3(0.972, 0.991, 1.024);
          vec3 warm = color * vec3(1.032, 1.002, 0.964);
          color = mix(cool, warm, smoothstep(0.16, 1.1, luma));
          gl_FragColor = vec4(color, 1.0);
        }
      `,
    });
    composer.addPass(renderPass);
    composer.addPass(gtaoPass);
    composer.addPass(gradePass);
    composer.addPass(outputPass);
    composer.render();

    onStage?.("encoding");
    await nextFrame();

    const blob = await canvasToBlob(renderer.domElement);
    return { blob, width, height };
  } finally {
    if (gtaoPass) gtaoPass.dispose();
    gradePass?.dispose();
    renderPass?.dispose();
    outputPass?.dispose();
    if (composer) composer.dispose();
    if (scene) {
      scene.environment = null;
      scene.background = null;
      disposeObject(scene);
    }
    if (materials) disposeRenderMaterials(materials);
    if (renderEnvironment) disposeRenderEnvironment(renderEnvironment);
    if (renderer) {
      renderer.dispose();
      renderer.forceContextLoss();
    }
  }
}
