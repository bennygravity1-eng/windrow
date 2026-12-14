export type LandscapeStyle = "courtyard" | "woodland" | "meadow" | "minimal";
export type TimeOfDay = "morning" | "midday" | "golden" | "night";

export interface SceneEnvironment {
  landscape: LandscapeStyle;
  timeOfDay: TimeOfDay;
}

export interface LandscapeOption {
  id: LandscapeStyle;
  label: string;
  description: string;
}

export interface TimeOption {
  id: TimeOfDay;
  label: string;
  description: string;
}

export const LANDSCAPE_OPTIONS: readonly LandscapeOption[] = [
  { id: "courtyard", label: "Courtyard", description: "Clipped hedging, ornamental trees, and a formal front walk." },
  { id: "woodland", label: "Woodland", description: "Dense mixed trees and undergrowth around the house." },
  { id: "meadow", label: "Meadow", description: "Open grasses, wildflowers, and scattered trees." },
  { id: "minimal", label: "Minimal", description: "A clean walk with a few sculptural trees and shrubs." },
];

export const TIME_OPTIONS: readonly TimeOption[] = [
  { id: "morning", label: "Morning", description: "Low, soft sunrise light with a warm horizon." },
  { id: "midday", label: "Midday", description: "Bright, neutral daylight with crisp short shadows." },
  { id: "golden", label: "Golden hour", description: "Warm low sun and long soft shadows." },
  { id: "night", label: "Night", description: "Moonlight, warm interior glow, and lit path lamps." },
];

export interface SkyPalette {
  zenith: string;
  upper: string;
  mid: string;
  horizon: string;
  haze: string;
  groundTop: string;
  groundMid: string;
  groundBottom: string;
  glow: string;
  glowCore: string;
  cloud: string;
  cloudAlpha: number;
  stars: number;
  moon: boolean;
}

export interface TimePreset {
  id: TimeOfDay;
  label: string;
  description: string;
  night: boolean;
  sun: {
    azimuthDeg: number;
    elevationDeg: number;
    color: string;
    intensity: number;
  };
  hemisphere: {
    sky: string;
    ground: string;
    intensity: number;
  };
  fill: {
    color: string;
    intensity: number;
  };
  ambient: {
    color: string;
    interior: number;
  };
  fog: {
    color: string;
    near: number;
    far: number;
  };
  exposure: number;
  environmentIntensity: number;
  roomLight: number;
  pathLight: number;
  windowGlow: number;
  sky: SkyPalette;
}

