import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  appUrl,
  openRouterApiKey,
  openRouterBaseUrl,
  openRouterCurlBin,
  openRouterImageModel,
  openRouterModel,
  openRouterProxyUrl,
  openRouterTimeoutMs,
} from "@/server/config";
import { ApiError } from "@/server/http";

export interface PlanImageInput {
  page: number;
  dataUrl: string;
}

export interface PlanModelUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  costUsd: number;
}

export interface PlanModelResponse {
  data: unknown;
  model: string;
  provider: string | null;
  usage: PlanModelUsage;
}

interface OpenRouterPayload {
  error?: { message?: string; code?: number | string; type?: string };
  message?: string;
  choices?: Array<{ message?: { content?: unknown }; finish_reason?: string }>;
  model?: string;
  provider?: string;
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number; cost?: number };
}

interface OpenRouterImagePayload {
  error?: { message?: string; code?: number | string; type?: string };
  message?: string;
  data?: Array<{ b64_json?: string; url?: string; media_type?: string }>;
  model?: string;
  provider?: string;
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number; cost?: number };
}

export type RealisticPhotoView = "outside" | "inside";
export type RealisticPhotoLandscape = "courtyard" | "woodland" | "meadow" | "minimal";
export type RealisticPhotoTime = "morning" | "midday" | "golden" | "night";

export interface RealisticPhotoResponse {
  dataUrl: string;
  model: string;
  provider: string | null;
  costUsd: number;
  totalTokens: number;
}

type TransportPurpose = "plan" | "photo";

const HTTP_STATUS_MARKER = "__AI_ARCHITECT_HTTP_STATUS__";

function transportTimeoutMessage(purpose: TransportPurpose): string {
  return purpose === "photo"
    ? "The AI photo took too long. Your rendered picture is still here; try again."
    : "The AI plan reader took too long. Your file is saved; try again.";
}

function transportUnreachableMessage(purpose: TransportPurpose): string {
  return purpose === "photo"
    ? "The AI photo service could not be reached. Your rendered picture is still here; try again in a moment."
    : "The AI plan reader could not be reached. Your file is saved; try again in a moment.";
}

function contentText(content: unknown): string | null {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    const parts = content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part && typeof part.text === "string") return part.text;
        return "";
      })
      .filter(Boolean);
    return parts.length ? parts.join("\n") : null;
  }
  return null;
}

export function parseJsonContent(text: string): unknown {
  let cleaned = text.trim();
  const fenced = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) cleaned = fenced[1].trim();
  const first = cleaned.indexOf("{");
  const last = cleaned.lastIndexOf("}");
  if (first >= 0 && last > first) cleaned = cleaned.slice(first, last + 1);
  try {
    return JSON.parse(cleaned) as unknown;
  } catch {
    throw new ApiError(
      502,
      "ai_bad_json",
      "The plan reader answered in a format we could not use. Your file is saved; try again.",
    );
  }
}

function friendlyProviderError(status: number, providerMessage: string | null): ApiError {
  const details = providerMessage ? { providerMessage: providerMessage.slice(0, 500) } : undefined;
  if (status === 401 || status === 403) {
    return new ApiError(
      503,
      "ai_blocked",
      "The AI plan reader is not available on this network right now. Your file is saved and your design is unchanged.",
      details,
    );
  }
  if (status === 402) {
    return new ApiError(
      503,
      "ai_credits",
      "The AI plan reader has no remaining credit. Your file is saved and your design is unchanged.",
      details,
    );
  }
  if (status === 404) {
    return new ApiError(
      503,
      "ai_model_unavailable",
      "The AI plan reader model is not available. Your file is saved and your design is unchanged.",
      details,
    );
  }
  if (status === 429) {
    return new ApiError(
      503,
      "ai_busy",
      "The AI plan reader is busy. Your file is saved; try again in a minute.",
      details,
    );
  }
  if (status === 400 || status === 422) {
    return new ApiError(
      502,
      "ai_rejected",
      "The AI plan reader could not read this file. Try a clearer PDF or photograph of the floor plan.",
      details,
    );
  }
  return new ApiError(
    502,
    "ai_unavailable",
    "The AI plan reader had a problem. Your file is saved and your design is unchanged; try again.",
    details,
  );
}

