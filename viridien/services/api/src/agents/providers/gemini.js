import { applyActionPlan } from "../../cart.js";
import { menu } from "../../menu.js";
import { buildAgentSystemPrompt, extractJsonPayload } from "../prompt.js";

function getGeminiEnv() {
  return {
    apiKey: process.env.GEMINI_API_KEY,
    defaultModel: process.env.GEMINI_MODEL ?? "gemini-2.5-flash"
  };
}

export const geminiProvider = {
  id: "gemini",
  name: "Gemini Agent",
  get defaultModel() {
    return getGeminiEnv().defaultModel;
  },
  isAvailable() {
    return Boolean(getGeminiEnv().apiKey);
  },
  listModels() {
    return [getGeminiEnv().defaultModel];
  },
  async generateOrderUpdate({ message, cart, model }) {
    const config = getGeminiEnv();
    const selectedModel = model || config.defaultModel;
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${config.apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          generationConfig: {
            temperature: 0
          },
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `${buildAgentSystemPrompt(menu, cart)}\n\nUser request: ${message}`
                }
              ]
            }
          ]
        })
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gemini provider request failed: ${response.status} ${errorText}`);
    }

    const payload = await response.json();
    const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text).join("\n");
    if (typeof text !== "string") {
      throw new Error("Gemini provider returned an unexpected response shape.");
    }

    const actionPlan = extractJsonPayload(text);
    const result = applyActionPlan(actionPlan, cart);
    return {
      ...result,
      agent: {
        providerId: "gemini",
        providerName: "Gemini Agent",
        model: selectedModel,
        source: "remote"
      }
    };
  }
};