export const TIME_PRESETS: Record<TimeOfDay, TimePreset> = {
  morning: {
    id: "morning",
    label: "Morning",
    description: "Low, soft sunrise light with a warm horizon.",
    night: false,
    sun: { azimuthDeg: -82, elevationDeg: 12, color: "#FFD2A1", intensity: 4 },
    hemisphere: { sky: "#DDE8F3", ground: "#6E7A63", intensity: 0.55 },
    fill: { color: "#D7E4EE", intensity: 0.34 },
    ambient: { color: "#FFF0DD", interior: 0.85 },
    fog: { color: "#E7DDCC", near: 55, far: 260 },
    exposure: 1.06,
    environmentIntensity: 0.85,
    roomLight: 16,
    pathLight: 0.8,
    windowGlow: 0.06,
    sky: {
      zenith: "#2C5580",
      upper: "#5C87AC",
      mid: "#97B6C9",
      horizon: "#F2CFA2",
      haze: "#E7DDCC",
      groundTop: "#D6D5C2",
      groundMid: "#9DA284",
      groundBottom: "#6E785C",
      glow: "rgba(255, 176, 100, 0.55)",
      glowCore: "rgba(255, 241, 213, 1)",
      cloud: "255, 246, 233",
      cloudAlpha: 0.06,
      stars: 0,
      moon: false,
    },
  },
  midday: {
    id: "midday",
    label: "Midday",
    description: "Bright, neutral daylight with crisp short shadows.",
    night: false,
    sun: { azimuthDeg: -26, elevationDeg: 58, color: "#FFF6E4", intensity: 4.8 },
    hemisphere: { sky: "#D8E8F6", ground: "#78836B", intensity: 0.7 },
    fill: { color: "#D9E6F2", intensity: 0.42 },
    ambient: { color: "#FFF8EA", interior: 0.95 },
    fog: { color: "#EDF1E4", near: 65, far: 300 },
    exposure: 0.96,
    environmentIntensity: 0.92,
    roomLight: 12,
    pathLight: 0,
    windowGlow: 0,
    sky: {
      zenith: "#1E5C9B",
      upper: "#4A90CC",
      mid: "#8EC3E0",
      horizon: "#E8EDE0",
      haze: "#F1F3E8",
      groundTop: "#DCE2D3",
      groundMid: "#A8B098",
      groundBottom: "#79836A",
      glow: "rgba(255, 248, 220, 0.5)",
      glowCore: "rgba(255, 255, 252, 1)",
      cloud: "255, 253, 247",
      cloudAlpha: 0.05,
      stars: 0,
      moon: false,
    },
  },
  golden: {
    id: "golden",
    label: "Golden hour",
    description: "Warm low sun and long soft shadows.",
    night: false,
    sun: { azimuthDeg: -58, elevationDeg: 18, color: "#FFD2A0", intensity: 4.8 },
    hemisphere: { sky: "#CFDDEC", ground: "#67715A", intensity: 0.55 },
    fill: { color: "#C8D9E8", intensity: 0.34 },
    ambient: { color: "#FFF0DA", interior: 0.9 },
    fog: { color: "#E8D8BF", near: 55, far: 250 },
    exposure: 1.07,
    environmentIntensity: 0.85,
    roomLight: 19,
    pathLight: 0,
    windowGlow: 0.04,
    sky: {
      zenith: "#2C537D",
      upper: "#6288A8",
      mid: "#9BB4C1",
      horizon: "#F3C48A",
      haze: "#E7D6BB",
      groundTop: "#E2D8C2",
      groundMid: "#AAA88B",
      groundBottom: "#73795F",
      glow: "rgba(255, 180, 95, 0.6)",
      glowCore: "rgba(255, 241, 199, 1)",
      cloud: "255, 246, 232",
      cloudAlpha: 0.07,
      stars: 0,
      moon: false,
    },
  },
  night: {
    id: "night",
    label: "Night",
    description: "Moonlight, warm interior glow, and lit path lamps.",
    night: true,
    sun: { azimuthDeg: 142, elevationDeg: 38, color: "#B6CAE9", intensity: 0.95 },
    hemisphere: { sky: "#223449", ground: "#26301F", intensity: 0.5 },
    fill: { color: "#607C9F", intensity: 0.3 },
    ambient: { color: "#8FA6C4", interior: 0.55 },
    fog: { color: "#18253A", near: 40, far: 190 },
    exposure: 1.2,
    environmentIntensity: 0.55,
    roomLight: 30,
    pathLight: 2.2,
    windowGlow: 0.32,
    sky: {
      zenith: "#030713",
      upper: "#081322",
      mid: "#12243B",
      horizon: "#2C4058",
      haze: "#1B2C42",
      groundTop: "#1B2837",
      groundMid: "#141E2A",
      groundBottom: "#0E151D",
      glow: "rgba(197, 218, 245, 0.32)",
      glowCore: "rgba(236, 244, 255, 0.95)",
      cloud: "90, 110, 140",
      cloudAlpha: 0.01,
      stars: 1_100,
      moon: true,
    },
  },
};

export const DEFAULT_SCENE_ENVIRONMENT: SceneEnvironment = {
  landscape: "courtyard",
  timeOfDay: "golden",
};

export function isLandscapeStyle(value: unknown): value is LandscapeStyle {
  return LANDSCAPE_OPTIONS.some((option) => option.id === value);
}

export function isTimeOfDay(value: unknown): value is TimeOfDay {
  return TIME_OPTIONS.some((option) => option.id === value);
}

export function normalizeSceneEnvironment(value: unknown): SceneEnvironment {
  if (!value || typeof value !== "object") return { ...DEFAULT_SCENE_ENVIRONMENT };
  const record = value as Record<string, unknown>;
  return {
    landscape: isLandscapeStyle(record.landscape) ? record.landscape : DEFAULT_SCENE_ENVIRONMENT.landscape,
    timeOfDay: isTimeOfDay(record.timeOfDay) ? record.timeOfDay : DEFAULT_SCENE_ENVIRONMENT.timeOfDay,
  };
}

export function parseSceneEnvironment(raw: string | null): SceneEnvironment {
  if (!raw) return { ...DEFAULT_SCENE_ENVIRONMENT };
  try {
    return normalizeSceneEnvironment(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SCENE_ENVIRONMENT };
  }
}

export function landscapeLabel(landscape: LandscapeStyle): string {
  return LANDSCAPE_OPTIONS.find((option) => option.id === landscape)?.label ?? "Courtyard";
}

export function timeOfDayLabel(timeOfDay: TimeOfDay): string {
  return TIME_OPTIONS.find((option) => option.id === timeOfDay)?.label ?? "Golden hour";
}

export function sceneEnvironmentLabel(environment: SceneEnvironment): string {
  return `${landscapeLabel(environment.landscape)} · ${timeOfDayLabel(environment.timeOfDay)}`;
}
