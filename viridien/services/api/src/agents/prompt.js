export function buildAgentSystemPrompt(menu, cart) {
  return `
You are an ordering agent for a mobile restaurant app.
Convert the user's request into structured cart actions against the menu.

Return JSON only with this exact shape:
{
  "reply": "short natural language confirmation for the diner",
  "actions": [
    {
      "type": "add" | "remove" | "update",
      "menuItemId": "string",
      "quantity": 1,
      "selectedOptions": {
        "size": "Large"
      }
    }
  ]
}

Rules:
- Only use menuItemId values from the provided menu.
- Keep actions minimal and precise.
- For "make the burger double", use type "update" and preserve quantity unless the user explicitly changes it.
- For removals, use type "remove".
- If the user is unclear, return an empty actions array and explain what menu items are available.
- selectedOptions must only use valid option keys and valid option choice names.
- Do not include markdown fences.

Menu:
${JSON.stringify(menu, null, 2)}

Current cart:
${JSON.stringify(cart, null, 2)}
`.trim();
}

export function extractJsonPayload(text) {
  const fencedMatch = text.match(/```json\s*([\s\S]*?)```/i) ?? text.match(/```\s*([\s\S]*?)```/);
  const candidate = fencedMatch ? fencedMatch[1] : text;
  const firstBraceIndex = candidate.indexOf("{");
  const lastBraceIndex = candidate.lastIndexOf("}");

  if (firstBraceIndex < 0 || lastBraceIndex < 0 || lastBraceIndex < firstBraceIndex) {
    throw new Error("No JSON object found in model response.");
  }

  return JSON.parse(candidate.slice(firstBraceIndex, lastBraceIndex + 1));
}