function friendlyImageError(status: number, providerMessage: string | null): ApiError {
  const details = providerMessage ? { providerMessage: providerMessage.slice(0, 500) } : undefined;
  if (status === 401 || status === 403) {
    return new ApiError(
      503,
      "ai_photo_blocked",
      "The AI photo maker is not available on this network right now. Your rendered picture is still here.",
      details,
    );
  }
  if (status === 402) {
    return new ApiError(
      503,
      "ai_photo_credits",
      "The AI photo maker has no remaining credit. Your rendered picture is still here.",
      details,
    );
  }
  if (status === 404) {
    return new ApiError(
      503,
      "ai_photo_model_unavailable",
      "The AI photo model is not available. Your rendered picture is still here.",
      details,
    );
  }
  if (status === 429) {
    return new ApiError(
      503,
      "ai_photo_busy",
      "The AI photo maker is busy. Your rendered picture is still here; try again in a minute.",
      details,
    );
  }
  if (status === 400 || status === 422) {
    return new ApiError(
      502,
      "ai_photo_rejected",
      "The AI photo maker could not use this view. Your rendered picture is still here; try another view.",
      details,
    );
  }
  return new ApiError(
    502,
    "ai_photo_unavailable",
    "The AI photo maker had a problem. Your rendered picture is still here; try again.",
    details,
  );
}

function buildBody(input: {
  images: PlanImageInput[];
  systemPrompt: string;
  userPrompt: string;
  jsonSchema: Record<string, unknown> | null;
}): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model: openRouterModel(),
    messages: [
      { role: "system", content: input.systemPrompt },
      {
        role: "user",
        content: [
          { type: "text", text: input.userPrompt },
          ...input.images.map((image) => ({
            type: "image_url",
            image_url: { url: image.dataUrl },
          })),
        ],
      },
    ],
    temperature: 0.1,
    max_tokens: 24_000,
    usage: { include: true },
    // DeepSeek V4.1 Flash is a hybrid reasoning model. Plan transcription is a
    // structured extraction task; thinking mode burns the whole output budget.
    reasoning: { effort: "none" },
    provider: { zdr: true },
  };
  if (input.jsonSchema) {
    body.response_format = {
      type: "json_schema",
      json_schema: {
        name: "floor_plan_read",
        strict: true,
        schema: input.jsonSchema,
      },
    };
  } else {
    body.response_format = { type: "json_object" };
  }
  return body;
}

interface TransportResult {
  status: number;
  raw: string;
}

async function fetchTransport(
  url: string,
  key: string,
  requestUrl: string,
  body: string,
  timeoutMs: number,
  purpose: TransportPurpose = "plan",
): Promise<TransportResult> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "HTTP-Referer": appUrl(requestUrl),
        "X-Title": "AI Architect",
      },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new ApiError(
      timedOut ? 504 : 503,
      timedOut ? "ai_timeout" : "ai_unreachable",
      timedOut ? transportTimeoutMessage(purpose) : transportUnreachableMessage(purpose),
    );
  }
  return { status: response.status, raw: await response.text() };
}

function proxyArgs(proxyUrl: string): string[] {
  if (proxyUrl.startsWith("socks5h://")) {
    return ["--socks5-hostname", proxyUrl.slice("socks5h://".length)];
  }
  if (proxyUrl.startsWith("socks5://")) {
    return ["--socks5", proxyUrl.slice("socks5://".length)];
  }
  if (proxyUrl.startsWith("http://") || proxyUrl.startsWith("https://")) {
    return ["--proxy", proxyUrl];
  }
  throw new ApiError(500, "ai_proxy_invalid", "The AI proxy address is not a supported proxy URL.");
}

/**
 * Some host networks (including this project's Iran-based network) cannot reach
 * OpenRouter from Node. Curl through a configured SOCKS/HTTP proxy is the
 * server-side transport in that case. The key is passed through curl's config
 * stdin, never through process arguments.
 */
