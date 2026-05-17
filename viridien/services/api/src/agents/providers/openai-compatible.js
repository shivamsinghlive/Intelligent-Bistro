import { applyActionPlan } from "../../cart.js";
import { menu } from "../../menu.js";
import { buildAgentSystemPrompt, extractJsonPayload } from "../prompt.js";

function getOpenAiCompatibleEnv() {
  const baseUrl = process.env.OPENAI_COMPATIBLE_BASE_URL ?? process.env.OPENAI_BASE_URL;
  const apiKey = process.env.OPENAI_COMPATIBLE_API_KEY ?? process.env.OPENAI_API_KEY;
  const defaultModel =
    process.env.OPENAI_COMPATIBLE_MODEL ?? process.env.OPENAI_MODEL ?? process.env.OPENROUTER_MODEL ?? "gpt-4.1-mini";

  return {
    baseUrl,
    apiKey,
    defaultModel,
    providerName: process.env.OPENAI_COMPATIBLE_PROVIDER_NAME ?? "OpenAI-Compatible Agent"
  };
}

export const openAiCompatibleProvider = {
  id: "openai-compatible",
  get name() {
    return getOpenAiCompatibleEnv().providerName;
  },
  get defaultModel() {
    return getOpenAiCompatibleEnv().defaultModel;
  },
  isAvailable() {
    const { baseUrl, apiKey } = getOpenAiCompatibleEnv();
    return Boolean(baseUrl && apiKey);
  },
  listModels() {
    return [getOpenAiCompatibleEnv().defaultModel];
  },
  async generateOrderUpdate({ message, cart, model }) {
    const config = getOpenAiCompatibleEnv();
    const response = await fetch(`${config.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`
      },
      body: JSON.stringify({
        model: model || config.defaultModel,
        temperature: 0,
        messages: [
          {
            role: "system",
            content: buildAgentSystemPrompt(menu, cart)
          },
          {
            role: "user",
            content: message
          }
        ]
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`OpenAI-compatible provider request failed: ${response.status} ${errorText}`);
    }

    const payload = await response.json();
    const text = payload.choices?.[0]?.message?.content;
    if (typeof text !== "string") {
      throw new Error("OpenAI-compatible provider returned an unexpected response shape.");
    }

    const actionPlan = extractJsonPayload(text);
    const result = applyActionPlan(actionPlan, cart);
    return {
      ...result,
      agent: {
        providerId: "openai-compatible",
        providerName: config.providerName,
        model: model || config.defaultModel,
        source: "remote"
      }
    };
  }
};
