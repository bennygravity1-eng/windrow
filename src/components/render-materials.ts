import * as THREE from "three";
import { TIME_PRESETS, type TimeOfDay } from "@/components/scene-environment";

export interface RenderMaterials {
  wall: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  slab: THREE.MeshStandardMaterial;
  ceiling: THREE.MeshStandardMaterial;
  ground: THREE.MeshStandardMaterial;
  path: THREE.MeshStandardMaterial;
  gravel: THREE.MeshStandardMaterial;
  step: THREE.MeshStandardMaterial;
  shrub: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
  mulch: THREE.MeshStandardMaterial;
  lamp: THREE.MeshStandardMaterial;
  blossom: THREE.MeshStandardMaterial;
  textures: THREE.Texture[];
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function finishTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  colorSpace: THREE.ColorSpace,
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = colorSpace;
  texture.anisotropy = 16;
  texture.needsUpdate = true;
  return texture;
}

function stuccoCanvas(seed: number): HTMLCanvasElement {
  const size = 512;
  const random = seededRandom(seed);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return canvas;

  context.fillStyle = "#E4DED2";
  context.fillRect(0, 0, size, size);
  const image = context.getImageData(0, 0, size, size);
  for (let index = 0; index < image.data.length; index += 4) {
    const variation = (random() - 0.5) * 13;
    image.data[index] = Math.max(0, Math.min(255, image.data[index] + variation));
    image.data[index + 1] = Math.max(0, Math.min(255, image.data[index + 1] + variation));
    image.data[index + 2] = Math.max(0, Math.min(255, image.data[index + 2] + variation * 0.9));
  }
  context.putImageData(image, 0, 0);

  for (let patch = 0; patch < 30; patch += 1) {
    const x = random() * size;
    const y = random() * size;
    const radius = 30 + random() * 110;
    const wash = context.createRadialGradient(x, y, 0, x, y, radius);
    wash.addColorStop(0, "rgba(118, 108, 92, 0.035)");
    wash.addColorStop(1, "rgba(118, 108, 92, 0)");
    context.fillStyle = wash;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  const grit = seededRandom(seed + 11);
  for (let speck = 0; speck < 2_400; speck += 1) {
    const x = grit() * size;
    const y = grit() * size;
    const channel = 145 + Math.floor(grit() * 80);
    context.fillStyle = `rgba(${channel}, ${channel - 5}, ${channel - 12}, ${0.035 + grit() * 0.045})`;
    context.fillRect(x, y, 1, 1);
  }
  return canvas;
}

function stuccoBumpCanvas(seed: number): HTMLCanvasElement {
  const size = 256;
  const random = seededRandom(seed + 23);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return canvas;
  context.fillStyle = "#808080";
  context.fillRect(0, 0, size, size);
  const image = context.getImageData(0, 0, size, size);
  for (let index = 0; index < image.data.length; index += 4) {
    const value = 128 + (random() - 0.5) * 40;
    image.data[index] = value;
    image.data[index + 1] = value;
    image.data[index + 2] = value;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

function roofCanvas(seed: number): HTMLCanvasElement {
  const size = 512;
  const random = seededRandom(seed);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.fillStyle = "#5B625C";
  context.fillRect(0, 0, size, size);

  const image = context.getImageData(0, 0, size, size);
  for (let index = 0; index < image.data.length; index += 4) {
    const variation = (random() - 0.5) * 8;
    image.data[index] = Math.max(0, Math.min(255, image.data[index] + variation));
    image.data[index + 1] = Math.max(0, Math.min(255, image.data[index + 1] + variation));
    image.data[index + 2] = Math.max(0, Math.min(255, image.data[index + 2] + variation));
  }
  context.putImageData(image, 0, 0);

  for (let x = 0; x < size; x += 26) {
    context.fillStyle = "rgba(255, 255, 255, 0.12)";
    context.fillRect(x, 0, 2, size);
    context.fillStyle = "rgba(0, 0, 0, 0.26)";
    context.fillRect(x + 3, 0, 3, size);
    context.fillStyle = "rgba(255, 255, 255, 0.035)";
    context.fillRect(x + 8, 0, 10, size);
  }
  for (let streak = 0; streak < 100; streak += 1) {
    const x = random() * size;
    context.strokeStyle = `rgba(255, 255, 255, ${0.012 + random() * 0.024})`;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x + 2, size);
    context.stroke();
  }
  for (let speck = 0; speck < 900; speck += 1) {
    const shade = random() < 0.5 ? 18 : 190;
    context.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.05)`;
    context.fillRect(random() * size, random() * size, 1 + random() * 2, 1);
  }
  return canvas;
}

function grassCanvas(seed: number): HTMLCanvasElement {
  const size = 1_024;
  const random = seededRandom(seed);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.fillStyle = "#7D8C5E";
  context.fillRect(0, 0, size, size);

  // Soft mowing bands add scale to the lawn without a visible tile edge.
  context.save();
  context.translate(size / 2, size / 2);
  context.rotate(-Math.PI / 4);
  for (let band = -size; band < size; band += size / 8) {
    const light = Math.round((band + size) / (size / 8)) % 2 === 0;
    context.fillStyle = light ? "rgba(244, 248, 226, 0.07)" : "rgba(38, 58, 30, 0.05)";
    context.fillRect(band, -size, size / 8, size * 3);
  }
  context.restore();

  for (let patch = 0; patch < 120; patch += 1) {
    const x = random() * size;
    const y = random() * size;
    const radius = 20 + random() * 170;
    const shade = context.createRadialGradient(x, y, 0, x, y, radius);
    const tone = random() < 0.42 ? "52, 68, 38" : "146, 156, 108";
    shade.addColorStop(0, `rgba(${tone}, ${0.06 + random() * 0.12})`);
    shade.addColorStop(1, `rgba(${tone}, 0)`);
    context.fillStyle = shade;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  for (let blade = 0; blade < 90_000; blade += 1) {
    const x = random() * size;
    const y = random() * size;
    const length = 3 + random() * 10;
    const green = 84 + Math.floor(random() * 68);
    const red = green - 32 + Math.floor(random() * 20);
    const blue = green - 42 + Math.floor(random() * 14);
    context.strokeStyle = `rgba(${red}, ${green}, ${blue}, ${0.2 + random() * 0.42})`;
    context.lineWidth = random() < 0.12 ? 1.8 : 1;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + (random() - 0.5) * 3, y - length);
    context.stroke();
  }

  for (let dry = 0; dry < 320; dry += 1) {
    context.strokeStyle = `rgba(146, 135, 92, ${0.08 + random() * 0.14})`;
    context.lineWidth = 1;
    const x = random() * size;
    const y = random() * size;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + 1, y - 3 - random() * 4);
    context.stroke();
  }

  for (let clover = 0; clover < 420; clover += 1) {
    context.fillStyle = `rgba(${80 + random() * 30}, ${104 + random() * 36}, ${62 + random() * 24}, ${0.12 + random() * 0.2})`;
    context.beginPath();
    context.arc(random() * size, random() * size, 0.8 + random() * 1.4, 0, Math.PI * 2);
    context.fill();
  }
  return canvas;
}

function foliageCanvas(seed: number): HTMLCanvasElement {
  const size = 256;
  const random = seededRandom(seed);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.fillStyle = "#5A7146";
  context.fillRect(0, 0, size, size);

  for (let leaf = 0; leaf < 1_900; leaf += 1) {
    const x = random() * size;
    const y = random() * size;
    const radius = 1.5 + random() * 4.2;
    const green = 104 + Math.floor(random() * 70);
    context.fillStyle = `rgba(${green - 28}, ${green}, ${green - 34}, ${0.3 + random() * 0.55})`;
    context.save();
    context.translate(x, y);
    context.rotate(random() * Math.PI);
    context.beginPath();
    context.ellipse(0, 0, radius, radius * 0.52, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
  for (let shadow = 0; shadow < 24; shadow += 1) {
    const x = random() * size;
    const y = random() * size;
    const radius = 18 + random() * 48;
    const shade = context.createRadialGradient(x, y, 0, x, y, radius);
    shade.addColorStop(0, "rgba(18, 30, 16, 0.22)");
    shade.addColorStop(1, "rgba(18, 30, 16, 0)");
    context.fillStyle = shade;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  return canvas;
}

function gravelCanvas(seed: number): HTMLCanvasElement {
  const size = 256;
  const random = seededRandom(seed);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.fillStyle = "#8E8878";
  context.fillRect(0, 0, size, size);
  for (let pebble = 0; pebble < 1_500; pebble += 1) {
    const x = random() * size;
    const y = random() * size;
    const radius = 1 + random() * 4.2;
    const shade = 120 + Math.floor(random() * 70);
    context.fillStyle = `rgba(${shade}, ${shade - 6}, ${shade - 18}, ${0.45 + random() * 0.5})`;
    context.beginPath();
    context.ellipse(x, y, radius, radius * (0.55 + random() * 0.4), random() * Math.PI, 0, Math.PI * 2);
    context.fill();
  }
  for (let shadow = 0; shadow < 260; shadow += 1) {
    context.fillStyle = `rgba(48, 42, 34, ${0.06 + random() * 0.12})`;
    context.beginPath();
    context.arc(random() * size, random() * size, 1 + random() * 2.4, 0, Math.PI * 2);
    context.fill();
  }
  return canvas;
}

function mulchCanvas(seed: number): HTMLCanvasElement {
  const size = 256;
  const random = seededRandom(seed);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.fillStyle = "#3F3023";
  context.fillRect(0, 0, size, size);
  for (let chip = 0; chip < 1_400; chip += 1) {
    const x = random() * size;
    const y = random() * size;
    const length = 2 + random() * 9;
    const warmth = 66 + Math.floor(random() * 54);
    context.strokeStyle = `rgba(${warmth + 22}, ${warmth - 4}, ${Math.max(18, warmth - 30)}, ${0.4 + random() * 0.5})`;
    context.lineWidth = 1 + random() * 2.2;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + length * (0.6 + random() * 0.4), y + (random() - 0.5) * 2.4);
    context.stroke();
  }
  return canvas;
}

function barkCanvas(seed: number): HTMLCanvasElement {
  const size = 256;
  const random = seededRandom(seed);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.fillStyle = "#6B5138";
  context.fillRect(0, 0, size, size);
  for (let groove = 0; groove < 120; groove += 1) {
    const x = random() * size;
    const width = 1 + random() * 4;
    const shade = random() < 0.55 ? 46 : 132;
    context.fillStyle = `rgba(${shade}, ${Math.max(20, shade - 14)}, ${Math.max(14, shade - 26)}, ${0.12 + random() * 0.24})`;
    context.fillRect(x, 0, width, size);
  }
  for (let knot = 0; knot < 14; knot += 1) {
    context.strokeStyle = `rgba(40, 27, 17, ${0.2 + random() * 0.25})`;
    context.lineWidth = 1.4;
    context.beginPath();
    context.ellipse(random() * size, random() * size, 2 + random() * 5, 4 + random() * 10, 0, 0, Math.PI * 2);
    context.stroke();
  }
  return canvas;
}

function grassDetailCanvas(seed: number): HTMLCanvasElement {
  const size = 512;
  const random = seededRandom(seed);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.fillStyle = "#808080";
  context.fillRect(0, 0, size, size);
  for (let blade = 0; blade < 9_000; blade += 1) {
    const x = random() * size;
    const y = random() * size;
    const length = 2 + random() * 8;
    const shade = 78 + Math.floor(random() * 100);
    context.strokeStyle = `rgba(${shade}, ${shade}, ${shade}, ${0.16 + random() * 0.4})`;
    context.lineWidth = 0.8 + random() * 1.1;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + (random() - 0.5) * 3, y - length);
    context.stroke();
  }
  return canvas;
}

function concreteCanvas(seed: number): HTMLCanvasElement {
  const size = 256;
  const random = seededRandom(seed);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.fillStyle = "#B3AA9A";
  context.fillRect(0, 0, size, size);
  const image = context.getImageData(0, 0, size, size);
  for (let index = 0; index < image.data.length; index += 4) {
    const variation = (random() - 0.5) * 16;
    image.data[index] = Math.max(0, Math.min(255, image.data[index] + variation));
    image.data[index + 1] = Math.max(0, Math.min(255, image.data[index + 1] + variation));
    image.data[index + 2] = Math.max(0, Math.min(255, image.data[index + 2] + variation));
  }
  context.putImageData(image, 0, 0);
  for (let speck = 0; speck < 700; speck += 1) {
    const shade = random() < 0.5 ? 72 : 228;
    context.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.07)`;
    context.fillRect(random() * size, random() * size, 1, 1);
  }
  for (let broom = 0; broom < 220; broom += 1) {
    context.strokeStyle = `rgba(255, 255, 255, ${0.025 + random() * 0.045})`;
    context.lineWidth = 1;
    const y = random() * size;
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(size, y + (random() - 0.5) * 2);
    context.stroke();
  }
  context.fillStyle = "rgba(62, 58, 51, 0.55)";
  context.fillRect(0, 0, size, 3);
  context.fillRect(0, 0, 3, size);
  context.fillStyle = "rgba(255, 255, 255, 0.36)";
  context.fillRect(0, 3, size, 1);
  context.fillRect(3, 0, 1, size);
  return canvas;
}

function woodCanvas(seed: number): HTMLCanvasElement {
  const size = 512;
  const random = seededRandom(seed);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return canvas;

  for (let y = 0; y < size; y += 64) {
    const warmth = 158 + Math.floor(random() * 18);
    context.fillStyle = `rgb(${warmth}, ${warmth - 42}, ${warmth - 80})`;
    context.fillRect(0, y, size, 64);
    context.fillStyle = "rgba(55, 34, 19, 0.34)";
    context.fillRect(0, y + 62, size, 2);
    for (let grain = 0; grain < 8; grain += 1) {
      context.strokeStyle = `rgba(84, 52, 28, ${0.08 + random() * 0.08})`;
      context.lineWidth = 1;
      context.beginPath();
      const base = y + 8 + random() * 46;
      context.moveTo(0, base);
      for (let x = 0; x <= size; x += 32) {
        context.lineTo(x, base + Math.sin((x / size) * Math.PI * 2 + random()) * 3);
      }
      context.stroke();
    }
    context.fillStyle = "rgba(60, 36, 20, 0.34)";
    context.fillRect(Math.floor(random() * size), y + 20, 2, 24);
  }
  return canvas;
}

export function createRenderSkyTexture(timeOfDay: TimeOfDay = "golden"): THREE.CanvasTexture {
  const preset = TIME_PRESETS[timeOfDay];
  const palette = preset.sky;
  const width = 4_096;
  const height = 2_048;
  const random = seededRandom(809 + timeOfDay.length * 37);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return new THREE.CanvasTexture(canvas);

  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, palette.zenith);
  sky.addColorStop(0.3, palette.upper);
  sky.addColorStop(0.465, palette.mid);
  sky.addColorStop(0.49, palette.horizon);
  sky.addColorStop(0.5, palette.haze);
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height * 0.5);

  const ground = context.createLinearGradient(0, height * 0.5, 0, height);
  ground.addColorStop(0, palette.groundTop);
  ground.addColorStop(0.35, palette.groundMid);
  ground.addColorStop(1, palette.groundBottom);
  context.fillStyle = ground;
  context.fillRect(0, height * 0.5, width, height * 0.5);

  const sun = renderSunDirection(timeOfDay);
  const sunU = Math.atan2(sun.z, sun.x) / (Math.PI * 2) + 0.5;
  const sunV = 0.5 + Math.asin(sun.y) / Math.PI;
  const sunX = sunU * width;
  const sunY = (1 - sunV) * height;

  if (palette.stars > 0) {
    for (let star = 0; star < palette.stars; star += 1) {
      const x = random() * width;
      const y = random() * height * 0.5;
      const radius = 0.5 + random() * 1.5;
      context.fillStyle = `rgba(225, 238, 255, ${0.25 + random() * 0.65})`;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }
  }

  const glowRadius = height * (palette.moon ? 0.2 : 0.34);
  const glow = context.createRadialGradient(sunX, sunY, 0, sunX, sunY, glowRadius);
  glow.addColorStop(0, palette.glowCore);
  glow.addColorStop(palette.moon ? 0.03 : 0.014, palette.glowCore);
  glow.addColorStop(0.05, palette.glow);
  glow.addColorStop(0.2, palette.glow.replace(/[\d.]+\)$/, "0.12)"));
  glow.addColorStop(1, "rgba(255, 233, 192, 0)");
  context.fillStyle = glow;
  context.fillRect(sunX - glowRadius, sunY - glowRadius, glowRadius * 2, glowRadius * 2);

  if (palette.moon) {
    const moonRadius = height * 0.014;
    context.fillStyle = "rgba(232, 241, 255, 0.96)";
    context.beginPath();
    context.arc(sunX, sunY, moonRadius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "rgba(160, 178, 204, 0.28)";
    context.beginPath();
    context.arc(sunX - moonRadius * 0.28, sunY - moonRadius * 0.2, moonRadius * 0.82, 0, Math.PI * 2);
    context.fill();
  }

  for (let cloud = 0; cloud < 32; cloud += 1) {
    const centerX = random() * width;
    const centerY = height * (0.1 + random() * 0.31);
    const spread = 120 + random() * 260;
    const lobes = 4 + Math.floor(random() * 5);
    for (let lobe = 0; lobe < lobes; lobe += 1) {
      const x = centerX + (random() - 0.5) * spread * 2;
      const y = centerY + (random() - 0.5) * spread * 0.36;
      const radiusX = 90 + random() * 210;
      const radiusY = 16 + random() * 42;
      const haze = context.createRadialGradient(x, y, 0, x, y, radiusX);
      haze.addColorStop(0, `rgba(${palette.cloud}, ${palette.cloudAlpha * (0.55 + random() * 0.9)})`);
      haze.addColorStop(0.55, `rgba(${palette.cloud}, ${palette.cloudAlpha * 0.42})`);
      haze.addColorStop(1, `rgba(${palette.cloud}, 0)`);
      context.save();
      context.translate(x, y);
      context.scale(1, radiusY / radiusX);
      context.fillStyle = haze;
      context.beginPath();
      context.arc(0, 0, radiusX, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  for (let cloud = 0; cloud < 14; cloud += 1) {
    const centerX = random() * width;
    const centerY = height * (0.43 + random() * 0.05);
    const radiusX = 220 + random() * 420;
    const radiusY = 7 + random() * 18;
    const bank = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radiusX);
    bank.addColorStop(0, `rgba(${palette.cloud}, ${palette.cloudAlpha * (0.5 + random() * 0.6)})`);
    bank.addColorStop(0.6, `rgba(${palette.cloud}, ${palette.cloudAlpha * 0.3})`);
    bank.addColorStop(1, `rgba(${palette.cloud}, 0)`);
    context.save();
    context.translate(centerX, centerY);
    context.scale(1, radiusY / radiusX);
    context.fillStyle = bank;
    context.beginPath();
    context.arc(0, 0, radiusX, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  const haze = context.createLinearGradient(0, height * 0.475, 0, height * 0.5);
  haze.addColorStop(0, `${palette.haze}00`);
  haze.addColorStop(1, palette.haze);
  context.globalAlpha = 0.34;
  context.fillStyle = haze;
  context.fillRect(0, height * 0.475, width, height * 0.025);
  context.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export interface RenderEnvironment {
  skyTexture: THREE.CanvasTexture;
  environmentTarget: THREE.WebGLRenderTarget;
  skyDome: THREE.Mesh;
}

export const ENHANCED_GROUND_SIZE = 2_200;
export const ENHANCED_CAMERA_FAR = 1_200;

export function createRenderEnvironment(renderer: THREE.WebGLRenderer, timeOfDay: TimeOfDay = "golden"): RenderEnvironment {
  const skyTexture = createRenderSkyTexture(timeOfDay);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environmentTarget = pmrem.fromEquirectangular(skyTexture);
  pmrem.dispose();
  const skyMaterial = new THREE.MeshBasicMaterial({
    map: skyTexture,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
    toneMapped: false,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1_000, 64, 40), skyMaterial);
  skyDome.name = "sky-dome";
  skyDome.renderOrder = -1;
  skyDome.frustumCulled = false;
  return { skyTexture, environmentTarget, skyDome };
}

export function disposeRenderEnvironment(environment: RenderEnvironment) {
  environment.skyDome.geometry.dispose();
  if (environment.skyDome.material instanceof THREE.Material) environment.skyDome.material.dispose();
  environment.environmentTarget.dispose();
  environment.skyTexture.dispose();
}

export function createRenderMaterials(): RenderMaterials {
  const stucco = finishTexture(stuccoCanvas(101), 2.6, 1.8, THREE.SRGBColorSpace);
  const stuccoBump = finishTexture(stuccoBumpCanvas(101), 2.6, 1.8, THREE.NoColorSpace);
  const roof = finishTexture(roofCanvas(203), 3.2, 2.2, THREE.SRGBColorSpace);
  const grass = finishTexture(grassCanvas(307), 34, 34, THREE.SRGBColorSpace);
  const grassDetail = finishTexture(grassDetailCanvas(309), 34, 34, THREE.NoColorSpace);
  const concrete = finishTexture(concreteCanvas(401), 1, 1, THREE.SRGBColorSpace);
  const gravel = finishTexture(gravelCanvas(211), 2, 2, THREE.SRGBColorSpace);
  const mulch = finishTexture(mulchCanvas(223), 2, 2, THREE.SRGBColorSpace);
  const bark = finishTexture(barkCanvas(227), 1.6, 2.4, THREE.SRGBColorSpace);
  const wood = finishTexture(woodCanvas(503), 2.4, 2.4, THREE.SRGBColorSpace);
  const foliage = finishTexture(foliageCanvas(607), 2, 2, THREE.SRGBColorSpace);

  const wall = new THREE.MeshStandardMaterial({
    color: "#FFFFFF",
    map: stucco,
    bumpMap: stuccoBump,
    bumpScale: 0.02,
    roughness: 0.84,
    metalness: 0,
    side: THREE.DoubleSide,
    envMapIntensity: 0.95,
  });
  const roofMaterial = new THREE.MeshStandardMaterial({
    color: "#FFFFFF",
    map: roof,
    bumpMap: roof,
    bumpScale: 0.012,
    roughness: 0.62,
    metalness: 0.08,
    envMapIntensity: 1.1,
  });
  const trim = new THREE.MeshStandardMaterial({
    color: "#F4F0E7",
    roughness: 0.46,
    metalness: 0.02,
    envMapIntensity: 1.05,
  });
  const floor = new THREE.MeshStandardMaterial({
    color: "#FFFFFF",
    map: wood,
    roughness: 0.52,
    metalness: 0,
    envMapIntensity: 0.7,
  });
  const slab = new THREE.MeshStandardMaterial({
    color: "#C9C1B2",
    roughness: 0.94,
    metalness: 0,
    envMapIntensity: 0.45,
  });
  const ceiling = new THREE.MeshStandardMaterial({
    color: "#F7F3EB",
    roughness: 0.92,
    metalness: 0,
    envMapIntensity: 0.4,
  });
  const ground = new THREE.MeshStandardMaterial({
    color: "#FFFFFF",
    map: grass,
    bumpMap: grassDetail,
    bumpScale: 0.022,
    roughness: 1,
    metalness: 0,
    envMapIntensity: 0.42,
    vertexColors: true,
  });
  const path = new THREE.MeshStandardMaterial({
    color: "#FFFFFF",
    map: concrete,
    bumpMap: concrete,
    bumpScale: 0.012,
    roughness: 0.92,
    metalness: 0,
    envMapIntensity: 0.5,
  });
  const gravelMaterial = new THREE.MeshStandardMaterial({
    color: "#FFFFFF",
    map: gravel,
    bumpMap: gravel,
    bumpScale: 0.018,
    roughness: 0.98,
    metalness: 0,
    envMapIntensity: 0.35,
  });
  const step = new THREE.MeshStandardMaterial({
    color: "#D6CFC0",
    roughness: 0.9,
    metalness: 0,
    envMapIntensity: 0.45,
  });
  const shrub = new THREE.MeshStandardMaterial({
    color: "#FFFFFF",
    map: foliage,
    bumpMap: foliage,
    bumpScale: 0.035,
    roughness: 0.84,
    metalness: 0,
    envMapIntensity: 0.4,
  });
  const trunk = new THREE.MeshStandardMaterial({
    color: "#FFFFFF",
    map: bark,
    bumpMap: bark,
    bumpScale: 0.02,
    roughness: 0.96,
    metalness: 0,
    envMapIntensity: 0.24,
  });
  const mulchMaterial = new THREE.MeshStandardMaterial({
    color: "#FFFFFF",
    map: mulch,
    bumpMap: mulch,
    bumpScale: 0.02,
    roughness: 1,
    metalness: 0,
    envMapIntensity: 0.22,
  });
  const blossom = new THREE.MeshStandardMaterial({
    color: "#E9D6A2",
    roughness: 0.82,
    metalness: 0,
    envMapIntensity: 0.32,
  });
  const lamp = new THREE.MeshStandardMaterial({
    color: "#2B312D",
    emissive: "#FFC27B",
    emissiveIntensity: 0.18,
    roughness: 0.55,
    metalness: 0.28,
    envMapIntensity: 0.6,
  });

  return {
    wall,
    roof: roofMaterial,
    trim,
    floor,
    slab,
    ceiling,
    ground,
    path,
    gravel: gravelMaterial,
    step,
    shrub,
    trunk,
    mulch: mulchMaterial,
    blossom,
    lamp,
    textures: [stucco, stuccoBump, roof, grass, grassDetail, concrete, gravel, mulch, bark, wood, foliage],
  };
}

export function disposeRenderMaterials(materials: RenderMaterials) {
  const seen = new Set<THREE.Material>();
  Object.values(materials).forEach((value) => {
    if (value instanceof THREE.Material && !seen.has(value)) {
      seen.add(value);
      value.dispose();
    }
  });
  materials.textures.forEach((texture) => texture.dispose());
}

export function renderSunDirection(timeOfDay: TimeOfDay = "golden"): THREE.Vector3 {
  const preset = TIME_PRESETS[timeOfDay];
  const phi = THREE.MathUtils.degToRad(90 - preset.sun.elevationDeg);
  const theta = THREE.MathUtils.degToRad(preset.sun.azimuthDeg);
  return new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
}
