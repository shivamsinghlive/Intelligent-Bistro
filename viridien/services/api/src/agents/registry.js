import { anthropicProvider } from "./providers/anthropic.js";
import { geminiProvider } from "./providers/gemini.js";
import { openAiCompatibleProvider } from "./providers/openai-compatible.js";
import { ruleBasedProvider } from "./providers/rule-based.js";

const providerRegistry = [ruleBasedProvider, openAiCompatibleProvider, anthropicProvider, geminiProvider];

function getDefaultProviderId() {
  return process.env.DEFAULT_AGENT_PROVIDER ?? "rule-based";
}

export function listAgentProviders() {
  return providerRegistry.map((provider) => ({
    id: provider.id,
    name: provider.name,
    available: provider.isAvailable(),
    defaultModel: provider.defaultModel,
    models: provider.listModels()
  }));
}

export function resolveProvider(selection = {}) {
  const selectedProviderId = selection.providerId ?? getDefaultProviderId();
  const provider = providerRegistry.find((candidate) => candidate.id === selectedProviderId);

  if (!provider) {
    throw new Error(`Unknown assistant provider: ${selectedProviderId}`);
  }

  if (!provider.isAvailable()) {
    if (selectedProviderId === "rule-based") {
      return { provider, model: provider.defaultModel };
    }

    const fallbackProvider = providerRegistry.find((candidate) => candidate.id === "rule-based");
    return { provider: fallbackProvider, model: fallbackProvider.defaultModel, fallbackFrom: provider.id };
  }

  return {
    provider,
    model: selection.model || provider.defaultModel
  };
}

export async function generateAssistantOrderUpdate({ message, cart, agent }) {
  const { provider, model, fallbackFrom } = resolveProvider(agent);
  const result = await provider.generateOrderUpdate({ message, cart, model });

  if (fallbackFrom) {
    return {
      ...result,
      reply: `${result.reply} I fell back to the local rule-based agent because ${fallbackFrom} is not configured on this server.`,
      agent: {
        ...result.agent,
        fallbackFrom
      }
    };
  }

  return result;
}
