import "server-only";

import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import {
  AI_MAX_RETRIES,
  AI_REQUEST_TIMEOUT_MS,
  AI_RETRY_BACKOFF_MS,
} from "@/lib/ai/timeouts";
import {
  buildAnalyzeUserPrompt,
  buildMultiMessageAnalyzeUserPrompt,
  REQWISE_SYSTEM_INSTRUCTION,
} from "@/lib/ai/prompts";
import {
  GeminiWireSchema,
  ModelAnalysisOutputSchema,
} from "@/lib/validation/analysis-schema";
import type {
  ClientMessageItem,
  RawModelAnalysisOutput,
  Requirement,
} from "@/types/analysis";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";
const DEFAULT_TIMEOUT_MS = AI_REQUEST_TIMEOUT_MS;
const MAX_RETRIES = AI_MAX_RETRIES;

export interface GeminiClientOptions {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  messages?: ClientMessageItem[];
  approvedRequirements?: Requirement[];
  onAttempt?: () => Promise<void> | void;
}

export function resolveGeminiConfig(options: GeminiClientOptions = {}): {
  apiKey: string;
  model: string;
  timeoutMs: number;
} {
  const apiKey = (options.apiKey ?? process.env.GEMINI_API_KEY ?? "").trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const envModel = (options.model ?? process.env.GEMINI_MODEL ?? "").trim();
  const model = envModel || DEFAULT_GEMINI_MODEL;

  return {
    apiKey,
    model,
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  };
}

function isRetryableGeminiError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const status = (err as { status?: number }).status;
  const msg = err.message.toLowerCase();

  // Never waste quota retrying exhausted daily/project quota errors.
  if (
    msg.includes("quota") ||
    msg.includes("resource_exhausted") ||
    msg.includes("limit: 0") ||
    msg.includes("billing")
  ) {
    return false;
  }

  if (status === 502 || status === 503) return true;
  if (status === 429 && !msg.includes("day") && !msg.includes("daily")) {
    return true;
  }
  return (
    msg.includes("unavailable") ||
    msg.includes("econnreset") ||
    msg.includes("etimedout")
  );
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function generateStructuredAnalysisWithGemini(
  originalRequest: string,
  projectTitle?: string,
  options: GeminiClientOptions = {}
): Promise<{ raw: RawModelAnalysisOutput; modelUsed: string }> {
  const { apiKey, model, timeoutMs } = resolveGeminiConfig(options);
  const ai = new GoogleGenAI({ apiKey });
  const jsonSchema = z.toJSONSchema(GeminiWireSchema);
  const userPrompt =
    options.messages && options.messages.length > 1
      ? buildMultiMessageAnalyzeUserPrompt(
          options.messages,
          projectTitle,
          options.approvedRequirements
        )
      : buildAnalyzeUserPrompt(originalRequest, projectTitle);

  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      await options.onAttempt?.();
      const response = await ai.models.generateContent({
        model,
        contents: userPrompt,
        config: {
          systemInstruction: REQWISE_SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          responseJsonSchema: jsonSchema,
          temperature: 0.1,
          maxOutputTokens: 4096,
          ...(model.toLowerCase().includes("lite")
            ? {}
            : { thinkingConfig: { thinkingBudget: 0 } }),
          abortSignal: controller.signal,
        },
      });

      const responseText = response.text;
      if (!responseText || typeof responseText !== "string") {
        throw new Error("AI returned empty response body.");
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(responseText);
      } catch {
        throw new Error("AI returned invalid JSON.");
      }

      const validated = ModelAnalysisOutputSchema.safeParse(parsedJson);
      if (!validated.success) {
        throw new Error("AI response failed structured schema validation.");
      }

      return {
        raw: validated.data,
        modelUsed: model,
      };
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRIES && isRetryableGeminiError(err)) {
        await sleep(AI_RETRY_BACKOFF_MS);
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Failed to complete Gemini analysis.");
}
