import { applyActionPlan } from "../../cart.js";
import { menu } from "../../menu.js";
import { buildAgentSystemPrompt, extractJsonPayload } from "../prompt.js";

function getAnthropicEnv() {
  return {
    apiKey: process.env.ANTHROPIC_API_KEY,
    defaultModel: process.env.ANTHROPIC_MODEL ?? "claude-3-5-sonnet-latest"
  };
}

export const anthropicProvider = {
  id: "anthropic",
  name: "Anthropic Agent",
  get defaultModel() {
    return getAnthropicEnv().defaultModel;
  },
  isAvailable() {
    return Boolean(getAnthropicEnv().apiKey);
  },
  listModels() {
    return [getAnthropicEnv().defaultModel];
  },
  async generateOrderUpdate({ message, cart, model }) {
    const config = getAnthropicEnv();
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": config.apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: model || config.defaultModel,
        max_tokens: 600,
        temperature: 0,
        system: buildAgentSystemPrompt(menu, cart),
        messages: [
          {
            role: "user",
            content: message
          }
        ]
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Anthropic provider request failed: ${response.status} ${errorText}`);
    }

    const payload = await response.json();
    const text = payload.content?.find((part) => part.type === "text")?.text;
    if (typeof text !== "string") {
      throw new Error("Anthropic provider returned an unexpected response shape.");
    }

    const actionPlan = extractJsonPayload(text);
    const result = applyActionPlan(actionPlan, cart);
    return {
      ...result,
      agent: {
        providerId: "anthropic",
        providerName: "Anthropic Agent",
        model: model || config.defaultModel,
        source: "remote"
      }
    };
  }
};
