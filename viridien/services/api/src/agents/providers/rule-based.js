import { parseCartIntent } from "../../intelligence.js";

export const ruleBasedProvider = {
  id: "rule-based",
  name: "Rule-Based Agent",
  defaultModel: "deterministic-parser",
  isAvailable() {
    return true;
  },
  listModels() {
    return ["deterministic-parser"];
  },
  async generateOrderUpdate({ message, cart }) {
    const result = parseCartIntent(message, cart);
    return {
      ...result,
      agent: {
        providerId: "rule-based",
        providerName: "Rule-Based Agent",
        model: "deterministic-parser",
        source: "local"
      }
    };
  }
};