async function curlTransport(
  url: string,
  key: string,
  requestUrl: string,
  body: string,
  timeoutMs: number,
  purpose: TransportPurpose = "plan",
): Promise<TransportResult> {
  const proxyUrl = openRouterProxyUrl();
  if (!proxyUrl) {
    throw new ApiError(500, "ai_proxy_missing", "The AI proxy is not configured.");
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "ai-architect-openrouter-"));
  const bodyPath = path.join(tempDir, "request.json");
  await fs.writeFile(bodyPath, body, "utf8");

  const safeKey = key.replace(/[\r\n"]/g, "");
  const safeReferer = appUrl(requestUrl).replace(/[\r\n"]/g, "");
  const config = [
    `url = "${url}"`,
    'request = "POST"',
    `header = "Authorization: Bearer ${safeKey}"`,
    'header = "Content-Type: application/json"',
    `header = "HTTP-Referer: ${safeReferer}"`,
    'header = "X-Title: AI Architect"',
    `data-binary = "@${bodyPath.replace(/\\/g, "/")}"`,
    "silent",
    "show-error",
    "compressed",
  ].join("\n");

  const args = [
    "--config",
    "-",
    "--max-time",
    String(Math.ceil(timeoutMs / 1000)),
    "--connect-timeout",
    "25",
    "--write-out",
    `\n${HTTP_STATUS_MARKER}%{http_code}`,
    ...proxyArgs(proxyUrl),
  ];

  let stdout = "";
  let stderr = "";
  let exitCode: number | null = null;
  let timedOut = false;

  const child = spawn(openRouterCurlBin(), args, {
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true,
  });
  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => {
    stdout += chunk;
    if (stdout.length > 30 * 1024 * 1024) child.kill();
  });
  child.stderr.on("data", (chunk: string) => {
    stderr += chunk;
  });

  const watchdog = setTimeout(() => {
    timedOut = true;
    child.kill();
  }, timeoutMs + 10_000);

  try {
    await new Promise<void>((resolve, reject) => {
      child.on("error", reject);
      child.on("close", (code) => {
        exitCode = code;
        resolve();
      });
      child.stdin.end(config);
    });
  } catch (error) {
    throw new ApiError(
      503,
      "ai_unreachable",
      `The AI ${purpose === "photo" ? "photo service" : "plan reader"} could not start its secure connection. ${error instanceof Error ? error.message : ""}`.trim(),
    );
  } finally {
    clearTimeout(watchdog);
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
  }

  const markerIndex = stdout.lastIndexOf(HTTP_STATUS_MARKER);
  const raw = markerIndex >= 0 ? stdout.slice(0, markerIndex) : stdout;
  const status = markerIndex >= 0 ? Number(stdout.slice(markerIndex + HTTP_STATUS_MARKER.length).trim()) : 0;

  if (!status || !Number.isFinite(status)) {
    if (timedOut || exitCode === 28) {
      throw new ApiError(504, "ai_timeout", transportTimeoutMessage(purpose));
    }
    console.error(`OpenRouter curl transport failed (exit ${exitCode}): ${stderr.slice(0, 500)}`);
    throw new ApiError(503, "ai_unreachable", transportUnreachableMessage(purpose));
  }

  return { status, raw };
}

async function callOpenRouter(input: {
  requestUrl: string;
  images: PlanImageInput[];
  systemPrompt: string;
  userPrompt: string;
  jsonSchema: Record<string, unknown> | null;
  timeoutMs?: number;
}): Promise<PlanModelResponse> {
  const key = openRouterApiKey();
  if (!key) {
    throw new ApiError(
      503,
      "ai_not_configured",
      "The AI plan reader is not connected on this server. Your file is saved and your design is unchanged.",
    );
  }

  const url = `${openRouterBaseUrl()}/chat/completions`;
  const body = JSON.stringify(buildBody(input));
  const timeoutMs = Math.min(input.timeoutMs ?? openRouterTimeoutMs(), 300_000);
  const transport = openRouterProxyUrl()
    ? await curlTransport(url, key, input.requestUrl, body, timeoutMs, "plan")
    : await fetchTransport(url, key, input.requestUrl, body, timeoutMs, "plan");

  let payload: OpenRouterPayload | null = null;
  try {
    payload = transport.raw ? (JSON.parse(transport.raw) as OpenRouterPayload) : null;
  } catch {
    payload = null;
  }

  if (transport.status < 200 || transport.status >= 300) {
    const message = payload?.error?.message ?? payload?.message ?? transport.raw.slice(0, 300);
    console.error(`OpenRouter plan read failed (${transport.status}): ${message}`);
    throw friendlyProviderError(transport.status, message ?? null);
  }

  const content = contentText(payload?.choices?.[0]?.message?.content);
  if (!content) {
    const finish = payload?.choices?.[0]?.finish_reason;
    throw new ApiError(
      502,
      "ai_empty",
      finish === "length"
        ? "The plan reader ran out of room before it could finish the design. Try a simpler floor plan page."
        : "The plan reader returned no plan. Your file is saved; try another page or a clearer scan.",
    );
  }

  const data = parseJsonContent(content);
  const usage = payload?.usage ?? {};
  return {
    data,
    model: payload?.model ?? openRouterModel(),
    provider: payload?.provider ?? null,
    usage: {
      promptTokens: Number(usage.prompt_tokens ?? 0) || 0,
      completionTokens: Number(usage.completion_tokens ?? 0) || 0,
      totalTokens: Number(usage.total_tokens ?? 0) || 0,
      costUsd: Number(usage.cost ?? 0) || 0,
    },
  };
}

export async function requestPlanJson(input: {
  requestUrl: string;
  images: PlanImageInput[];
  systemPrompt: string;
  userPrompt: string;
  jsonSchema: Record<string, unknown>;
  timeoutMs?: number;
}): Promise<PlanModelResponse> {
  try {
    return await callOpenRouter(input);
  } catch (error) {
    // Some providers reject a strict JSON schema but still support JSON mode.
    if (error instanceof ApiError && error.code === "ai_rejected") {
      return callOpenRouter({ ...input, jsonSchema: null });
    }
    throw error;
  }
}

const IMAGE_ASPECT_RATIOS = [
  { label: "1:1", value: 1 },
  { label: "4:5", value: 4 / 5 },
  { label: "3:4", value: 3 / 4 },
  { label: "2:3", value: 2 / 3 },
  { label: "9:16", value: 9 / 16 },
  { label: "5:4", value: 5 / 4 },
  { label: "4:3", value: 4 / 3 },
  { label: "3:2", value: 3 / 2 },
  { label: "16:9", value: 16 / 9 },
  { label: "2:1", value: 2 },
] as const;

const LANDSCAPE_BRIEF: Record<RealisticPhotoLandscape, string> = {
  courtyard: "formal clipped hedging, ornamental trees, and a clean front walk",
  woodland: "dense mixed woodland and natural undergrowth",
  meadow: "open grasses, wildflowers, and scattered trees",
  minimal: "a restrained modern landscape with a few sculptural trees and shrubs",
};

const TIME_BRIEF: Record<RealisticPhotoTime, string> = {
  morning: "soft low sunrise light with a warm horizon",
  midday: "bright neutral daylight with crisp short shadows",
  golden: "warm low golden-hour sun with long soft shadows",
  night: "night-time moonlight, warm interior glow, and lit path lamps",
};

/** Match the render's aspect to the nearest ratio Seedream 5.5 accepts. */
export function nearestImageAspectRatio(width: number, height: number): string {
  const safeWidth = Number.isFinite(width) && width > 0 ? width : 3;
  const safeHeight = Number.isFinite(height) && height > 0 ? height : 2;
  const ratio = Math.min(2.2, Math.max(0.5, safeWidth / safeHeight));
  let best: (typeof IMAGE_ASPECT_RATIOS)[number] = IMAGE_ASPECT_RATIOS[0];
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const candidate of IMAGE_ASPECT_RATIOS) {
    const distance = Math.abs(Math.log(ratio / candidate.value));
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best.label;
}

export function buildRealisticPhotoPrompt(input: {
  view: RealisticPhotoView;
  landscape: RealisticPhotoLandscape;
  timeOfDay: RealisticPhotoTime;
}): string {
  const interior = input.view === "inside";
  const glazing = interior
    ? "clear glazing with the shared garden visible through the windows"
    : "clear glazing with the lit interior visible through the windows";
  return [
    `Turn the supplied geometry-locked ${interior ? "interior" : "exterior"} render into a photorealistic architectural photograph of exactly the same house from exactly the same camera position, lens, and framing.`,
    "The render is the only source of truth for geometry: preserve every wall, floor level, ceiling line, roof plane, window and door opening, mullion, product, step, and the site layout exactly as shown.",
    "Do not add, remove, move, resize, or reinterpret any architectural element, and do not change the camera angle or crop.",
    `Show ${LANDSCAPE_BRIEF[input.landscape]} in ${TIME_BRIEF[input.timeOfDay]}.`,
    "Photographed with a modern high-quality full-frame architectural camera and a 24 mm tilt-shift lens: natural perspective, sharp focus, true-to-life wood, brick, concrete, metal, and glass, physically believable reflections, soft contact shadows, fine planting detail, and",
    `${glazing}.`,
    "No people, text, logos, or watermarks. Clean editorial real-estate photography, not a fantasy or stylized scene.",
  ].join(" ");
}

export function buildImageRequestBody(input: {
  imageDataUrl: string;
  prompt: string;
  aspectRatio: string;
  model?: string;
  resolution?: "1K" | "1.5K" | "2K";
}): Record<string, unknown> {
  return {
    model: input.model ?? openRouterImageModel(),
    prompt: input.prompt,
    input_references: [
      {
        type: "image_url",
        image_url: { url: input.imageDataUrl },
      },
    ],
    resolution: input.resolution ?? "2K",
    aspect_ratio: input.aspectRatio,
    output_format: "jpeg",
    response_format: "b64_json",
    n: 1,
  };
}

export async function requestRealisticPhoto(input: {
  requestUrl: string;
  imageDataUrl: string;
  prompt: string;
  width: number;
  height: number;
  timeoutMs?: number;
}): Promise<RealisticPhotoResponse> {
  const key = openRouterApiKey();
  if (!key) {
    throw new ApiError(
      503,
      "ai_not_configured",
      "The AI photo maker is not connected on this server. Your rendered picture is still here.",
    );
  }

  const url = `${openRouterBaseUrl()}/images`;
  const body = JSON.stringify(
    buildImageRequestBody({
      imageDataUrl: input.imageDataUrl,
      prompt: input.prompt,
      aspectRatio: nearestImageAspectRatio(input.width, input.height),
    }),
  );
  // A 2K image can take well over the plan-reader timeout on a slow proxy.
  const timeoutMs = Math.min(input.timeoutMs ?? Math.max(openRouterTimeoutMs(), 240_000), 300_000);
  const transport = openRouterProxyUrl()
    ? await curlTransport(url, key, input.requestUrl, body, timeoutMs, "photo")
    : await fetchTransport(url, key, input.requestUrl, body, timeoutMs, "photo");

  let payload: OpenRouterImagePayload | null = null;
  try {
    payload = transport.raw ? (JSON.parse(transport.raw) as OpenRouterImagePayload) : null;
  } catch {
    payload = null;
  }

  if (transport.status < 200 || transport.status >= 300) {
    const message = payload?.error?.message ?? payload?.message ?? transport.raw.slice(0, 300);
    console.error(`OpenRouter image generation failed (${transport.status}): ${message}`);
    throw friendlyImageError(transport.status, message ?? null);
  }

  const first = payload?.data?.[0];
  const base64 = typeof first?.b64_json === "string" ? first.b64_json.replace(/\s+/g, "") : "";
  if (!base64 || base64.length < 128) {
    throw new ApiError(
      502,
      "ai_photo_empty",
      "The AI photo maker returned no picture. Your rendered picture is still here; try again.",
    );
  }
  if (base64.length > 20_000_000) {
    throw new ApiError(
      502,
      "ai_photo_too_large",
      "The AI photo was too large to show. Your rendered picture is still here; try again.",
    );
  }

  const mediaType = first?.media_type === "image/png" ? "image/png" : "image/jpeg";
  const usage = payload?.usage ?? {};
  return {
    dataUrl: `data:${mediaType};base64,${base64}`,
    model: payload?.model ?? openRouterImageModel(),
    provider: payload?.provider ?? null,
    costUsd: Number(usage.cost ?? 0) || 0,
    totalTokens: Number(usage.total_tokens ?? 0) || 0,
  };
}
