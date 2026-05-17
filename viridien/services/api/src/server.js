import cors from "cors";
import express from "express";
import { generateAssistantOrderUpdate, listAgentProviders } from "./agents/registry.js";
import { menu } from "./menu.js";

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.get("/health", (_request, response) => {
  response.json({ ok: true });
});

app.get("/menu", (_request, response) => {
  response.json({ menu });
});

app.get("/assistant/providers", (_request, response) => {
  response.json({
    defaultProviderId: process.env.DEFAULT_AGENT_PROVIDER ?? "rule-based",
    providers: listAgentProviders()
  });
});

app.post("/assistant/order", async (request, response) => {
  const { message, cart, agent } = request.body ?? {};

  if (typeof message !== "string" || !cart || !Array.isArray(cart.items)) {
    response.status(400).json({
      error: "Expected a message string and cart object."
    });
    return;
  }

  try {
    const result = await generateAssistantOrderUpdate({ message, cart, agent });
    response.json(result);
  } catch (error) {
    response.status(500).json({
      error: error instanceof Error ? error.message : "Assistant provider failed."
    });
  }
});

app.listen(port, () => {
  console.log(`Intelligent Bistro API listening on port ${port}`);
});
