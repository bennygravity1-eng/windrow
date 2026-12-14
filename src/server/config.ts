import os from "node:os";
import path from "node:path";

export function dataRoot(): string {
  const configured = process.env.AI_ARCHITECT_DATA_DIR?.trim();
  if (configured) return path.resolve(configured);
  return path.join(os.homedir(), ".ai-architect", "data");
}

export function databasePath(): string {
  return path.join(dataRoot(), "ai-architect.db");
}

export function appUrl(requestUrl: string): string {
  const configured = process.env.APP_URL?.trim().replace(/\/$/, "");
  if (configured) return configured;
  return new URL(requestUrl).origin;
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export function openRouterApiKey(): string | null {
  const key = process.env.OPENROUTER_API_KEY?.trim();
  return key ? key : null;
}

export function openRouterModel(): string {
  return process.env.OPENROUTER_MODEL?.trim() || "deepseek/deepseek-v4.1-flash-1017";
}

export function openRouterImageModel(): string {
  return process.env.OPENROUTER_IMAGE_MODEL?.trim() || "bytedance-seed/seedream-5-5";
}

export function openRouterBaseUrl(): string {
  return (process.env.OPENROUTER_BASE_URL?.trim() || "https://openrouter.ai/api/v1").replace(/\/$/, "");
}

export function openRouterTimeoutMs(): number {
  const value = Number(process.env.OPENROUTER_TIMEOUT_MS ?? "");
  if (!Number.isFinite(value) || value < 10_000) return 150_000;
  return Math.min(value, 300_000);
}

/**
 * Optional egress proxy for OpenRouter. Hosted AI must be reached server-side;
 * when the host network is blocked (for example by a regional policy), set this
 * to a local or private proxy such as socks5h://127.0.0.1:9050.
 */
export function openRouterProxyUrl(): string | null {
  const value = process.env.OPENROUTER_PROXY_URL?.trim();
  return value ? value : null;
}

/** Curl is used only when a proxy is configured; direct calls use fetch. */
export function openRouterCurlBin(): string {
  return process.env.OPENROUTER_CURL_BIN?.trim() || "curl";
}

export function openRouterTokenPrices(): { prompt: number; completion: number } {
  const prompt = Number(process.env.OPENROUTER_PROMPT_USD_PER_MILLION ?? "");
  const completion = Number(process.env.OPENROUTER_COMPLETION_USD_PER_MILLION ?? "");
  return {
    prompt: Number.isFinite(prompt) && prompt >= 0 ? prompt : 0.3,
    completion: Number.isFinite(completion) && completion >= 0 ? completion : 1.2,
  };
}

export function devEchoEnabled(): boolean {
  return !isProduction() || process.env.AUTH_DEV_ECHO === "1";
}
