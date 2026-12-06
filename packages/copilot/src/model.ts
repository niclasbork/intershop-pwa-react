import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import type { LanguageModel } from 'ai';

/**
 * Modell-/Provider-Auswahl — die einzige Stelle im Projekt, an der ein
 * LLM-Anbieter vorkommt. Alles andere (Tools, Prompt, Chat-UI) ist anbieterfrei.
 *
 * Der Schalter ist `COPILOT_BASE_URL`:
 *
 *  - gesetzt   → lokaler, OpenAI-kompatibler Server (Ollama, LM Studio, vLLM).
 *                Kostenlos, Daten bleiben auf der Maschine. Modell: COPILOT_LOCAL_MODEL.
 *  - leer/weg  → Vercel AI Gateway, ein Key für alle Anbieter. Kostenpflichtig
 *                pro Token. Modell: COPILOT_MODEL (`<anbieter>/<modell>`).
 *
 * Umschalten heißt also: eine Zeile in der .env.local ein- oder auskommentieren.
 * Beide Modellnamen dürfen dauerhaft stehen bleiben — es greift immer der zum
 * aktiven Modus passende.
 *
 * Warum `openai-compatible` und nicht `@ai-sdk/openai`: Letzteres spricht die
 * Responses-API, die lokale Server in der Regel nicht anbieten. Dieses Paket
 * nutzt /chat/completions, den gemeinsamen Nenner.
 */

export const DEFAULT_COPILOT_MODEL = 'anthropic/claude-sonnet-5';
export const DEFAULT_LOCAL_MODEL = 'qwen3';

type Env = Record<string, string | undefined>;

export function resolveCopilotModel(env: Env = process.env): LanguageModel {
  const baseURL = env.COPILOT_BASE_URL?.trim();

  if (baseURL) {
    const local = createOpenAICompatible({
      name: 'local',
      baseURL,
      // Lokale Server verlangen meist keinen Key; manche Proxys schon.
      apiKey: env.COPILOT_API_KEY || 'not-needed',
    });

    return local(env.COPILOT_LOCAL_MODEL?.trim() || DEFAULT_LOCAL_MODEL);
  }

  return env.COPILOT_MODEL?.trim() || DEFAULT_COPILOT_MODEL;
}

/** Läuft der Assistent gerade gegen ein lokales Modell (= ohne Kosten)? */
export function isLocalCopilotModel(env: Env = process.env): boolean {
  return Boolean(env.COPILOT_BASE_URL?.trim());
}

/**
 * Ist ein Zugang zum Modell konfiguriert? Ohne wird der Copilot gar nicht erst
 * ausgeliefert — der Shop funktioniert unverändert weiter.
 *
 * `VERCEL_OIDC_TOKEN` deckt den Fall ab, dass das Gateway auf Vercel ohne
 * expliziten Key über OIDC authentifiziert.
 */
export function isCopilotConfigured(env: Env = process.env): boolean {
  return isLocalCopilotModel(env) || Boolean(env.AI_GATEWAY_API_KEY || env.VERCEL_OIDC_TOKEN);
}
